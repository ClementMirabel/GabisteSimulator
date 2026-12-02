/**
 * Une partie : l'état complet d'une carrière (sauvegardable en JSON) et les
 * actions du joueur, semaine par semaine.
 *
 * - Programme : une semaine type (créneaux du club, séances perso), et des
 *   exceptions pour certains jours.
 * - Tournois : les inscriptions ouvrent 3 mois avant et ferment 10 jours
 *   avant ; les gros tournois affichent complet avant la clôture. On s'inscrit
 *   par discipline, un tableau par jour : simple ou mixte le samedi et double
 *   le dimanche si le tournoi propose les trois disciplines, double le samedi
 *   et mixte le dimanche s'il ne propose que celles-là. On peut jouer le
 *   samedi à un tournoi et le dimanche à un autre.
 * - Tirage : la semaine du tournoi, l'organisateur range les inscrits par cote
 *   et forme des tableaux de niveau ; le joueur connaît son tableau et sa
 *   place de tête de série dès le lundi.
 * - Semaine : entraînements jour par jour, tableaux du week-end, mise à jour
 *   des cotes dans la nuit du mercredi au jeudi (règlement 03.06 § 2.3).
 *
 * Toutes les fonctions sont pures : elles renvoient une nouvelle partie.
 */
import type { Attributs } from "./attributs.ts";
import {
  DEBUT_SAISON, FIN_SAISON, clotureInscriptions, dateDuTableau, enTreve, genererCalendrier, jourSemaine, libelleTournoi, ouvertureInscriptions,
  peutSInscrire, plusJours, type Tournoi,
} from "./calendrier.ts";
import { rangClassement, type Classement } from "./classements.ts";
import { CRENEAUX_GAB, OBJECTIFS_CLUB, aleaDeCle, creneauxAccessibles, seanceDuCreneauLe, type Genre, type ProfilAcces } from "./club.ts";
import { ajusterCotes, type Cotes } from "./cote.ts";
import { ETAT_FORME_REPOS, avancerJour as avancerJourForme, chargeSeance, lireForme, type LectureForme } from "./forme.ts";
import { creerHasard, entier, gaussienne, type Hasard } from "./hasard.ts";
import { DISCIPLINES, classementDeCote, niveauJoueur, type Discipline } from "./niveau.ts";
import { avancerJourJoueur, nouveauJoueur, type EtatJoueur } from "./progression.ts";
import { chargeDe, type SeanceProgrammee } from "./seances.ts";
import { DONNEES_CLUB } from "./donnees.ts";
import { marquerLus, messageConvocation, messageEntraineur, messagePartenaire, messagesBienvenue, messageTitreGroupe, type Message } from "./messages.ts";
import { classementsMembre, effectifReel, valeurIC, type MembreClub } from "./effectif.ts";
import {
  CHANCE_PARTENAIRE_AU_CHOIX, SEUIL_PARTENAIRE, SYNERGIE_AU_CHOIX, affecterCreneaux, estomper, journeeEnPaire, renforcer, rencontresDeSeance, synergie,
  type Relations,
} from "./relations.ts";
import { effetDuMatch, succesDebloques, versMatchDuJoueur, type MatchDuJoueur } from "./succes.ts";
import { INFOS_ATTRIBUTS, type Attribut } from "./attributs.ts";
import { genererInterclubs, jouerRencontres, nomEquipe, type Interclubs } from "./interclubs.ts";
import { composerTableau, genererInscrit, simulerTableau, type Inscrit, type JoueurInscrit, type MatchJoue, type ResultatTournoi } from "./tournoi.ts";

/** le programme d'un jour précis, qui remplace la semaine type ce jour-là */
export interface JourProgramme {
  creneaux: string[];
  perso: SeanceProgrammee[];
}

export interface Programme {
  /** semaine type : créneaux du club suivis (identifiants de CRENEAUX_GAB), s'ils sont accessibles */
  creneaux: string[];
  /** semaine type : séances perso par jour de la semaine (0 = dimanche … 6 = samedi), placées entre le midi et le soir */
  perso: Partial<Record<number, SeanceProgrammee[]>>;
  /** jours réglés à part (AAAA-MM-JJ) */
  exceptions: Record<string, JourProgramme>;
}

export interface Partenaire {
  nom: string;
  cote: number;
  niveau: number;
  /** membre du club, absent pour un partenaire trouvé « au choix » */
  id?: string;
  /** synergie de la paire, en points de cote */
  synergie?: number;
}

/** partenaire demandé à l'inscription : un membre du club, ou « au choix » (recherche de partenaire) */
export type ChoixPartenaire = string;
export const AU_CHOIX = "choix";

/** tirage d'un tableau, connu la semaine du tournoi */
export interface Tirage {
  /** nom du tableau (séries de ses inscrits), par exemple « Simple R6/D7 » */
  nom: string;
  teteDeSerie: number;
  inscrits: number;
  /** numéro du tableau (1 = le plus fort) et nombre de tableaux de la discipline */
  numero: number;
  nombreTableaux: number;
  adversaires: Inscrit[];
  partenaire?: Partenaire;
}

/**
 * statut d'une inscription dans une discipline : envoyée, puis validée par
 * l'organisateur ; en liste d'attente si le tableau était complet, puis
 * retenue ou non à la clôture
 */
export type StatutInscription = "envoyee" | "validee" | "attente" | "recherche" | "refusee";

export interface Inscription {
  tournoiId: string;
  /** disciplines choisies (2 au plus, un tableau par jour) */
  disciplines: Discipline[];
  /** date d'envoi de l'inscription */
  envoyee: string;
  statuts: Partial<Record<Discipline, StatutInscription>>;
  /** partenaire demandé en double et en mixte : identifiant d'un membre, ou « choix » */
  partenaires?: Partial<Record<Discipline, ChoixPartenaire>>;
  /** date de validation (ou de refus) par discipline */
  traitee?: Partial<Record<Discipline, string>>;
  tirages?: Partial<Record<Discipline, Tirage>>;
}

/** délai de validation d'une inscription par l'organisateur, en jours */
const DELAI_VALIDATION = 3;
/** chance d'être repêché sur liste d'attente à la clôture (désistements) */
const CHANCE_LISTE_ATTENTE = 0.35;

/** disciplines où le joueur est bien inscrit (validé ou en cours de validation) */
export const disciplinesRetenues = (ins: Inscription): Discipline[] =>
  ins.disciplines.filter(d => ["validee", "envoyee"].includes(ins.statuts?.[d] ?? "validee"));

