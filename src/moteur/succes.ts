/**
 * Ce que les matchs apportent en dehors de l'entraînement :
 * - un exploit (victoire avec peu de chances) renforce le sang-froid et la
 *   lecture du jeu, d'autant plus que les chances étaient faibles ; un set
 *   décisif gagné en match serré renforce le sang-froid et l'endurance ;
 * - des succès à débloquer (premier R6 battu, exploit à moins de 25 %…).
 */
import type { Attribut, Attributs } from "./attributs.ts";
import { rangClassement, type Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import { classementDeCote, type Discipline } from "./niveau.ts";
import { rendement } from "./progression.ts";
import type { MatchJoue } from "./tournoi.ts";

/** un match du joueur, vu de son côté */
export interface MatchDuJoueur {
  victoire: boolean;
  /** chances de victoire estimées avant le match */
  chances: number;
  /** sets du point de vue du joueur : [ses points, ceux de l'adversaire] */
  sets: [number, number][];
  /** classement le plus fort parmi les adversaires (le joueur adverse, ou le meilleur de la paire) */
  classementAdverse: Classement;
}

export function versMatchDuJoueur(m: MatchJoue, genre: Genre, d: Discipline): MatchDuJoueur {
  const jeSuisA = m.a.joueur, adv = jeSuisA ? m.b : m.a;
  const genreAdv = d === "mixte" ? "homme" : genre;
  const classementAdverse = adv.cotes
    .map(c => classementDeCote(c, genreAdv, d))
    .reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a));
  return {
    victoire: (m.vainqueur === "a") === jeSuisA,
    chances: jeSuisA ? m.probaA : 1 - m.probaA,
    sets: m.sets.map(s => (jeSuisA ? [s.a, s.b] : [s.b, s.a])),
    classementAdverse,
  };
}

// ---------------------------------------------------------------- effet des résultats sur les attributs

export interface EffetMatch {
  gains: Partial<Attributs>;
  /** explication lisible, par exemple « Exploit (22 % de chances) » */
  raison: string;
}

/** ce qu'un match apporte au joueur selon son résultat */
export function effetDuMatch(m: MatchDuJoueur, attributs: Attributs): EffetMatch | null {
  const gains: Partial<Attributs> = {};
  const ajouter = (a: Attribut, v: number) => { gains[a] = (gains[a] ?? 0) + v * rendement(attributs[a]); };
  const raisons: string[] = [];
  if (m.victoire && m.chances < 0.45) {
    // exploit : jusqu'à environ +0,8 en sang-froid pour une victoire à 10 % de chances (avant rendement)
    const ampleur = (0.45 - m.chances) / 0.35;
    ajouter("sangFroid", 0.9 * ampleur);
    ajouter("lectureJeu", 0.5 * ampleur);
    raisons.push(`exploit (${Math.round(m.chances * 100)} % de chances)`);
  }
  const decisif = m.sets.length === 3 && m.victoire;
  if (decisif) {
    ajouter("sangFroid", 0.15);
    ajouter("endurance", 0.1);
    raisons.push("victoire en trois sets");
  }
  if (m.victoire && m.sets.some(([a, b]) => a === 21 && b === 20)) {
    ajouter("sangFroid", 0.1);
    raisons.push("point décisif gagné");
  }
  if (!raisons.length) return null;
  return { gains, raison: raisons.join(", ") };
}

// ---------------------------------------------------------------- succès

export interface Succes {
  id: string;
  nom: string;
  description: string;
  /** points d'attributs gagnés en le débloquant (un niveau en donne autant que POINTS_SUCCES) */
  points: number;
}

/** points d'un succès ordinaire, et d'un succès difficile */
export const POINTS_SUCCES = 5;
export const POINTS_SUCCES_DIFFICILE = 10;
const DIFFICILES = new Set(["battre-N2", "battre-N1", "exploit-10", "titre", "champion-departemental", "champion-regional", "trente-tableaux", "classe-N3", "sans-set-perdu"]);

/** ce que l'on sait au moment de vérifier les succès */
export interface ContexteSucces {
  /** matchs du joueur dans l'ordre de la carrière */
  tousLesMatchs: MatchDuJoueur[];
  /** matchs de la journée qui vient de se terminer */
  matchsDuJour: MatchDuJoueur[];
  stade?: string;
  teteDeSerie?: number;
  tableauxJoues: number;
  meilleurClassement: Classement;
  /** titre gagné ce jour-là : vainqueur de la première série d'un championnat */
  titre?: "departemental" | "regional";
}

const SERIES_A_BATTRE: Classement[] = ["R6", "R5", "R4", "N3", "N2", "N1"];

