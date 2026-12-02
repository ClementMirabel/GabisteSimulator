/**
 * Cote officielle FFBaD, d'après le règlement du classement des joueurs
 * (Guide du Badminton 03.06, édition 2025/1) et son annexe 1 « Coefficients
 * utilisés pour le calcul du classement » (03.06.A01, édition 2026/1, en
 * vigueur au 1er septembre 2026).
 *
 * Chaque match fait gagner des points au vainqueur et en fait perdre au
 * perdant, selon l'écart de cote. L'espérance est positive (≈ +3 points par
 * match) : jouer rapporte toujours. La cote officielle court ainsi après le
 * niveau réel du joueur : pour monter au classement, il faut jouer et gagner.
 */
import type { Genre } from "./club.ts";
import type { Discipline } from "./niveau.ts";

/** [écart minimal, mieux classé gagne : vainqueur, perdant ; moins bien classé gagne : vainqueur, perdant] (A01 § 2.1) */
const GRILLE_SIMPLE: readonly (readonly [number, number, number, number, number])[] = [
  [0, 20, -14, 20, -14],
  [50, 18, -13, 22, -15],
  [100, 15, -12, 24, -16],
  [200, 12, -11, 29, -18],
  [300, 10, -9, 35, -20],
  [400, 8, -7, 41, -22],
  [600, 6, -3, 50, -24],
  [800, 4, -1, 60, -26],
  [1000, 3, 0, 70, -28],
];

/** coefficient d'enjeu E, appliqué aux gains comme aux pertes (A01 § 2.4) */
export const COEFFICIENTS_COMPETITION = {
  "championnat-france": 1.5,
  "championnat-regional": 1.4,
  "championnat-departemental": 1.3,
  "circuit-elite": 1.3,
  "circuit-regional": 1.2,
  "circuit-departemental": 1.1,
  /** autres compétitions officielles : tournois, interclubs (pas de coefficient propre, donc E = 1 par défaut) */
  "tournoi": 1,
  "interclubs": 1,
  "promobad": 0.2,
  "non-officielle": 0,
} as const;

export type TypeCompetition = keyof typeof COEFFICIENTS_COMPETITION;

export const COTE_MIN = 400;

/** cote maximale par discipline et par sexe (A01 § 3.3), hors internationaux du top BWF */
export const COTE_MAX: Record<Genre, Record<Discipline, number>> = {
  homme: { simple: 4400, double: 4400, mixte: 4400 },
  femme: { simple: 3400, double: 3400, mixte: 4400 },
};

/** arrondi du règlement (03.06 § 3.16) : à l'unité, les demis vers le haut (10,5 → 11 ; −5,5 → −5) */
export const arrondi = (x: number): number => Math.round(x);

const ligne = (ecart: number) => {
  let l = GRILLE_SIMPLE[0];
  for (const x of GRILLE_SIMPLE) if (ecart >= x[0]) l = x;
  return l;
};

/**
 * points bruts (non arrondis) d'un match de simple pour le joueur de cote
 * `moi` contre `adversaire`. La colonne dépend de qui gagne : si le mieux
 * classé gagne, il prend peu et le battu perd peu (rien au-delà de 1000
 * points d'écart) ; si le moins bien classé gagne, il prend beaucoup et le
 * favori battu perd beaucoup.
 */
function pointsBruts(moi: number, adversaire: number, victoire: boolean): number {
  const [, favGagne, outsiderBattu, outsiderGagne, favoriBattu] = ligne(Math.abs(moi - adversaire));
  const favori = moi >= adversaire;
  if (victoire) return favori ? favGagne : outsiderGagne;
  return favori ? favoriBattu : outsiderBattu;
}

/** points d'un match de simple, coefficient d'enjeu compris */
export function pointsMatchSimple(moi: number, adversaire: number, victoire: boolean, coefficient = 1): number {
  return arrondi(pointsBruts(moi, adversaire, victoire) * coefficient);
}

/** part des points revenant au joueur le moins bien coté de la paire en cas de victoire, selon l'écart J2 − J1 (A01 § 2.2) */
const REPARTITION: readonly (readonly [number, number])[] = [
  [0, 0.5], [400, 0.54], [500, 0.57], [600, 0.61], [700, 0.64], [800, 0.68], [900, 0.71], [1000, 0.75],
];