export interface ResultatTableau {
  /** jour où le tableau s'est joué */
  date: string;
  tournoi: string;
  tableau: string;
  discipline: Discipline;
  teteDeSerie: number;
  inscrits: number;
  numeroTableau: number;
  nombreTableaux: number;
  stade: string;
  victoires: number;
  defaites: number;
  points: number;
  matchs: { tour: string; adversaires: string; cotesAdverses: number[]; victoire: boolean; score: string; forme: number; points: number; chances?: number }[];
  /** ce que les résultats ont apporté au joueur (exploits, sets décisifs) */
  effets?: string[];
}

/**
 * journée de tournoi en cours : le tableau est simulé le matin, puis révélé
 * match par match à mesure que le joueur joue ses matchs
 */
export interface JourneeTournoi {
  date: string;
  tournoiId: string;
  discipline: Discipline;
  tirage: Tirage;
  resultat: ResultatTournoi;
  /** nombre de matchs du tableau déjà joués (dans l'ordre de `resultat.matchs`) */
  revele: number;
}

export type TypeEvenement = "entrainement" | "tournoi" | "tirage" | "inscription" | "interclubs" | "succes" | "progres" | "relation" | "classement" | "objectif" | "creneau" | "saison" | "info";

export interface Evenement {
  date: string;
  type: TypeEvenement;
  texte: string;
}

export interface Partie {
  version: 8;
  /** graine de la partie : thèmes et qualité des séances du club */
  graine: number;
  joueur: { nom: string; genre: Genre };
  /** jour courant (le matin) */
  date: string;
  etat: EtatJoueur;
  cotes: Cotes;
  classements: Record<Discipline, Classement>;
  /** points gagnés depuis la dernière mise à jour du classement, appliqués dans la nuit du mercredi au jeudi */
  pointsEnAttente: Cotes;
  /** cotes à chaque mise à jour du classement (journal de suivi) */
  historiqueCotes: { date: string; cotes: Cotes }[];
  /** forme, condition et fatigue de chaque matin, et charge de la journée */
  historiqueForme?: PointForme[];
  /** matchs de la carrière vus du joueur (pour les succès) et succès débloqués */
  historiqueMatchs?: MatchDuJoueur[];
  succes?: { id: string; date: string }[];
  /** matchs joués dans la saison, par discipline (insuffisance de matchs) */
  matchsSaison: Record<Discipline, number>;
  equipe: number | null;
  /** attributs au début de la saison, pour mesurer la progression */
  attributsDebutSaison: Attributs;
  programme: Programme;
  calendrier: Tournoi[];
  inscriptions: Inscription[];
  resultats: ResultatTableau[];
  objectifsAtteints: string[];
  journal: Evenement[];
  /** état du générateur aléatoire */
  hasard: number;
  /** journée de tournoi en cours, à jouer avant de continuer */
  journee: JourneeTournoi | null;
  /** membres du club (noms fictifs, niveaux réels) et interclubs simulés */
  effectif: MembreClub[];
  interclubs: Interclubs;
  /** affinité avec les membres du club */
  relations: Relations;
  /** téléphone : mails, SMS et WhatsApp reçus */
  messages?: Message[];
  terminee: boolean;
}

/** état physique d'un matin et charge (UA) de la journée */
export interface PointForme {
  date: string;
  forme: number;
  condition: number;
  fatigue: number;
  charge: number;
  /** tableau de tournoi joué (ou prévu) ce jour-là */
  tournoi?: string;
}

export interface OptionsPartie {
  nom: string;
  genre: Genre;
  attributs: Attributs;
}

const zeros = (): Cotes => ({ simple: 0, double: 0, mixte: 0 });
export const NOMS_DISCIPLINES: Record<Discipline, string> = { simple: "simple", double: "double", mixte: "mixte" };
const capitale = (s: string) => s[0].toUpperCase() + s.slice(1);

const classementsDe = (cotes: Cotes, genre: Genre): Record<Discipline, Classement> =>
  Object.fromEntries(DISCIPLINES.map(d => [d, classementDeCote(cotes[d], genre, d)])) as Record<Discipline, Classement>;

export const meilleurClassement = (p: Partie): Classement =>
  DISCIPLINES.map(d => p.classements[d]).reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a));

export const profilAcces = (p: Partie): ProfilAcces =>
  ({ meilleurClassement: meilleurClassement(p), genre: p.joueur.genre, equipe: p.equipe });

export const lectureForme = (p: Partie): LectureForme => lireForme(p.etat.forme);

const formatClassements = (c: Record<Discipline, Classement>) => `${c.simple}/${c.double}/${c.mixte}`;

export function nouvellePartie(options: OptionsPartie, graine: number): Partie {
  const h = creerHasard(graine);
  const calendrier = genererCalendrier(h, DONNEES_CLUB.tournois);
  const effectif = affecterCreneaux(effectifReel(h), graine);
  const interclubs = genererInterclubs(h);
  const niveau = niveauJoueur(options.attributs, options.genre);
  // à l'arrivée, la cote officielle reflète le niveau réel
  const cotes = ajusterCotes(Object.fromEntries(DISCIPLINES.map(d => [d, Math.round(niveau[d].cote)])) as Cotes, options.genre);
  // un été tranquille : un peu de jeu, une condition modeste au 1er septembre
  let forme = ETAT_FORME_REPOS;
  for (let j = 0; j < 42; j++) forme = avancerJourForme(forme, j % 7 === 2 ? 450 : 0);
  const classements = classementsDe(cotes, options.genre);
  return {
    version: 8,
    graine,
    joueur: { nom: options.nom, genre: options.genre },
    date: DEBUT_SAISON,
    etat: nouveauJoueur(options.attributs, forme),
    cotes, classements, pointsEnAttente: zeros(), matchsSaison: zeros(),
    historiqueCotes: [{ date: DEBUT_SAISON, cotes }],
    equipe: null,
    attributsDebutSaison: { ...options.attributs },
    programme: { creneaux: ["mardi"], perso: {}, exceptions: {} },
    calendrier, inscriptions: [], resultats: [], objectifsAtteints: [],
    journal: [{ date: DEBUT_SAISON, type: "saison", texte: `${options.nom} rejoint le GAB, classé ${formatClassements(classements)}.` }],
    hasard: h.etat(),
    journee: null,
    effectif, interclubs, relations: {},
    messages: messagesBienvenue(options.nom, options.genre, DEBUT_SAISON, formatClassements(classements), effectif),
    terminee: false,
  };
}