const SUCCES_SANS_POINTS: readonly (Omit<Succes, "points"> & { test: (c: ContexteSucces) => boolean })[] = [
  { id: "premiere-victoire", nom: "Première victoire", description: "Gagner un match en tournoi", test: c => c.matchsDuJour.some(m => m.victoire) },
  ...SERIES_A_BATTRE.map(serie => ({
    id: `battre-${serie}`, nom: `Battre mon premier ${serie}`, description: `Gagner un match contre un joueur classé ${serie} ou mieux`,
    test: (c: ContexteSucces) => c.matchsDuJour.some(m => m.victoire && rangClassement(m.classementAdverse) >= rangClassement(serie)),
  })),
  { id: "exploit-25", nom: "Exploit", description: "Gagner un match avec moins de 25 % de chances", test: c => c.matchsDuJour.some(m => m.victoire && m.chances < 0.25) },
  { id: "exploit-10", nom: "Exploit retentissant", description: "Gagner un match avec moins de 10 % de chances", test: c => c.matchsDuJour.some(m => m.victoire && m.chances < 0.1) },
  { id: "remontada", nom: "Remontada", description: "Gagner un match après avoir perdu le premier set", test: c => c.matchsDuJour.some(m => m.victoire && m.sets[0][0] < m.sets[0][1]) },
  { id: "point-decisif", nom: "Nerfs d'acier", description: "Gagner un set au point décisif, à 20-20", test: c => c.matchsDuJour.some(m => m.sets.some(([a, b]) => a === 21 && b === 20)) },
  { id: "sortie-poule", nom: "Sortie de poule", description: "Se qualifier pour le tableau final", test: c => !!c.stade && c.stade !== "poule" },
  { id: "finale", nom: "Première finale", description: "Atteindre une finale", test: c => c.stade === "finale" || c.stade === "vainqueur" },
  { id: "titre", nom: "Premier titre", description: "Remporter un tableau", test: c => c.stade === "vainqueur" },
  { id: "champion-departemental", nom: "Champion départemental", description: "Remporter la première série d'un championnat départemental", test: c => c.titre === "departemental" },
  { id: "champion-regional", nom: "Champion régional", description: "Remporter la première série d'un championnat régional", test: c => c.titre === "regional" },
  {
    id: "sans-set-perdu", nom: "Intouchable", description: "Remporter un tableau d'au moins 5 matchs sans perdre un set",
    test: c => c.stade === "vainqueur" && c.matchsDuJour.length >= 5 && c.matchsDuJour.every(m => m.victoire && m.sets.every(([a, b]) => a > b)),
  },
  { id: "serie-5", nom: "Sur une bonne lancée", description: "Gagner 5 matchs de suite", test: c => c.tousLesMatchs.length >= 5 && c.tousLesMatchs.slice(-5).every(m => m.victoire) },
  { id: "tete-de-serie", nom: "Favori", description: "Être tête de série n°1 d'un tableau", test: c => c.teteDeSerie === 1 },
  { id: "dix-tableaux", nom: "Habitué des tournois", description: "Jouer 10 tableaux", test: c => c.tableauxJoues >= 10 },
  { id: "trente-tableaux", nom: "Pilier des tournois", description: "Jouer 30 tableaux", test: c => c.tableauxJoues >= 30 },
  ...(["R6", "R5", "R4", "N3"] as Classement[]).map(serie => ({
    id: `classe-${serie}`, nom: `Classé ${serie}`, description: `Atteindre le classement ${serie} dans au moins une discipline`,
    test: (c: ContexteSucces) => rangClassement(c.meilleurClassement) >= rangClassement(serie),
  })),
];

export const SUCCES: readonly (Succes & { test: (c: ContexteSucces) => boolean })[] =
  SUCCES_SANS_POINTS.map(s => ({ ...s, points: DIFFICILES.has(s.id) ? POINTS_SUCCES_DIFFICILE : POINTS_SUCCES }));

/** le nom d'un succès accordé au féminin pour une joueuse (« Classée R6 », « Championne départementale ») */
export const nomDuSucces = (nom: string, genre: "homme" | "femme") => genre !== "femme" ? nom
  : nom.replace(/^Classé /, "Classée ").replace(/^Champion (départemental|régional)$/, (_, e: string) => `Championne ${e}e`).replace(/^Favori$/, "Favorite").replace(/^Habitué /, "Habituée ");

/** succès nouvellement débloqués */
export function succesDebloques(dejaObtenus: readonly string[], c: ContexteSucces): Succes[] {
  return SUCCES.filter(s => !dejaObtenus.includes(s.id) && s.test(c)).map(({ id, nom, description, points }) => ({ id, nom, description, points }));
}

