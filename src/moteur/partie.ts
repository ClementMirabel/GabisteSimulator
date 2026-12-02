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
import { CRENEAUX_GAB, OBJECTIFS_CLUB, creneauxAccessibles, seanceDuCreneauLe, type Genre, type ProfilAcces } from "./club.ts";
import { ajusterCotes, type Cotes } from "./cote.ts";
import { ETAT_FORME_REPOS, avancerJour, lireForme, type LectureForme } from "./forme.ts";
import { creerHasard, entier, type Hasard } from "./hasard.ts";
import { DISCIPLINES, classementDeCote, niveauJoueur, type Discipline } from "./niveau.ts";
import { avancerJourJoueur, nouveauJoueur, type EtatJoueur } from "./progression.ts";
import type { SeanceProgrammee } from "./seances.ts";
import { composerTableau, simulerTableau, type Inscrit, type JoueurInscrit, type MatchJoue } from "./tournoi.ts";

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
}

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

export interface Inscription {
  tournoiId: string;
  /** disciplines choisies (2 au plus, un tableau par jour) */
  disciplines: Discipline[];
  tirages?: Partial<Record<Discipline, Tirage>>;
}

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
  matchs: { tour: string; adversaires: string; cotesAdverses: number[]; victoire: boolean; score: string; forme: number; points: number }[];
}

export type TypeEvenement = "entrainement" | "tournoi" | "tirage" | "classement" | "objectif" | "creneau" | "saison" | "info";

export interface Evenement {
  date: string;
  type: TypeEvenement;
  texte: string;
}

export interface Partie {
  version: 4;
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
  terminee: boolean;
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
  const calendrier = genererCalendrier(h);
  const niveau = niveauJoueur(options.attributs, options.genre);
  // à l'arrivée, la cote officielle reflète le niveau réel
  const cotes = ajusterCotes(Object.fromEntries(DISCIPLINES.map(d => [d, Math.round(niveau[d].cote)])) as Cotes, options.genre);
  // un été tranquille : un peu de jeu, une condition modeste au 1er septembre
  let forme = ETAT_FORME_REPOS;
  for (let j = 0; j < 42; j++) forme = avancerJour(forme, j % 7 === 2 ? 450 : 0);
  const classements = classementsDe(cotes, options.genre);
  return {
    version: 4,
    graine,
    joueur: { nom: options.nom, genre: options.genre },
    date: DEBUT_SAISON,
    etat: nouveauJoueur(options.attributs, forme),
    cotes, classements, pointsEnAttente: zeros(), matchsSaison: zeros(),
    equipe: null,
    attributsDebutSaison: { ...options.attributs },
    programme: { creneaux: ["mardi"], perso: {}, exceptions: {} },
    calendrier, inscriptions: [], resultats: [], objectifsAtteints: [],
    journal: [{ date: DEBUT_SAISON, type: "saison", texte: `${options.nom} rejoint le GAB, classé ${formatClassements(classements)}.` }],
    hasard: h.etat(),
    terminee: false,
  };
}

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
export function inscrire(p: Partie, tournoiId: string, disciplines: Discipline[]): Partie {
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
    if (etat === "complet") throw new Error(`le tableau de ${NOMS_DISCIPLINES[d]} est complet`);
  }
  // un tableau par jour, y compris avec un autre tournoi le même week-end
  const jours = choix.map(d => dateDuTableau(t, d));
  if (new Set(jours).size < jours.length) throw new Error(`le ${choix.map(d => NOMS_DISCIPLINES[d]).join(" et le ")} se jouent le même jour`);
  for (const autre of inscriptionsDuWeekEnd(p, t.date).filter(x => x.tournoiId !== tournoiId)) {
    const ta = tournoiDe(p, autre.tournoiId)!;
    for (const d of autre.disciplines)
      if (jours.includes(dateDuTableau(ta, d))) throw new Error(`déjà inscrit ce jour-là : ${libelleTournoi(ta)}, ${NOMS_DISCIPLINES[d]}`);
  }
  return { ...p, inscriptions: [...p.inscriptions.filter(x => x.tournoiId !== tournoiId), { tournoiId, disciplines: choix }] };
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

function tirer(h: Hasard, p: Partie, t: Tournoi, d: Discipline): Tirage {
  // partenaire du club au même niveau (en mixte, de l'autre sexe)
  const partenaire = d === "simple" ? undefined : (() => {
    const cote = Math.max(400, p.cotes[d] + entier(h, -100, 100));
    return { nom: "Partenaire du club", cote, niveau: cote };
  })();
  const c = composerTableau(h, d, p.joueur.genre, t.series, t.inscrits[d] ?? 12, partenaire ? [p.cotes[d], partenaire.cote] : [p.cotes[d]]);
  return {
    nom: `${capitale(NOMS_DISCIPLINES[d])} ${c.nom}`, teteDeSerie: c.teteDeSerie, inscrits: c.adversaires.length + 1,
    numero: c.numero, nombreTableaux: c.nombreTableaux, adversaires: c.adversaires, ...(partenaire ? { partenaire } : {}),
  };
}

