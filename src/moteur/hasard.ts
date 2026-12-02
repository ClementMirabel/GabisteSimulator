/**
 * Générateur pseudo-aléatoire à graine (mulberry32) : la même graine et les
 * mêmes choix du joueur donnent toujours la même partie. Indispensable pour
 * rejouer une partie, tester le moteur et équilibrer le jeu.
 */
export interface Hasard {
  /** nombre dans [0, 1[ */
  suivant(): number;
  /** état interne, à enregistrer dans la sauvegarde pour reprendre la suite */
  etat(): number;
}

/** entier uniforme dans [min, max] */
export const entier = (h: Hasard, min: number, max: number): number => min + Math.floor(h.suivant() * (max - min + 1));

/** tirage gaussien (Box-Muller) */
export function gaussienne(h: Hasard, moyenne = 0, ecartType = 1): number {
  const u = Math.max(h.suivant(), 1e-12), v = h.suivant();
  return moyenne + ecartType * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const choisir = <T>(h: Hasard, xs: readonly T[]): T => xs[Math.floor(h.suivant() * xs.length)];

export function creerHasard(graine: number): Hasard {
  let a = graine >>> 0;
  return {
    suivant() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    etat: () => a,
  };
}
