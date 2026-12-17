/**
 * Ce que les matchs apportent en dehors de l'entraînement :
 * - un exploit (victoire avec peu de chances) renforce le sang-froid et la
 *   lecture du jeu, d'autant plus que les chances étaient faibles ; un set
 *   décisif gagné en match serré renforce le sang-froid et l'endurance ;
 * - des succès à débloquer (premier R6 battu, exploit à moins de 25 %…),
 *   dont ceux de la vie du club (verres, soirées, amitiés).
 */
import type { Attribut, Attributs } from "./attributs.ts";
import { rangClassement, type Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import { classementDeCote, type Discipline } from "./niveau.ts";
import type { ThemeParcours } from "./parcours.ts";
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
  /** un succès de la vie du club, en dehors des matchs */
  social?: boolean;
  /** le thème du parcours où il est rangé ; un succès insolite va sur l'étagère des trophées */
  theme: ThemeParcours | "trophee";
  /** un trophée secret : seul cet indice s'affiche tant qu'il n'est pas gagné */
  indice?: string;
}

/** points d'un succès ordinaire, et d'un succès difficile */
export const POINTS_SUCCES = 5;
export const POINTS_SUCCES_DIFFICILE = 10;
const DIFFICILES = new Set(["battre-N2", "battre-N1", "exploit-10", "titre", "champion-departemental", "champion-regional", "trente-tableaux", "classe-N3", "sans-set-perdu", "miracule", "quinze-zero", "marathon", "phenix", "fetard", "habitue-buvette", "carnet-adresses", "paire-en-or", "inseparables"]);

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
  /** volants de match sauvés dans un match gagné, joué point par point */
  volantsSauves?: number;
  /** les sets du match qui vient de se terminer, joué point par point */
  setsDuMatch?: [number, number][];
  /** il a bu un verre avec le club la veille */
  lendemainDeVerre?: boolean;
  /** la vie du joueur au club */
  vie?: VieAuClub;
}

/** ce que les succès de la vie du club regardent */
export interface VieAuClub {
  /** verres partagés dans la saison, et plus grande tablée à un verre qu'il a proposé */
  verres: number;
  tablee: number;
  /** sorties des groupes du club dans la saison (running, vélo) */
  sorties: number;
  /** soirées et événements du club vécus dans la saison */
  evenements: number;
  /** membres qui acceptent de jouer avec lui, et sa plus forte affinité */
  partenaires: number;
  meilleureAffinite: number;
  /** matchs de tournoi gagnés avec un même partenaire */
  victoiresEnPaire: number;
  /** il fait partie d'un groupe d'amis */
  groupeAmis: boolean;
  capitaine: boolean;
}

/** les sets de chaque match à regarder : ceux de la journée de tournoi, et le match qui vient de finir */
const setsDesMatchs = (c: ContexteSucces) => [...c.matchsDuJour.map(m => m.sets), ...(c.setsDuMatch ? [c.setsDuMatch] : [])];
const matchGagne = (sets: [number, number][]) => sets.filter(([a, b]) => a > b).length === 2;
/** points joués dans un match pour le trophée « Marathon » */
export const POINTS_MARATHON = 95;

/** volants de match à sauver pour le succès « Miraculé » */
export const VOLANTS_A_SAUVER = 3;

const SERIES_A_BATTRE: Classement[] = ["R6", "R5", "R4", "N3", "N2", "N1"];