const recevoir = (p: Partie, messages: (Message | null)[]): Partie => {
  const nouveaux = messages.filter((m): m is Message => m !== null);
  return nouveaux.length ? { ...p, messages: [...(p.messages ?? []), ...nouveaux] } : p;
};

const JOURS_TOURNOI = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourEnClair = (iso: string) => `${JOURS_TOURNOI[jourSemaine(iso)]} ${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

// ---------------------------------------------------------------- programme

export function definirProgramme(p: Partie, programme: Programme): Partie {
  const inconnus = programme.creneaux.filter(id => !CRENEAUX_GAB.some(c => c.id === id));
  if (inconnus.length) throw new Error(`créneaux inconnus : ${inconnus.join(", ")}`);
  return { ...p, programme };
}

/** le programme d'un jour : son exception s'il en a une, sinon la semaine type */
export function programmeDuJour(p: Partie, date: string): JourProgramme {
  return p.programme.exceptions[date]
    ?? { creneaux: p.programme.creneaux, perso: p.programme.perso[jourSemaine(date)] ?? [] };
}

/** règle un jour précis à part ; `null` le remet sur la semaine type */
export function definirJour(p: Partie, date: string, jour: JourProgramme | null): Partie {
  const exceptions = { ...p.programme.exceptions };
  if (jour) exceptions[date] = jour; else delete exceptions[date];
  return definirProgramme(p, { ...p.programme, exceptions });
}

/** séances d'entraînement d'un jour selon le programme et les créneaux accessibles : midi, perso, puis soir */
export function seancesDuJour(p: Partie, date: string): SeanceProgrammee[] {
  if (enTreve(date)) return [];
  const { creneaux, perso } = programmeDuJour(p, date);
  const js = jourSemaine(date);
  const accessibles = creneauxAccessibles(profilAcces(p)).filter(c => c.jour === js && creneaux.includes(c.id));
  const seance = (c: (typeof accessibles)[number]) => seanceDuCreneauLe(c, date, p.graine);
  const midi = accessibles.filter(c => c.debut < "14:00").map(seance);
  const soir = accessibles.filter(c => c.debut >= "14:00").map(seance);
  return [...midi, ...perso, ...soir];
}

// ---------------------------------------------------------------- inscriptions

/** le samedi du week-end de la semaine en cours (le prochain samedi, ou aujourd'hui) */
export function samediDeLaSemaine(p: Partie): string {
  let d = p.date;
  while (jourSemaine(d) !== 6) d = plusJours(d, 1);
  return d;
}

export const tournoisDuWeekEnd = (p: Partie, samedi = samediDeLaSemaine(p)): Tournoi[] => p.calendrier.filter(t => t.date === samedi);

/** les tournois à venir de la saison (à partir du week-end en cours) */
export const tournoisAVenir = (p: Partie): Tournoi[] => p.calendrier.filter(t => t.date >= samediDeLaSemaine(p));

export const tournoiDe = (p: Partie, id: string): Tournoi | undefined => p.calendrier.find(t => t.id === id);
export const inscriptionA = (p: Partie, tournoiId: string): Inscription | undefined => p.inscriptions.find(x => x.tournoiId === tournoiId);
/** inscriptions aux tournois d'un week-end */
export const inscriptionsDuWeekEnd = (p: Partie, samedi = samediDeLaSemaine(p)): Inscription[] =>
  p.inscriptions.filter(x => tournoiDe(p, x.tournoiId)?.date === samedi);

const seriesDe = (t: Tournoi) => `${t.series[0]} à ${t.series[t.series.length - 1]}`;

export type EtatInscription = "ouverte" | "pas-ouverte" | "complet" | "close" | "hors-serie" | "absente";

/** peut-on s'inscrire aujourd'hui dans cette discipline de ce tournoi ? */
export function etatInscription(p: Partie, t: Tournoi, d: Discipline): EtatInscription {
  if (!t.disciplines.includes(d)) return "absente";
  if (!peutSInscrire(p.classements[d], t)) return "hors-serie";
  if (p.date < ouvertureInscriptions(t)) return "pas-ouverte";
  if (p.date > clotureInscriptions(t)) return "close";
  const complet = t.complet[d];
  if (complet && p.date >= complet) return "complet";
  return "ouverte";
}

/** les inscriptions d'un tournoi peuvent encore être modifiées */
export const modifiable = (p: Partie, t: Tournoi) => p.date <= clotureInscriptions(t);

/**
 * inscrit le joueur à un tournoi dans 1 ou 2 disciplines (remplace son
 * inscription à ce tournoi s'il en avait une) ; lève une erreur si c'est impossible
 */
export function inscrire(p: Partie, tournoiId: string, disciplines: Discipline[], partenaires: Partial<Record<Discipline, ChoixPartenaire>> = {}): Partie {
  const t = tournoiDe(p, tournoiId);
  if (!t) throw new Error("tournoi inconnu");
  if (!modifiable(p, t)) throw new Error(`les inscriptions de ce tournoi sont closes depuis le ${clotureInscriptions(t)}`);
  const choix = [...new Set(disciplines)];
  if (choix.length === 0 || choix.length > 2) throw new Error("1 ou 2 disciplines par tournoi");
  const deja = inscriptionA(p, tournoiId)?.disciplines ?? [];
  for (const d of choix) {
    if (deja.includes(d)) continue;
    const etat = etatInscription(p, t, d);
    if (etat === "absente") throw new Error(`pas de ${NOMS_DISCIPLINES[d]} à ce tournoi`);
    if (etat === "hors-serie") throw new Error(`classé ${p.classements[d]} en ${NOMS_DISCIPLINES[d]}, ce tournoi est réservé aux séries ${seriesDe(t)}`);
    if (etat === "pas-ouverte") throw new Error(`les inscriptions ouvrent le ${ouvertureInscriptions(t)}`);
    // tableau complet : inscription possible en liste d'attente
  }
  // un tableau par jour, y compris avec un autre tournoi le même week-end
  const jours = choix.map(d => dateDuTableau(t, d));
  if (new Set(jours).size < jours.length) throw new Error(`le ${choix.map(d => NOMS_DISCIPLINES[d]).join(" et le ")} se jouent le même jour`);
  for (const autre of inscriptionsDuWeekEnd(p, t.date).filter(x => x.tournoiId !== tournoiId)) {
    const ta = tournoiDe(p, autre.tournoiId)!;
    for (const d of autre.disciplines.filter(x => autre.statuts?.[x] !== "refusee"))
      if (jours.includes(dateDuTableau(ta, d))) throw new Error(`déjà inscrit ce jour-là : ${libelleTournoi(ta)}, ${NOMS_DISCIPLINES[d]}`);
  }
  const avant = inscriptionA(p, tournoiId);
  // partenaires en double et en mixte : un membre qui accepte, ou « au choix »
  const choixPartenaires: Partial<Record<Discipline, ChoixPartenaire>> = {};
  for (const d of choix.filter(x => x !== "simple")) {
    const voulu = partenaires[d] ?? avant?.partenaires?.[d] ?? AU_CHOIX;
    if (voulu !== AU_CHOIX && !partenairesPossibles(p, t, d).some(m => m.id === voulu))
      throw new Error(`ce partenaire ne peut pas jouer le ${NOMS_DISCIPLINES[d]} avec toi à ce tournoi`);
    choixPartenaires[d] = voulu;
  }
  const statuts: Partial<Record<Discipline, StatutInscription>> = {};
  for (const d of choix) {
    const garde = avant?.statuts?.[d] && avant.partenaires?.[d] === choixPartenaires[d] ? avant.statuts[d] : undefined;
    statuts[d] = garde ?? (etatInscription(p, t, d) === "complet" ? "attente" : choixPartenaires[d] === AU_CHOIX ? "recherche" : "envoyee");
  }
  const nouvelle: Inscription = {
    tournoiId, disciplines: choix, envoyee: avant?.envoyee ?? p.date, statuts,
    ...(Object.keys(choixPartenaires).length ? { partenaires: choixPartenaires } : {}),
    ...(avant?.traitee ? { traitee: avant.traitee } : {}),
  };
  return { ...p, inscriptions: [...p.inscriptions.filter(x => x.tournoiId !== tournoiId), nouvelle] };
}

/**
 * membres du club qui accepteraient de jouer cette discipline avec le joueur à
 * ce tournoi : affinité suffisante, bon sexe, classement admis par le tournoi
 */
export function partenairesPossibles(p: Partie, t: Tournoi, d: Discipline): MembreClub[] {
  if (d === "simple") return [];
  const genre = d === "mixte" ? (p.joueur.genre === "homme" ? "femme" : "homme") : p.joueur.genre;
  return p.effectif
    .filter(m => m.genre === genre && (p.relations?.[m.id]?.affinite ?? 0) >= SEUIL_PARTENAIRE && peutSInscrire(classementsMembre(m)[d], t))
    .sort((a, b) => (p.relations[b.id]?.affinite ?? 0) - (p.relations[a.id]?.affinite ?? 0));
}

export function desinscrire(p: Partie, tournoiId: string): Partie {
  const t = tournoiDe(p, tournoiId);
  if (t && !modifiable(p, t)) throw new Error("les inscriptions de ce tournoi sont closes : impossible de se désinscrire");
  return { ...p, inscriptions: p.inscriptions.filter(x => x.tournoiId !== tournoiId) };
}

/**
 * inscription conseillée : pour le premier week-end encore ouvert (celui de
 * la semaine prochaine), un tableau par jour dans les disciplines demandées,
 * dans les tournois ouverts à son classement. Sert aux simulations.
 */
export function inscriptionConseillee(p: Partie, disciplines: Discipline[] = ["simple", "double"]): Partie {
  const samedi = plusJours(samediDeLaSemaine(p), 7);
  if (inscriptionsDuWeekEnd(p, samedi).length) return p;
  let q = p;
  for (const d of disciplines) {
    for (const t of tournoisDuWeekEnd(p, samedi)) {
      if (etatInscription(q, t, d) !== "ouverte") continue;
      const actuelles = inscriptionA(q, t.id)?.disciplines ?? [];
      try { q = inscrire(q, t.id, [...actuelles, d]); break; } catch { /* jour déjà pris : tournoi suivant */ }
    }
  }
  return q;
}

// ---------------------------------------------------------------- tirage et tableaux

function tirer(h: Hasard, p: Partie, t: Tournoi, d: Discipline, choix: ChoixPartenaire = AU_CHOIX): Tirage {
  const partenaire: Partenaire | undefined = d === "simple" ? undefined : (() => {
    const membre = p.effectif.find(m => m.id === choix);
    if (membre) return { nom: membre.nom, cote: membre.cotes[d], niveau: membre.niveau[d], id: membre.id, synergie: synergie(p.relations?.[membre.id]?.affinite ?? 0) };
    // partenaire trouvé au choix : un inconnu d'à peu près le même niveau, et une paire qui ne se connaît pas
    const cote = Math.max(400, p.cotes[d] + entier(h, -150, 150));
    const genre = d === "mixte" ? (p.joueur.genre === "homme" ? "femme" : "homme") : p.joueur.genre;
    const nom = genererInscrit(h, "simple", genre, ["D7"]).noms[0];
    return { nom, cote, niveau: Math.max(400, Math.round(cote + gaussienne(h, 0, 100))), synergie: SYNERGIE_AU_CHOIX };
  })();
  const c = composerTableau(h, d, p.joueur.genre, t.series, t.inscrits[d] ?? 12, partenaire ? [p.cotes[d], partenaire.cote] : [p.cotes[d]],
    DONNEES_CLUB.adversaires, partenaire ? [partenaire.nom] : []);
  return {
    nom: `${capitale(NOMS_DISCIPLINES[d])} ${c.nom}`, teteDeSerie: c.teteDeSerie, inscrits: c.adversaires.length + 1,
    numero: c.numero, nombreTableaux: c.nombreTableaux, adversaires: c.adversaires, ...(partenaire ? { partenaire } : {}),
  };
}

/** l'organisateur valide les inscriptions envoyées, et tranche les listes d'attente à la clôture */
function traiterInscriptions(p: Partie): Partie {
  const journal: Evenement[] = [];
  let change = false;
  const inscriptions = p.inscriptions.map(ins => {
    const t = tournoiDe(p, ins.tournoiId);
    if (!t || !ins.statuts) return ins;
    const statuts = { ...ins.statuts }, traitee = { ...ins.traitee };
    const clos = p.date > clotureInscriptions(t);
    for (const d of ins.disciplines) {
      const st = statuts[d];
      if (st === "envoyee" && (clos || p.date >= plusJours(ins.envoyee, DELAI_VALIDATION))) {
        statuts[d] = "validee"; traitee[d] = p.date; change = true;
        journal.push({ date: p.date, type: "inscription", texte: `Inscription validée : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` });
      } else if (st === "recherche" && clos) {
        const trouve = aleaDeCle(`${p.graine}|${t.id}|${d}|partenaire`) < CHANCE_PARTENAIRE_AU_CHOIX;
        statuts[d] = trouve ? "validee" : "refusee"; traitee[d] = p.date; change = true;
        journal.push({
          date: p.date, type: "inscription",
          texte: trouve ? `Partenaire trouvé au choix : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` : `Pas de partenaire trouvé : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.`,
        });
      } else if (st === "attente" && clos) {
        const retenu = aleaDeCle(`${p.graine}|${t.id}|${d}|attente`) < CHANCE_LISTE_ATTENTE
          && (ins.partenaires?.[d] !== AU_CHOIX || aleaDeCle(`${p.graine}|${t.id}|${d}|partenaire`) < CHANCE_PARTENAIRE_AU_CHOIX);
        statuts[d] = retenu ? "validee" : "refusee"; traitee[d] = p.date; change = true;
        journal.push({
          date: p.date, type: "inscription",
          texte: retenu ? `Repêché sur liste d'attente : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` : `Non retenu (liste d'attente) : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.`,
        });
      }
    }
    return { ...ins, statuts, traitee };
  });
  return change ? { ...p, inscriptions, journal: [...p.journal, ...journal] } : p;
}

/** tirage des tableaux du week-end à venir (le lundi de la semaine du tournoi) */
function effectuerTirages(p: Partie): Partie {
  const samedi = samediDeLaSemaine(p);
  const aTirer = inscriptionsDuWeekEnd(p, samedi).filter(x => disciplinesRetenues(x).some(d => !x.tirages?.[d]));
  if (!aTirer.length) return p;
  const h = creerHasard(p.hasard);
  const journal: Evenement[] = [];
  const convocations: Message[] = [];
  const inscriptions = p.inscriptions.map(ins => {
    if (!aTirer.includes(ins)) return ins;
    const t = tournoiDe(p, ins.tournoiId)!;
    const tirages = { ...ins.tirages };
    for (const d of disciplinesRetenues(ins)) {
      if (tirages[d] || !peutSInscrire(p.classements[d], t)) continue;
      const tirage = tirer(h, p, t, d, ins.partenaires?.[d]);
      tirages[d] = tirage;
      journal.push({
        date: p.date, type: "tirage",
        texte: `Tirage, ${libelleTournoi(t)} (${dateDuTableau(t, d) === t.date ? "samedi" : "dimanche"}) : ${tirage.nom}, tête de série n°${tirage.teteDeSerie} sur ${tirage.inscrits}.`,
      });
      convocations.push(messageConvocation(t, tirage.nom, jourEnClair(dateDuTableau(t, d)), p.date, tirage.teteDeSerie, tirage.inscrits));
    }
    return { ...ins, tirages };
  });
  return recevoir({ ...p, inscriptions, hasard: h.etat(), journal: [...p.journal, ...journal] }, convocations);
}

/** tableau du joueur ce jour-là, s'il en a un */
function tableauDuJour(p: Partie, date: string): { ins: Inscription; t: Tournoi; d: Discipline } | null {
  const samedi = jourSemaine(date) === 0 ? plusJours(date, -1) : date;
  for (const ins of inscriptionsDuWeekEnd(p, samedi)) {
    const t = tournoiDe(p, ins.tournoiId)!;
    const d = disciplinesRetenues(ins).find(x => dateDuTableau(t, x) === date);
    if (d) return { ins, t, d };
  }
  return null;
}

/** le matin d'un jour de tournoi : le tableau est simulé et la journée commence */
function preparerJournee(p: Partie, date: string): Partie {
  const jour = tableauDuJour(p, date);
  if (!jour) return p;
  const { ins, t, d } = jour;
  if (!peutSInscrire(p.classements[d], t)) {
    return { ...p, journal: [...p.journal, { date, type: "tournoi", texte: `${libelleTournoi(t)} : inscription en ${NOMS_DISCIPLINES[d]} refusée, classé ${p.classements[d]} (séries ${seriesDe(t)}).` }] };
  }
  const h = creerHasard(p.hasard);
  const tirage = ins.tirages?.[d] ?? tirer(h, p, t, d, ins.partenaires?.[d]);
  const joueur: JoueurInscrit = {
    nom: p.joueur.nom, attributs: p.etat.attributs, genre: p.joueur.genre,
    forme: p.etat.forme, cote: p.cotes[d],
    ...(tirage.partenaire ? { partenaire: tirage.partenaire, synergie: tirage.partenaire.synergie ?? 0 } : {}),
  };
  const resultat = simulerTableau(h, {
    nom: tirage.nom, discipline: d, genre: p.joueur.genre, series: t.series,
    inscrits: tirage.inscrits, format: "poules", competition: t.competition, jours: 1,
  }, joueur, tirage.adversaires);
  // les matchs qui précèdent le premier match du joueur sont déjà joués quand il entre sur le terrain
  const premier = resultat.matchs.findIndex(estMatchDuJoueur);
  return { ...p, hasard: h.etat(), journee: { date, tournoiId: t.id, discipline: d, tirage, resultat, revele: Math.max(0, premier) } };
}

const estMatchDuJoueur = (m: MatchJoue) => m.a.joueur || m.b.joueur;

/** joue le prochain match du joueur (et les autres matchs du tableau qui le précèdent) */
export function jouerProchainMatch(p: Partie): Partie {
  const j = p.journee;
  if (!j) return p;
  const matchs = j.resultat.matchs;
  let revele = j.revele;
  while (revele < matchs.length && !estMatchDuJoueur(matchs[revele])) revele++;
  revele = Math.min(matchs.length, revele + 1);
  // s'il ne reste plus de match du joueur, le reste du tableau se termine
  if (!matchs.slice(revele).some(estMatchDuJoueur)) revele = matchs.length;
  // tous les matchs qui précèdent son prochain match se jouent (autres poules, quarts de finale…) :
  // son adversaire est alors connu, et le tableau final se remplit au fur et à mesure
  while (revele < matchs.length && !estMatchDuJoueur(matchs[revele])) revele++;
  return { ...p, journee: { ...j, revele } };
}

/** prochain match à jouer par le joueur dans la journée en cours (null s'il n'en a plus) */
export function prochainMatchDuJoueur(p: Partie): MatchJoue | null {
  const j = p.journee;
  if (!j) return null;
  return j.resultat.matchs.slice(j.revele).find(estMatchDuJoueur) ?? null;
}

/** applique la journée de tournoi terminée : résultats, points en attente, journal ; renvoie les matchs comme séances */
function appliquerJournee(p: Partie, j: JourneeTournoi): { partie: Partie; matchs: SeanceProgrammee[] } {
  const t = tournoiDe(p, j.tournoiId)!;
  const d = j.discipline, r = j.resultat, tirage = j.tirage;
  const mesMatchs = r.matchs.filter((m): m is MatchJoue & { pointsJoueur: number } => m.pointsJoueur != null);
  const matchs = mesMatchs.map(m => ({ id: "match-competition", duree: Math.round(m.duree) }));
  const resultat: ResultatTableau = {
    date: j.date, tournoi: libelleTournoi(t), tableau: tirage.nom, discipline: d, stade: r.stade,
    teteDeSerie: tirage.teteDeSerie, inscrits: tirage.inscrits, numeroTableau: tirage.numero, nombreTableaux: tirage.nombreTableaux,
    victoires: r.victoires, defaites: r.defaites, points: r.pointsCote,
    matchs: mesMatchs.map(m => {
      const jeSuisA = m.a.joueur, adv = jeSuisA ? m.b : m.a;
      return {
        tour: m.tour, adversaires: adv.noms.join(" / "), cotesAdverses: adv.cotes,
        victoire: (m.vainqueur === "a") === jeSuisA,
        score: m.sets.map(s => (jeSuisA ? `${s.a}-${s.b}` : `${s.b}-${s.a}`)).join(" "),
        forme: Math.round(m.formeJoueur ?? 0), points: m.pointsJoueur,
      };
    }),
  };
  // ce que les résultats apportent au joueur
  const vus = mesMatchs.map(m => versMatchDuJoueur(m, p.joueur.genre, d));
  const attributs = { ...p.etat.attributs };
  const effets: string[] = [];
  for (const v of vus) {
    const effet = effetDuMatch(v, attributs);
    if (!effet) continue;
    const parts = (Object.entries(effet.gains) as [Attribut, number][]).filter(([, g]) => g >= 0.01)
      .map(([a, g]) => { attributs[a] = Math.min(100, attributs[a] + g); return `+${g.toFixed(2)} ${INFOS_ATTRIBUTS[a].nom.toLowerCase()}`; });
    if (parts.length) effets.push(`${effet.raison[0].toUpperCase()}${effet.raison.slice(1)} : ${parts.join(", ")}`);
  }
  if (effets.length) resultat.effets = effets;
  resultat.matchs.forEach((m, i) => { m.chances = Math.round(vus[i].chances * 100); });
  // succès
  const historiqueMatchs = [...(p.historiqueMatchs ?? []), ...vus];
  const nouveaux = succesDebloques((p.succes ?? []).map(x => x.id), {
    tousLesMatchs: historiqueMatchs, matchsDuJour: vus, stade: r.stade, teteDeSerie: tirage.teteDeSerie,
    tableauxJoues: p.resultats.length + 1, meilleurClassement: meilleurClassement(p),
  });
  const bilan = r.stade === "vainqueur" ? "remporte le tableau" : r.stade === "poule" ? "sort en poule" : `s'arrête en ${r.stade}`;
  // jouer ensemble : les victoires rapprochent, les séries de défaites éloignent
  const partenaireClub = tirage.partenaire?.id;
  let relations = p.relations ?? {};
  const evenementsRelation: Evenement[] = [];
  if (partenaireClub) {
    const effet = journeeEnPaire(relations[partenaireClub], vus.map(v => v.victoire), r.stade);
    const maj = renforcer(relations, [{ id: partenaireClub, gain: effet.gain, matchs: mesMatchs.length, serieDefaites: effet.serieDefaites }], j.date, false);
    relations = maj.relations;
    const nom = tirage.partenaire!.nom;
    evenementsRelation.push({ date: j.date, type: "relation", texte: `Affinité avec ${nom} : ${effet.gain >= 0 ? "+" : ""}${effet.gain} (${Math.round(relations[partenaireClub].affinite)}).` });
    if (maj.partenairesPerdus.length) evenementsRelation.push({ date: j.date, type: "relation", texte: `${nom} n'a plus envie de jouer en tournoi avec toi pour l'instant.` });
  }
  // le téléphone : l'entraîneur salue une belle performance, le groupe du club un titre
  const gagnes = resultat.matchs.filter(m => m.victoire && m.chances != null).sort((a, b) => a.chances! - b.chances!);
  const bilanTournoi = {
    tournoi: libelleTournoi(t), tableau: tirage.nom, stade: r.stade, victoires: r.victoires, defaites: r.defaites, points: r.pointsCote,
    teteDeSerie: tirage.teteDeSerie, ...(gagnes[0] ? { plusBelleVictoire: { adversaires: gagnes[0].adversaires, chances: gagnes[0].chances! } } : {}),
  };
  const messages = [...(p.messages ?? []), ...[messageEntraineur(p.joueur.nom, bilanTournoi, j.date), messageTitreGroupe(p.joueur.nom, bilanTournoi, j.date, p.effectif ?? [])]
    .filter((m): m is Message => m !== null)];
  return {
    partie: {
      ...p,
      relations,
      messages,
      etat: { ...p.etat, attributs },
      historiqueMatchs,
      succes: [...(p.succes ?? []), ...nouveaux.map(x => ({ id: x.id, date: j.date }))],
      pointsEnAttente: { ...p.pointsEnAttente, [d]: p.pointsEnAttente[d] + r.pointsCote },
      matchsSaison: { ...p.matchsSaison, [d]: p.matchsSaison[d] + mesMatchs.length },
      resultats: [...p.resultats, resultat],
      journal: [...p.journal,
        { date: j.date, type: "tournoi", texte: `${libelleTournoi(t)}, ${tirage.nom} : ${bilan} (${r.victoires} V / ${r.defaites} D, ${r.pointsCote >= 0 ? "+" : ""}${r.pointsCote} pts).` },
        ...effets.map(e => ({ date: j.date, type: "progres" as const, texte: e })),
        ...nouveaux.map(x => ({ date: j.date, type: "succes" as const, texte: `Succès débloqué : ${x.nom} (${x.description.toLowerCase()}).` })),
        ...evenementsRelation],
      journee: null,
    },
    matchs,
  };
}

