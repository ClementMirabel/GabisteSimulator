/**
 * Une partie : l'état complet d'une carrière (sauvegardable en JSON) et les
 * actions du joueur, semaine par semaine.
 *
 * Chaque semaine :
 *  1. le joueur choisit son programme (créneaux du club, séances perso) ;
 *  2. il s'inscrit aux tournois du week-end (2 tableaux au plus) ;
 *  3. on avance la semaine : entraînements jour par jour, tournois le
 *     week-end, et mise à jour des cotes dans la nuit du mercredi au jeudi
 *     (règlement 03.06 § 2.3) avec les résultats de la semaine précédente.
 *
 * Toutes les fonctions sont pures : elles renvoient une nouvelle partie.
 */
import type { Attributs } from "./attributs.ts";
import {
  DEBUT_SAISON, FIN_SAISON, enTreve, genererCalendrier, jourSemaine, peutSInscrire, plusJours, type TableauOffert, type Tournoi,
} from "./calendrier.ts";
import { rangClassement, type Classement } from "./classements.ts";
import { CRENEAUX_GAB, OBJECTIFS_CLUB, creneauxAccessibles, seanceDuCreneau, type Genre, type ProfilAcces } from "./club.ts";
import { ajusterCotes, type Cotes } from "./cote.ts";
import { ETAT_FORME_REPOS, ajouterCharge, avancerJour, lireForme, type LectureForme } from "./forme.ts";
import { creerHasard, entier } from "./hasard.ts";
import { DISCIPLINES, classementDeCote, niveauJoueur, type Discipline } from "./niveau.ts";
import { avancerJourJoueur, nouveauJoueur, type EtatJoueur } from "./progression.ts";
import type { SeanceProgrammee } from "./seances.ts";
import { simulerTableau, type JoueurInscrit, type MatchJoue } from "./tournoi.ts";

export interface Programme {
  /** créneaux du club suivis (identifiants de CRENEAUX_GAB), s'ils sont accessibles */
  creneaux: string[];
  /** séances perso par jour de la semaine (0 = dimanche … 6 = samedi), placées entre le midi et le soir */
  perso: Partial<Record<number, SeanceProgrammee[]>>;
}

export interface Inscription {
  tournoiId: string;
  /** indices des tableaux choisis dans le tournoi */
  tableaux: number[];
}

export interface ResultatTableau {
  date: string;
  tournoi: string;
  tableau: string;
  discipline: Discipline;
  stade: string;
  victoires: number;
  defaites: number;
  points: number;
  matchs: { tour: string; adversaires: string; cotesAdverses: number[]; victoire: boolean; score: string; forme: number; points: number }[];
}

export type TypeEvenement = "entrainement" | "tournoi" | "classement" | "objectif" | "creneau" | "saison" | "info";

export interface Evenement {
  date: string;
  type: TypeEvenement;
  texte: string;
}

export interface Partie {
  version: 1;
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
const NOMS_DISCIPLINES: Record<Discipline, string> = { simple: "simple", double: "double", mixte: "mixte" };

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
    version: 1,
    joueur: { nom: options.nom, genre: options.genre },
    date: DEBUT_SAISON,
    etat: nouveauJoueur(options.attributs, forme),
    cotes, classements, pointsEnAttente: zeros(), matchsSaison: zeros(),
    equipe: null,
    attributsDebutSaison: { ...options.attributs },
    programme: { creneaux: ["mardi"], perso: {} },
    calendrier, inscriptions: [], resultats: [], objectifsAtteints: [],
    journal: [{ date: DEBUT_SAISON, type: "saison", texte: `${options.nom} rejoint le GAB, classé ${formatClassements(classements)}.` }],
    hasard: h.etat(),
    terminee: false,
  };
}

/** le samedi du week-end de la semaine en cours (le prochain samedi, ou aujourd'hui) */
export function samediDeLaSemaine(p: Partie): string {
  let d = p.date;
  while (jourSemaine(d) !== 6) d = plusJours(d, 1);
  return d;
}

export const tournoisDuWeekEnd = (p: Partie): Tournoi[] => p.calendrier.filter(t => t.date === samediDeLaSemaine(p));

