/**
 * Le classement des circuits jeunes face aux autres jeunes de la catégorie,
 * et la finale du circuit départemental (championnats de l'Isère jeunes) en
 * juin pour les six premiers, en poules de 4 (d'après le règlement type des
 * circuits départementaux jeunes : points par place à chaque étape, finale
 * pour les 6 premiers complétée au CPPH).
 */
import { aleaDeCle } from "./club.ts";

/** nombre de jeunes classés au circuit dans la catégorie */
export const CONCURRENTS_CIRCUIT = 28;
/** les premiers du circuit départemental sont qualifiés pour la finale */
export const QUALIFIES_FINALE = 6;

/** points d'une étape selon la place (même barème que celui du joueur) */
const BAREME = [40, 30, 24, 24, 16, 16, 16, 16, 12, 8, 4, 0];

/**
 * points des autres jeunes après un certain nombre d'étapes : chacun a un
 * niveau (fixé par la graine), joue environ deux étapes sur trois et marque
 * selon sa place
 */
export function pointsDesConcurrents(graine: number, circuit: string, saison: number, etapes: number): number[] {
  return Array.from({ length: CONCURRENTS_CIRCUIT }, (_, i) => {
    const niveau = aleaDeCle(`${graine}|${circuit}|${saison}|${i}|niveau`);
    let total = 0;
    for (let e = 0; e < etapes; e++) {
      if (aleaDeCle(`${graine}|${circuit}|${saison}|${i}|${e}|present`) > 0.65) continue;
      // les meilleurs finissent plus souvent devant
      const place = Math.floor((1 - niveau) * 8 + aleaDeCle(`${graine}|${circuit}|${saison}|${i}|${e}|place`) * 5);
      total += BAREME[Math.min(BAREME.length - 1, place)];
    }
    return total;
  });
}

/** rang du joueur au circuit (1 = premier), à égalité derrière ceux qui ont autant de points */
export function rangAuCircuit(points: number, concurrents: readonly number[]): { rang: number; sur: number } {
  return { rang: 1 + concurrents.filter(x => x > points).length, sur: concurrents.length + 1 };
}
