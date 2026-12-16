/**
 * Du jeu au classement : attributs → note cachée par discipline → cote
 * FFBaD → probabilité de gagner un match.
 *
 * - Note de discipline : moyenne pondérée des attributs, cachée au joueur
 *   (à lui de deviner quoi développer pour performer dans un tableau).
 * - Note → cote : chaque classement a une note seuil (NOTES_SEUILS) ; la
 *   cote est interpolée entre les seuils officiels myffbad du classement,
 *   par sexe et par tableau. La cote « de niveau » est la vraie valeur de
 *   jeu, distincte de la cote officielle qui viendra des résultats.
 * - Probabilité de victoire : modèle logistique calibré sur les matchs du
 *   club (ScriptsGAB, export_web.modele_victoire), rendu symétrique.
 */
import type { Attribut, Attributs } from "./attributs.ts";
import { CLASSEMENTS, type Classement } from "./classements.ts";
import type { Genre } from "./club.ts";

export type Discipline = "simple" | "double" | "mixte";
export const DISCIPLINES: readonly Discipline[] = ["simple", "double", "mixte"];

/** poids des attributs par discipline (somme = 1) ; la récupération joue entre les matchs, pas dans la note */
export const POIDS_DISCIPLINES: Record<Discipline, Partial<Record<Attribut, number>>> = {
  simple: {
    deplacement: 0.14, endurance: 0.12, explosivite: 0.10, finesse: 0.10, revers: 0.10, coupDroit: 0.10,
    lectureJeu: 0.10, filet: 0.06, attaque: 0.06, defense: 0.05, sangFroid: 0.04, serviceRetour: 0.02, reflexes: 0.01,
  },
  double: {
    attaque: 0.14, defense: 0.13, reflexes: 0.13, serviceRetour: 0.11, filet: 0.08, deplacement: 0.08,
    explosivite: 0.08, lectureJeu: 0.08, coupDroit: 0.05, revers: 0.04, finesse: 0.03, endurance: 0.03, sangFroid: 0.02,
  },
  mixte: {
    filet: 0.13, serviceRetour: 0.13, lectureJeu: 0.11, reflexes: 0.10, attaque: 0.09, deplacement: 0.09,
    defense: 0.08, finesse: 0.07, explosivite: 0.06, coupDroit: 0.05, revers: 0.04, endurance: 0.03, sangFroid: 0.02,
  },
};

export function noteDiscipline(attributs: Attributs, d: Discipline): number {
  return Object.entries(POIDS_DISCIPLINES[d]).reduce((s, [a, w]) => s + attributs[a as Attribut] * w!, 0);
}

/** note à partir de laquelle on vaut chaque classement (NC en dessous de P12) */
export const NOTES_SEUILS: Record<Exclude<Classement, "NC">, number> = {
  P12: 35, P11: 38, P10: 41, D9: 45, D8: 48.5, D7: 51.5,
  R6: 55, R5: 58.5, R4: 62, N3: 66, N2: 71, N1: 76,
};

type Seuils = Record<Exclude<Classement, "NC">, number>;

/** seuils officiels de cote par classement (myffbad, « Seuils de classement », semaine du 30 novembre 2026) */
export const SEUILS_COTE: Record<"H" | "F", Record<Discipline, Seuils>> = {
  H: {
    simple: { N1: 3251, N2: 2706, N3: 2282, R4: 2006, R5: 1776, R6: 1555, D7: 1352, D8: 1156, D9: 900, P10: 699, P11: 447, P12: 400 },
    double: { N1: 3267, N2: 2741, N3: 2332, R4: 2063, R5: 1828, R6: 1600, D7: 1401, D8: 1195, D9: 927, P10: 695, P11: 437, P12: 400 },
    mixte: { N1: 3267, N2: 2745, N3: 2330, R4: 2042, R5: 1828, R6: 1588, D7: 1382, D8: 1176, D9: 899, P10: 702, P11: 424, P12: 400 },
  },
  F: {
    simple: { N1: 2573, N2: 2051, N3: 1756, R4: 1551, R5: 1349, R6: 1153, D7: 1010, D8: 862, D9: 674, P10: 549, P11: 425, P12: 400 },
    double: { N1: 2719, N2: 2158, N3: 1843, R4: 1617, R5: 1421, R6: 1231, D7: 1066, D8: 911, D9: 695, P10: 546, P11: 422, P12: 400 },
    mixte: { N1: 3267, N2: 2745, N3: 2330, R4: 2042, R5: 1828, R6: 1588, D7: 1382, D8: 1176, D9: 899, P10: 702, P11: 424, P12: 400 },
  },
};