// ---------------------------------------------------------------- classement

/** mise à jour hebdomadaire du classement (nuit du mercredi au jeudi) */
function miseAJourClassement(p: Partie, date: string): Partie {
  const brutes = Object.fromEntries(DISCIPLINES.map(d => [d, p.cotes[d] + p.pointsEnAttente[d]])) as Cotes;
  const cotes = ajusterCotes(brutes, p.joueur.genre);
  const classements = classementsDe(cotes, p.joueur.genre);
  const journal: Evenement[] = [];
  for (const d of DISCIPLINES) {
    const avant = p.classements[d], apres = classements[d];
    if (avant !== apres) {
      const monte = rangClassement(apres) > rangClassement(avant);
      journal.push({ date, type: "classement", texte: `${monte ? "Montée" : "Descente"} en ${apres} en ${NOMS_DISCIPLINES[d]} (cote ${cotes[d]}).` });
    }
  }
  const suite: Partie = {
    ...p, cotes, classements, pointsEnAttente: zeros(), journal: [...p.journal, ...journal],
    historiqueCotes: [...(p.historiqueCotes ?? []).filter(x => x.date !== date), { date, cotes }],
  };
  // créneaux nouvellement accessibles
  const avantAcces = new Set(creneauxAccessibles(profilAcces(p)).map(c => c.id));
  for (const c of creneauxAccessibles(profilAcces(suite)).filter(c => !avantAcces.has(c.id) && c.seance === "club-dirige"))
    suite.journal.push({ date, type: "creneau", texte: `Nouveau créneau accessible : ${c.nom}, ${c.debut}-${c.fin}.` });
  // objectifs de carrière
  const atteints = [...suite.objectifsAtteints];
  const verifier = (id: string, ok: boolean) => {
    if (ok && !atteints.includes(id)) {
      atteints.push(id);
      const o = OBJECTIFS_CLUB.find(x => x.id === id)!;
      suite.journal.push({ date, type: "objectif", texte: `Objectif atteint : ${o.nom}${o.debloque ? ` (débloque ${o.debloque})` : ""}.` });
    }
  };
  verifier("r5", rangClassement(meilleurClassement(suite)) >= rangClassement("R5"));
  verifier("n3", rangClassement(meilleurClassement(suite)) >= rangClassement("N3"));
  const nouveaux = succesDebloques((suite.succes ?? []).map(x => x.id), {
    tousLesMatchs: suite.historiqueMatchs ?? [], matchsDuJour: [], tableauxJoues: suite.resultats.length, meilleurClassement: meilleurClassement(suite),
  });
  for (const x of nouveaux) suite.journal.push({ date, type: "succes", texte: `Succès débloqué : ${x.nom} (${x.description.toLowerCase()}).` });
  return { ...suite, objectifsAtteints: atteints, succes: [...(suite.succes ?? []), ...nouveaux.map(x => ({ id: x.id, date }))] };
}

