/** Classements FFBaD, du plus faible au plus fort. */
export const CLASSEMENTS = ["NC", "P12", "P11", "P10", "D9", "D8", "D7", "R6", "R5", "R4", "N3", "N2", "N1"] as const;

export type Classement = (typeof CLASSEMENTS)[number];

export const rangClassement = (c: Classement): number => CLASSEMENTS.indexOf(c);

/** vrai si `c` vaut au moins `seuil` (R4 ≥ R5, N3 ≥ R4…) */
export const auMoins = (c: Classement, seuil: Classement): boolean => rangClassement(c) >= rangClassement(seuil);