const CLASSES = CLASSEMENTS.filter((c): c is Exclude<Classement, "NC"> => c !== "NC");
const sexe = (g: Genre) => (g === "homme" ? "H" : "F");

/** cote de niveau d'une note : interpolation entre seuils, prolongée au-delà de N1 avec la pente N2 → N1 */
export function coteDeNote(note: number, genre: Genre, d: Discipline): number {
  const s = SEUILS_COTE[sexe(genre)][d];
  const pts = CLASSES.map(c => [NOTES_SEUILS[c], s[c]] as const);
  if (note <= pts[0][0]) return Math.max(0, pts[0][1] * note / pts[0][0]);
  for (let i = 1; i < pts.length; i++) {
    const [n0, c0] = pts[i - 1], [n1, c1] = pts[i];
    if (note <= n1) return c0 + (c1 - c0) * (note - n0) / (n1 - n0);
  }
  const [n0, c0] = pts[pts.length - 2], [n1, c1] = pts[pts.length - 1];
  return c1 + (c1 - c0) * (note - n1) / (n1 - n0);
}

/** classement correspondant à une cote (le plus haut dont on atteint le seuil) */
export function classementDeCote(cote: number, genre: Genre, d: Discipline): Classement {
  const s = SEUILS_COTE[sexe(genre)][d];
  let res: Classement = "NC";
  for (const c of CLASSES) if (cote >= s[c]) res = c;
  return res;
}

/**
 * forme d'un compétiteur ordinaire (entraînement régulier et compétitions) :
 * la note de discipline représente le niveau à cette forme, celle sur
 * laquelle les cotes des adversaires sont calibrées
 */
export const FORME_DE_REFERENCE = 65;

/** la forme d'un compétiteur ordinaire à la rentrée, et le nombre de jours qu'il met à retrouver sa forme de croisière */
const FORME_DE_RENTREE = 48, JOURS_DE_REPRISE = 91;

/**
 * la forme d'un compétiteur ordinaire à une date : tout le monde coupe l'été,
 * reprend en septembre et retrouve sa forme début décembre. Les adversaires
 * suivent cette courbe : la forme du joueur se compare à elle, pas à la
 * forme de croisière.
 */
export function formeDeReference(date: string): number {
  const rentree = `${date.slice(0, 4)}-09-01`;
  if (date < rentree) return FORME_DE_REFERENCE;
  const jours = (Date.parse(date) - Date.parse(rentree)) / 86400000;
  return FORME_DE_RENTREE + (FORME_DE_REFERENCE - FORME_DE_RENTREE) * Math.min(1, jours / JOURS_DE_REPRISE);
}

/** points de note gagnés ou perdus le jour du match selon la forme (0-100), face à des adversaires à la forme de référence */
export function modificateurForme(forme: number, reference = FORME_DE_REFERENCE): number {
  return Math.max(-5, Math.min(3, (forme - reference) * 0.1));
}

/**
 * pente du modèle logistique du club, par 100 points d'écart de cote
 * (ScriptsGAB, saison 2026-2027, 329 matchs de simple, 418 de double, 293 de mixte)
 */
export const PENTE_VICTOIRE: Record<Discipline, number> = { simple: 0.454, double: 0.3221, mixte: 0.2712 };

/** probabilité que A batte B ; en double et en mixte, la cote d'une paire est la moyenne des deux */
export function probaVictoire(coteA: number, coteB: number, d: Discipline): number {
  return 1 / (1 + Math.exp(-PENTE_VICTOIRE[d] * (coteA - coteB) / 100));
}

export interface NiveauDiscipline {
  note: number;
  cote: number;
  classement: Classement;
}

/** niveau de jeu réel d'un joueur dans les trois tableaux (forme du jour comprise si fournie) */
export function niveauJoueur(attributs: Attributs, genre: Genre, forme?: number, reference = FORME_DE_REFERENCE): Record<Discipline, NiveauDiscipline> {
  const bonus = forme == null ? 0 : modificateurForme(forme, reference);
  return Object.fromEntries(DISCIPLINES.map(d => {
    const note = noteDiscipline(attributs, d) + bonus;
    const cote = coteDeNote(note, genre, d);
    return [d, { note, cote, classement: classementDeCote(cote, genre, d) }];
  })) as Record<Discipline, NiveauDiscipline>;
}