export function definirProgramme(p: Partie, programme: Programme): Partie {
  const inconnus = programme.creneaux.filter(id => !CRENEAUX_GAB.some(c => c.id === id));
  if (inconnus.length) throw new Error(`créneaux inconnus : ${inconnus.join(", ")}`);
  return { ...p, programme };
}

/** inscrit le joueur à des tableaux d'un tournoi du week-end ; lève une erreur si c'est impossible */
export function inscrire(p: Partie, tournoiId: string, tableaux: number[]): Partie {
  const t = tournoisDuWeekEnd(p).find(x => x.id === tournoiId);
  if (!t) throw new Error("ce tournoi n'a pas lieu ce week-end");
  if (tableaux.length === 0 || tableaux.length > 2) throw new Error("1 ou 2 tableaux par tournoi");
  if (new Set(tableaux.map(i => t.tableaux[i]?.discipline)).size !== tableaux.length) throw new Error("un seul tableau par discipline");
  for (const i of tableaux) {
    const tab = t.tableaux[i];
    if (!tab) throw new Error(`tableau inconnu : ${i}`);
    if (!peutSInscrire(p.classements[tab.discipline], tab))
      throw new Error(`classé ${p.classements[tab.discipline]} en ${tab.discipline}, impossible de jouer en ${tab.series.join("/")}`);
  }
  if (p.inscriptions.some(x => calendrierDe(p, x.tournoiId)?.date === t.date)) throw new Error("déjà inscrit à un tournoi ce week-end");
  return { ...p, inscriptions: [...p.inscriptions, { tournoiId, tableaux }] };
}

const calendrierDe = (p: Partie, id: string) => p.calendrier.find(t => t.id === id);

/**
 * inscription conseillée : dans le premier tournoi du week-end qui en propose,
 * le tableau accessible le plus proche de son niveau pour chaque discipline
 * demandée (2 au plus). Sert aux simulations et aux conseils donnés au joueur.
 */
export function inscriptionConseillee(p: Partie, disciplines: Discipline[] = ["simple", "double"]): Partie {
  if (p.inscriptions.some(x => calendrierDe(p, x.tournoiId)?.date === samediDeLaSemaine(p))) return p;
  for (const t of tournoisDuWeekEnd(p)) {
    const choix: number[] = [];
    for (const d of disciplines.slice(0, 2)) {
      const plusHaute = (tab: TableauOffert) => Math.max(...tab.series.map(rangClassement));
      const possibles = t.tableaux.map((tab, i) => ({ tab, i }))
        .filter(x => x.tab.discipline === d && peutSInscrire(p.classements[d], x.tab))
        .sort((a, b) => plusHaute(a.tab) - plusHaute(b.tab));
      if (possibles.length) choix.push(possibles[0].i);
    }
    if (choix.length) return inscrire(p, t.id, choix);
  }
  return p;
}

/** séances d'entraînement d'un jour selon le programme et les créneaux accessibles : midi, perso, puis soir */
export function seancesDuJour(p: Partie, date: string): SeanceProgrammee[] {
  if (enTreve(date)) return [];
  const js = jourSemaine(date);
  const accessibles = creneauxAccessibles(profilAcces(p)).filter(c => c.jour === js && p.programme.creneaux.includes(c.id));
  const midi = accessibles.filter(c => c.debut < "14:00").map(seanceDuCreneau);
  const soir = accessibles.filter(c => c.debut >= "14:00").map(seanceDuCreneau);
  return [...midi, ...(p.programme.perso[js] ?? []), ...soir];
}

const nomTableau = (tab: TableauOffert) => `${NOMS_DISCIPLINES[tab.discipline]} ${tab.series.join("/")}`;