/** tirage des tableaux du week-end à venir (le lundi de la semaine du tournoi) */
function effectuerTirages(p: Partie): Partie {
  const samedi = samediDeLaSemaine(p);
  const aTirer = inscriptionsDuWeekEnd(p, samedi).filter(x => x.disciplines.some(d => !x.tirages?.[d]));
  if (!aTirer.length) return p;
  const h = creerHasard(p.hasard);
  const journal: Evenement[] = [];
  const inscriptions = p.inscriptions.map(ins => {
    if (!aTirer.includes(ins)) return ins;
    const t = tournoiDe(p, ins.tournoiId)!;
    const tirages = { ...ins.tirages };
    for (const d of ins.disciplines) {
      if (tirages[d] || !peutSInscrire(p.classements[d], t)) continue;
      const tirage = tirer(h, p, t, d);
      tirages[d] = tirage;
      journal.push({
        date: p.date, type: "tirage",
        texte: `Tirage, ${libelleTournoi(t)} (${dateDuTableau(t, d) === t.date ? "samedi" : "dimanche"}) : ${tirage.nom}, tête de série n°${tirage.teteDeSerie} sur ${tirage.inscrits}.`,
      });
    }
    return { ...ins, tirages };
  });
  return { ...p, inscriptions, hasard: h.etat(), journal: [...p.journal, ...journal] };
}

/** joue les tableaux du joueur ce jour-là (au plus un) ; renvoie les matchs à compter comme séances du jour */
function jouerTableauxDuJour(p: Partie, date: string): { partie: Partie; matchs: SeanceProgrammee[] } {
  const samedi = jourSemaine(date) === 0 ? plusJours(date, -1) : date;
  const aJouer = inscriptionsDuWeekEnd(p, samedi).flatMap(ins => {
    const t = tournoiDe(p, ins.tournoiId)!;
    return ins.disciplines.filter(d => dateDuTableau(t, d) === date).map(d => ({ ins, t, d }));
  });
  if (!aJouer.length) return { partie: p, matchs: [] };
  const h = creerHasard(p.hasard);
  const matchs: SeanceProgrammee[] = [];
  const resultats: ResultatTableau[] = [];
  const pointsEnAttente = { ...p.pointsEnAttente }, matchsSaison = { ...p.matchsSaison };
  const journal: Evenement[] = [];
  for (const { ins, t, d } of aJouer) {
    if (!peutSInscrire(p.classements[d], t)) {
      journal.push({ date, type: "tournoi", texte: `${libelleTournoi(t)} : inscription en ${NOMS_DISCIPLINES[d]} refusée, classé ${p.classements[d]} (séries ${seriesDe(t)}).` });
      continue;
    }
    const tirage = ins.tirages?.[d] ?? tirer(h, p, t, d);
    const joueur: JoueurInscrit = {
      nom: p.joueur.nom, attributs: p.etat.attributs, genre: p.joueur.genre,
      forme: p.etat.forme, cote: p.cotes[d], ...(tirage.partenaire ? { partenaire: tirage.partenaire } : {}),
    };
    const r = simulerTableau(h, {
      nom: tirage.nom, discipline: d, genre: p.joueur.genre, series: t.series,
      inscrits: tirage.inscrits, format: "poules", competition: t.competition, jours: 1,
    }, joueur, tirage.adversaires);
    const mesMatchs = r.matchs.filter((m): m is MatchJoue & { pointsJoueur: number } => m.pointsJoueur != null);
    for (const m of mesMatchs) matchs.push({ id: "match-competition", duree: Math.round(m.duree) });
    pointsEnAttente[d] += r.pointsCote;
    matchsSaison[d] += mesMatchs.length;
    resultats.push({
      date, tournoi: libelleTournoi(t), tableau: tirage.nom, discipline: d, stade: r.stade,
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
    });
    const bilan = r.stade === "vainqueur" ? "remporte le tableau" : r.stade === "poule" ? "sort en poule" : `s'arrête en ${r.stade}`;
    journal.push({ date, type: "tournoi", texte: `${libelleTournoi(t)}, ${tirage.nom} : ${bilan} (${r.victoires} V / ${r.defaites} D, ${r.pointsCote >= 0 ? "+" : ""}${r.pointsCote} pts).` });
  }
  return {
    partie: { ...p, hasard: h.etat(), pointsEnAttente, matchsSaison, resultats: [...p.resultats, ...resultats], journal: [...p.journal, ...journal] },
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
  const suite: Partie = { ...p, cotes, classements, pointsEnAttente: zeros(), journal: [...p.journal, ...journal] };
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
  return { ...suite, objectifsAtteints: atteints };
}

// ---------------------------------------------------------------- semaine

/** avance jusqu'au lundi suivant : entraînements, tableaux du week-end, classement le mercredi soir, tirages du week-end suivant */
export function avancerSemaine(p: Partie): Partie {
  if (p.terminee) return p;
  let partie = effectuerTirages(p);
  do {
    const date = partie.date;
    const js = jourSemaine(date);
    let matchs: SeanceProgrammee[] = [];
    if (js === 6 || js === 0) {
      const r = jouerTableauxDuJour(partie, date);
      partie = r.partie;
      matchs = r.matchs;
    }
    // un jour de tournoi, pas d'entraînement
    const seances = matchs.length ? matchs : seancesDuJour(partie, date);
    partie = { ...partie, etat: avancerJourJoueur(partie.etat, seances) };
    if (js === 3) partie = miseAJourClassement(partie, date);
    const lendemain = plusJours(date, 1);
    if (lendemain > FIN_SAISON) {
      partie = miseAJourClassement(partie, date);
      return {
        ...partie, date: lendemain, terminee: true,
        journal: [...partie.journal, { date, type: "saison", texte: `Fin de saison : classé ${formatClassements(partie.classements)}.` }],
      };
    }
    partie = { ...partie, date: lendemain };
  } while (jourSemaine(partie.date) !== 1);
  return effectuerTirages(partie);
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
    const d = ins.disciplines.find(x => dateDuTableau(t, x) === date);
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