// ---------------------------------------------------------------- jour par jour

/** rencontres d'interclubs du jour : résultats, points de cote des joueurs du club, journal */
function jouerInterclubsDuJour(p: Partie, date: string): Partie {
  if (!p.interclubs?.poules.some(po => po.rencontres.some(r => r.date === date && !r.jouee))) return p;
  const h = creerHasard(p.hasard);
  const { interclubs, points, jouees } = jouerRencontres(h, p.interclubs, p.effectif, date);
  const effectif = p.effectif.map(m => {
    const pts = points.get(m.id);
    if (!pts) return m;
    const cotes = { ...m.cotes };
    for (const d of DISCIPLINES) cotes[d] += pts[d] ?? 0;
    return { ...m, cotes: ajusterCotes(cotes, m.genre) };
  });
  const journal: Evenement[] = jouees.map(({ poule, rencontre: r }): Evenement | null => {
    const gabDomicile = poule.equipes.find(e => e.id === r.domicile)!.gab != null;
    if (!gabDomicile && poule.equipes.find(e => e.id === r.exterieur)!.gab == null) return null;
    const [pour, contre] = gabDomicile ? r.score! : [r.score![1], r.score![0]];
    const adv = nomEquipe(poule, gabDomicile ? r.exterieur : r.domicile);
    const issue = pour > contre ? "victoire" : pour === contre ? "match nul" : "défaite";
    return { date, type: "interclubs", texte: `Interclubs ${poule.division}, équipe ${poule.equipeGab} : ${issue} ${pour}-${contre} contre ${adv}.` };
  }).filter((e): e is Evenement => e !== null);
  return { ...p, hasard: h.etat(), interclubs, effectif, journal: [...p.journal, ...journal] };
}