const SUCCES_SANS_POINTS: readonly (Omit<Succes, "points" | "theme"> & { test: (c: ContexteSucces) => boolean })[] = [
  { id: "premiere-victoire", nom: "Première victoire", description: "Gagner un match en tournoi", test: c => c.matchsDuJour.some(m => m.victoire) },
  ...SERIES_A_BATTRE.map(serie => ({
    id: `battre-${serie}`, nom: `Battre mon premier ${serie}`, description: `Gagner un match contre un joueur classé ${serie} ou mieux`,
    test: (c: ContexteSucces) => c.matchsDuJour.some(m => m.victoire && rangClassement(m.classementAdverse) >= rangClassement(serie)),
  })),
  { id: "exploit-25", nom: "Exploit", description: "Gagner un match avec moins de 25 % de chances", test: c => c.matchsDuJour.some(m => m.victoire && m.chances < 0.25) },
  { id: "exploit-10", nom: "Exploit retentissant", description: "Gagner un match avec moins de 10 % de chances", test: c => c.matchsDuJour.some(m => m.victoire && m.chances < 0.1) },
  { id: "remontada", nom: "Remontada", description: "Gagner un match après avoir perdu le premier set", test: c => c.matchsDuJour.some(m => m.victoire && m.sets[0][0] < m.sets[0][1]) },
  { id: "miracule", nom: "Miraculé", description: `Sauver au moins ${VOLANTS_A_SAUVER} volants de match et s'imposer, en tournoi ou en interclubs`, test: c => (c.volantsSauves ?? 0) >= VOLANTS_A_SAUVER },
  {
    id: "rouleau", nom: "Rouleau compresseur", description: "Gagner un set en laissant 3 points au plus, en tournoi ou en interclubs",
    test: c => [...c.matchsDuJour.map(m => m.sets), c.setsDuMatch ?? []].some(sets => sets.some(([a, b]) => a === 15 && b <= 3)),
  },
  {
    id: "quinze-zero", nom: "Sans partage", description: "Gagner un set 15-0, en tournoi ou en interclubs",
    test: c => [...c.matchsDuJour.map(m => m.sets), c.setsDuMatch ?? []].some(sets => sets.some(([a, b]) => a === 15 && b === 0)),
  },
  { id: "point-decisif", nom: "Nerfs d'acier", description: "Gagner un set au point décisif, à 20-20", test: c => c.matchsDuJour.some(m => m.sets.some(([a, b]) => a === 21 && b === 20)) },
  {
    id: "marathon", nom: "Marathon", description: `Gagner un match d'au moins ${POINTS_MARATHON} points`, indice: "Prévois une deuxième bouteille d'eau…",
    test: c => setsDesMatchs(c).some(s => matchGagne(s) && s.reduce((t, [a, b]) => t + a + b, 0) >= POINTS_MARATHON),
  },
  {
    id: "phenix", nom: "Phénix", description: "Perdre un set en marquant 5 points au plus, et gagner le match", indice: "Tout semblait perdu…",
    test: c => setsDesMatchs(c).some(s => matchGagne(s) && s.some(([a, b]) => a <= 5 && b > a)),
  },
  { id: "fetard", nom: "Frais comme un gardon", description: "Remporter un tableau au lendemain d'un verre", indice: "Qui a dit qu'il fallait se coucher tôt la veille ?", test: c => c.stade === "vainqueur" && !!c.lendemainDeVerre },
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
  ...([
    ["courant-passe", "Le courant passe", "Trois membres du club acceptent de jouer en tournoi avec toi", v => v.partenaires >= 3],
    ["troisieme-mi-temps", "Troisième mi-temps", "Partager un verre avec des membres du club", v => v.verres >= 1],
    ["tournee-generale", "Tournée générale", "Proposer un verre et réunir au moins 5 personnes", v => v.tablee >= 5],
    ["habitue-buvette", "Pilier de la buvette", "Partager 10 verres dans la même saison", v => v.verres >= 10],
    ["de-toutes-les-fetes", "De toutes les fêtes", "Participer à 4 soirées ou événements du club dans la même saison", v => v.evenements >= 4],
    ["bol-d-air", "Bol d'air", "Faire 10 sorties running ou vélo avec le club dans la même saison", v => v.sorties >= 10],
    ["de-la-bande", "De la bande", "Entrer dans un groupe d'amis du club", v => v.groupeAmis],
    ["carnet-adresses", "Carnet d'adresses", "Avoir 15 membres du club prêts à jouer en tournoi avec toi", v => v.partenaires >= 15],
    ["paire-en-or", "Paire en or", "Gagner 15 matchs de tournoi avec le même partenaire du club", v => v.victoiresEnPaire >= 15],
    ["inseparables", "Inséparables", "Atteindre 80 d'affinité avec un membre du club", v => v.meilleureAffinite >= 80],
    ["brassard", "Le brassard", "Devenir capitaine d'une équipe d'interclubs", v => v.capitaine],
  ] as [string, string, string, (v: VieAuClub) => boolean][]).map(([id, nom, description, ok]) => ({ id, nom, description, social: true, test: (c: ContexteSucces) => !!c.vie && ok(c.vie) })),
];

const TROPHEES = new Set(["miracule", "quinze-zero", "rouleau", "sans-set-perdu", "point-decisif", "tournee-generale", "marathon", "phenix", "fetard"]);
function themeDuSucces(id: string, social?: boolean): Succes["theme"] {
  if (TROPHEES.has(id)) return "trophee";
  if (id.startsWith("battre-") || id.startsWith("exploit-")) return "chasseur";
  if (id.startsWith("classe-")) return "bosseur";
  if (id === "remontada" || id === "serie-5") return "mental";
  if (id === "brassard") return "equipe";
  return social ? "club" : "competiteur";
}

export const SUCCES: readonly (Succes & { test: (c: ContexteSucces) => boolean })[] =
  SUCCES_SANS_POINTS.map(s => ({ ...s, theme: themeDuSucces(s.id, s.social), points: DIFFICILES.has(s.id) ? POINTS_SUCCES_DIFFICILE : POINTS_SUCCES }));

/** le nom d'un succès accordé au féminin pour une joueuse (« Classée R6 », « Championne départementale ») */
export const nomDuSucces = (nom: string, genre: "homme" | "femme") => genre !== "femme" ? nom
  : nom.replace(/^Classé /, "Classée ").replace(/^Champion (départemental|régional)$/, (_, e: string) => `Championne ${e}e`).replace(/^Favori$/, "Favorite").replace(/^Miraculé$/, "Miraculée").replace(/^Habitué /, "Habituée ");

/** succès nouvellement débloqués */
export function succesDebloques(dejaObtenus: readonly string[], c: ContexteSucces): Succes[] {
  return SUCCES.filter(s => !dejaObtenus.includes(s.id) && s.test(c)).map(({ id, nom, description, points, theme }) => ({ id, nom, description, points, theme }));
}