/** joue les tableaux auxquels le joueur est inscrit pour le tournoi qui commence `date` ; renvoie les matchs par jour */
function jouerTournoi(p: Partie, date: string): { partie: Partie; matchsParJour: SeanceProgrammee[][] } {
  const inscription = p.inscriptions.find(x => calendrierDe(p, x.tournoiId)?.date === date);
  if (!inscription) return { partie: p, matchsParJour: [] };
  const tournoi = calendrierDe(p, inscription.tournoiId)!;
  const h = creerHasard(p.hasard);
  const matchsParJour: SeanceProgrammee[][] = [[], []];
  const chargesDeja = [0, 0];
  const resultats: ResultatTableau[] = [];
  const pointsEnAttente = { ...p.pointsEnAttente }, matchsSaison = { ...p.matchsSaison };
  const journal: Evenement[] = [];
  for (const i of inscription.tableaux) {
    const tab = tournoi.tableaux[i];
    const d = tab.discipline;
    // partenaire du club au même niveau (en mixte, de l'autre sexe)
    const partenaire = d === "simple" ? undefined : (() => {
      const cote = Math.max(400, p.cotes[d] + entier(h, -100, 100));
      return { nom: "Partenaire du club", cote, niveau: cote };
    })();
    const joueur: JoueurInscrit = {
      nom: p.joueur.nom, attributs: p.etat.attributs, genre: p.joueur.genre,
      // le 2e tableau se joue avec la fatigue du 1er le même jour
      forme: ajouterCharge(p.etat.forme, chargesDeja[0]),
      cote: p.cotes[d], partenaire,
    };
    const r = simulerTableau(h, {
      nom: nomTableau(tab), discipline: d, genre: p.joueur.genre, series: tab.series,
      inscrits: tab.inscrits, format: tab.format, competition: tournoi.competition, jours: 2,
    }, joueur);
    r.chargesParJour.forEach((c, j) => { chargesDeja[j] += c; });
    const mesMatchs = r.matchs.filter((m): m is MatchJoue & { pointsJoueur: number } => m.pointsJoueur != null);
    for (const m of mesMatchs) matchsParJour[m.jour].push({ id: "match-competition", duree: Math.round(m.duree) });
    pointsEnAttente[d] += r.pointsCote;
    matchsSaison[d] += mesMatchs.length;
    resultats.push({
      date, tournoi: tournoi.nom, tableau: nomTableau(tab), discipline: d, stade: r.stade,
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
    journal.push({ date, type: "tournoi", texte: `${tournoi.nom}, ${nomTableau(tab)} : ${bilan} (${r.victoires} V / ${r.defaites} D, ${r.pointsCote >= 0 ? "+" : ""}${r.pointsCote} pts).` });
  }
  return {
    partie: { ...p, hasard: h.etat(), pointsEnAttente, matchsSaison, resultats: [...p.resultats, ...resultats], journal: [...p.journal, ...journal] },
    matchsParJour,
  };
}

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
  let suite: Partie = { ...p, cotes, classements, pointsEnAttente: zeros(), journal: [...p.journal, ...journal] };
  // créneaux nouvellement accessibles
  const avantAcces = new Set(creneauxAccessibles(profilAcces(p)).map(c => c.id));
  const nouveaux = creneauxAccessibles(profilAcces(suite)).filter(c => !avantAcces.has(c.id) && c.seance === "club-dirige");
  for (const c of nouveaux)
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
  suite = { ...suite, objectifsAtteints: atteints };
  return suite;
}

/** avance jusqu'au lundi suivant : entraînements, tournois du week-end, mise à jour du classement le mercredi soir */
export function avancerSemaine(p: Partie): Partie {
  if (p.terminee) return p;
  let partie = p;
  let matchsDuTournoi: SeanceProgrammee[][] = [];
  do {
    const date = partie.date;
    const js = jourSemaine(date);
    if (js === 6) {
      const r = jouerTournoi(partie, date);
      partie = r.partie;
      matchsDuTournoi = r.matchsParJour;
    }
    const matchs = js === 6 ? matchsDuTournoi[0] ?? [] : js === 0 ? matchsDuTournoi[1] ?? [] : [];
    const seances = [...(matchs.length ? [] : seancesDuJour(partie, date)), ...matchs];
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

export function desinscrire(p: Partie, tournoiId: string): Partie {
  return { ...p, inscriptions: p.inscriptions.filter(x => x.tournoiId !== tournoiId) };
}

export const inscriptionDuWeekEnd = (p: Partie): Inscription | undefined =>
  p.inscriptions.find(x => calendrierDe(p, x.tournoiId)?.date === samediDeLaSemaine(p));