/** créneaux du club suivis ce jour-là par le joueur */
export function creneauxSuivisLe(p: Partie, date: string) {
  if (enTreve(date)) return [];
  const { creneaux } = programmeDuJour(p, date);
  return creneauxAccessibles(profilAcces(p)).filter(c => c.jour === jourSemaine(date) && creneaux.includes(c.id));
}

/** séances du jour : le joueur joue avec quelques membres présents, l'affinité monte */
function seancesEnClub(p: Partie, date: string): Partie {
  const creneaux = creneauxSuivisLe(p, date);
  if (!creneaux.length || !p.effectif) return p;
  const valeur = valeurIC({ cotes: p.cotes });
  let relations = p.relations ?? {};
  const nouveaux: string[] = [];
  for (const c of creneaux) {
    const r = renforcer(relations, rencontresDeSeance(p.effectif, c.id, date, p.graine, valeur), date);
    relations = r.relations;
    nouveaux.push(...r.nouveauxPartenaires);
  }
  const journal: Evenement[] = nouveaux.map(id => {
    const m = p.effectif.find(x => x.id === id)!;
    return { date, type: "relation", texte: `${m.nom} accepte désormais de jouer en tournoi avec toi (affinité ${SEUIL_PARTENAIRE}).` };
  });
  const whatsapp = nouveaux.map(id => messagePartenaire(p.effectif.find(x => x.id === id)!, p.joueur.genre, p.joueur.nom, date));
  return recevoir({ ...p, relations, journal: journal.length ? [...p.journal, ...journal] : p.journal }, whatsapp);
}