/** points gagnés ou perdus par une paire (grille du simple doublée, sur la moyenne des cotes de chaque paire) */
export function pointsPaire(paire: readonly [number, number], adverses: readonly [number, number], victoire: boolean, coefficient = 1): number {
  const moyenne = (p: readonly [number, number]) => (p[0] + p[1]) / 2;
  return arrondi(2 * pointsBruts(moyenne(paire), moyenne(adverses), victoire) * coefficient);
}

/**
 * points d'un match de double ou de mixte pour chacun des deux partenaires
 * (`paire` = [cote de A, cote de B]) ; renvoie [points de A, points de B].
 * Le moins bien coté prend la plus grosse part en cas de victoire et la plus
 * petite en cas de défaite.
 */
export function pointsMatchDouble(
  paire: readonly [number, number], adverses: readonly [number, number], victoire: boolean, coefficient = 1,
): [number, number] {
  const total = pointsPaire(paire, adverses, victoire, coefficient);
  let partVictoire = REPARTITION[0][1];
  for (const [e, part] of REPARTITION) if (Math.abs(paire[0] - paire[1]) >= e) partVictoire = part;
  const partDuFaible = victoire ? partVictoire : 1 - partVictoire;
  const faible = arrondi(total * partDuFaible), fort = arrondi(total * (1 - partDuFaible));
  return paire[0] <= paire[1] ? [faible, fort] : [fort, faible];
}

export type Cotes = Record<Discipline, number>;

/** conversion de la cote de mixte d'une femme vers l'échelle du simple et du double (et retour), A01 § 3.1 */
const versEchelleFemmes = (mixte: number) => 400 + (mixte - 400) * (3400 - 400) / (4400 - 400);
const versEchelleMixte = (cote: number) => 400 + (cote - 400) * (4400 - 400) / (3400 - 400);

/** cotes minimales par discipline imposées par la meilleure cote du joueur (A01 § 3.1) */
export function cotesMinimalesInterDisciplines(cotes: Cotes, genre: Genre): Cotes {
  const mixtePourCalcul = genre === "femme" ? versEchelleFemmes(cotes.mixte) : cotes.mixte;
  const minimum = Math.min(2400, Math.max(cotes.simple, cotes.double, mixtePourCalcul)) - 500;
  return { simple: minimum, double: minimum, mixte: genre === "femme" ? versEchelleMixte(minimum) : minimum };
}

/**
 * ajustements de la mise à jour hebdomadaire : plancher de 400, plafond par
 * discipline et sexe, cote minimale inter-disciplines
 */
export function ajusterCotes(cotes: Cotes, genre: Genre): Cotes {
  const bornees = Object.fromEntries((Object.keys(cotes) as Discipline[]).map(d =>
    [d, Math.max(COTE_MIN, Math.min(COTE_MAX[genre][d], cotes[d]))])) as Cotes;
  const min = cotesMinimalesInterDisciplines(bornees, genre);
  return Object.fromEntries((Object.keys(bornees) as Discipline[]).map(d =>
    [d, Math.max(bornees[d], arrondi(min[d]))])) as Cotes;
}

/** [cote minimale de la tranche, points retirés selon 0, 1, 2, 3, 4 matchs joués] (A01 § 3.4) */
const INSUFFISANCE: readonly (readonly [number, readonly number[]])[] = [
  [2401, [100, 80, 60, 40, 20]],
  [2201, [90, 72, 54, 36, 18]],
  [2001, [80, 64, 48, 32, 16]],
  [1801, [70, 56, 42, 28, 14]],
  [1601, [60, 48, 36, 24, 12]],
  [1401, [50, 40, 30, 20, 10]],
  [1201, [40, 32, 24, 16, 8]],
  [1001, [30, 24, 18, 12, 6]],
  [801, [20, 16, 12, 8, 4]],
  [601, [10, 8, 6, 4, 2]],
  [0, [5, 4, 3, 2, 1]],
];

/** points retirés en début de saison à un joueur qui a joué moins de 5 matchs dans la discipline la saison précédente */
export function penaliteInsuffisance(cote: number, matchsJoues: number): number {
  if (matchsJoues >= 5) return 0;
  const tranche = INSUFFISANCE.find(([min]) => cote >= min)!;
  return tranche[1][matchsJoues];
}