/** fin d'une journée : séances (ou matchs), interclubs, classement le mercredi soir, lendemain ; tirages le lundi */
function finirJour(p: Partie, seances: SeanceProgrammee[]): Partie {
  const date = p.date;
  const matin = lireForme(p.etat.forme);
  const charge = seances.reduce((s, sp) => s + chargeSeance(chargeDe(sp)), 0);
  const tournoi = seances.some(sp => sp.id === "match-competition") ? p.resultats.at(-1)?.tournoi : undefined;
  const point: PointForme = {
    date, forme: Math.round(matin.forme), condition: Math.round(matin.condition), fatigue: Math.round(matin.fatigue), charge: Math.round(charge),
    ...(tournoi ? { tournoi } : {}),
  };
  const enClub = seances.some(sp => sp.id === "match-competition") ? p : seancesEnClub(p, date);
  let partie: Partie = jouerInterclubsDuJour({
    ...enClub, etat: avancerJourJoueur(p.etat, seances), historiqueForme: [...(p.historiqueForme ?? []), point],
  }, date);
  if (jourSemaine(date) === 3) partie = miseAJourClassement(partie, date);
  const lendemain = plusJours(date, 1);
  if (lendemain > FIN_SAISON) {
    partie = miseAJourClassement(partie, date);
    return {
      ...partie, date: lendemain, terminee: true,
      journal: [...partie.journal, { date, type: "saison", texte: `Fin de saison : classé ${formatClassements(partie.classements)}.` }],
    };
  }
  partie = { ...partie, date: lendemain };
  return jourSemaine(lendemain) === 1 ? effectuerTirages({ ...partie, relations: estomper(partie.relations ?? {}) }) : partie;
}

/**
 * passe à la journée suivante. Un jour de tournoi, la journée commence et
 * s'arrête là : le joueur joue ses matchs (jouerProchainMatch), puis
 * terminerJournee.
 */
export function avancerJour(p: Partie): Partie {
  if (p.terminee || p.journee) return p;
  const avecTirages = effectuerTirages(traiterInscriptions(p));
  const prepare = jourSemaine(p.date) === 6 || jourSemaine(p.date) === 0 ? preparerJournee(avecTirages, p.date) : avecTirages;
  if (prepare.journee) return prepare;
  return finirJour(prepare, seancesDuJour(prepare, prepare.date));
}

/** termine la journée de tournoi (les matchs restants sont joués) et passe au lendemain */
export function terminerJournee(p: Partie): Partie {
  if (!p.journee) return p;
  const { partie, matchs } = appliquerJournee(p, p.journee);
  // un jour de tournoi, pas d'entraînement
  return finirJour(partie, matchs.length ? matchs : seancesDuJour(partie, partie.date));
}

/** avance jour après jour jusqu'au matin du prochain tournoi (ou la fin de saison) */
export function avancerJusquAuTournoi(p: Partie): Partie {
  let partie = p;
  for (let i = 0; i < 400 && !partie.terminee && !partie.journee; i++) partie = avancerJour(partie);
  return partie;
}

/**
 * avance jusqu'au lundi suivant ; les journées de tournoi rencontrées sont
 * jouées d'un bloc (simulations, tests)
 */
export function avancerSemaine(p: Partie): Partie {
  let partie = p;
  do {
    if (partie.terminee) return partie;
    partie = partie.journee ? terminerJournee(partie) : avancerJour(partie);
  } while (partie.journee || jourSemaine(partie.date) !== 1);
  return partie;
}

/** les jours restants de la semaine (jusqu'au dimanche) et leurs séances prévues, hors matchs */
export function semaineAVenir(p: Partie): { date: string; seances: SeanceProgrammee[] }[] {
  const jours: { date: string; seances: SeanceProgrammee[] }[] = [];
  let d = p.date;
  do {
    jours.push({ date: d, seances: seancesDuJour(p, d) });
    d = plusJours(d, 1);
  } while (jourSemaine(d) !== 1 && d <= FIN_SAISON);
  return jours;
}

/** ce qui est prévu un jour donné, pour les calendriers */
export interface PlanDuJour {
  date: string;
  seances: SeanceProgrammee[];
  /** tableau auquel le joueur est inscrit ce jour-là */
  tableau?: { tournoi: Tournoi; discipline: Discipline; tirage?: Tirage };
  /** le jour a un programme réglé à part */
  exception: boolean;
  treve: boolean;
  passe: boolean;
}

export function planDuJour(p: Partie, date: string): PlanDuJour {
  const js = jourSemaine(date);
  const samedi = js === 0 ? plusJours(date, -1) : js === 6 ? date : null;
  let tableau: PlanDuJour["tableau"];
  if (samedi) for (const ins of inscriptionsDuWeekEnd(p, samedi)) {
    const t = tournoiDe(p, ins.tournoiId)!;
    const d = ins.disciplines.find(x => dateDuTableau(t, x) === date && ins.statuts?.[x] !== "refusee");
    if (d) tableau = { tournoi: t, discipline: d, ...(ins.tirages?.[d] ? { tirage: ins.tirages[d] } : {}) };
  }
  return {
    date,
    seances: seancesDuJour(p, date),
    ...(tableau ? { tableau } : {}),
    exception: date in p.programme.exceptions,
    treve: enTreve(date),
    passe: date < p.date,
  };
}

/** charge estimée d'une journée de tournoi : 3 à 4 matchs d'environ 28 minutes à intensité 8 */
export const CHARGE_JOURNEE_TOURNOI = Math.round(3.5 * 28 * 8);

/**
 * projection de la forme sur les jours à venir avec le programme prévu
 * (semaine type, jours réglés à part, midis) et les tournois inscrits,
 * chaque jour de tableau comptant comme une journée de matchs
 */
export function projeterForme(p: Partie, jours = 56): PointForme[] {
  const points: PointForme[] = [];
  let forme = p.etat.forme;
  for (let i = 0, d = p.date; i < jours && d <= FIN_SAISON; i++, d = plusJours(d, 1)) {
    const plan = planDuJour(p, d);
    const charge = plan.tableau ? CHARGE_JOURNEE_TOURNOI : plan.seances.reduce((s, sp) => s + chargeSeance(chargeDe(sp)), 0);
    const l = lireForme(forme);
    points.push({
      date: d, forme: Math.round(l.forme), condition: Math.round(l.condition), fatigue: Math.round(l.fatigue), charge: Math.round(charge),
      ...(plan.tableau ? { tournoi: `${libelleTournoi(plan.tableau.tournoi)}, ${NOMS_DISCIPLINES[plan.tableau.discipline]}` } : {}),
    });
    forme = avancerJourForme(forme, charge);
  }
  return points;
}

/** le joueur ouvre une conversation de son téléphone : ses messages sont lus */
export const lireFil = (p: Partie, fil: string): Partie => ({ ...p, messages: marquerLus(p.messages ?? [], fil) });
