/**
 * Les blessures, pour le joueur comme pour les membres du club. Pas trop
 * punitives : surtout des petites, plus rarement une longue. Le risque
 * existe chaque jour où l'on joue et grimpe quand la fatigue dépasse la
 * condition (surcharge). Le joueur connaît une fourchette de retour, pas
 * la date exacte.
 */
import { plusJours } from "./calendrier.ts";
import type { MembreClub } from "./effectif.ts";
import type { LectureForme } from "./forme.ts";
import type { Hasard } from "./hasard.ts";

export interface TypeBlessure { id: string; nom: string; poids: number; duree: [number, number] }

export const TYPES_BLESSURE: readonly TypeBlessure[] = [
  { id: "ampoules", nom: "Ampoules au pied", poids: 20, duree: [3, 6] },
  { id: "contracture", nom: "Contracture au mollet", poids: 30, duree: [5, 12] },
  { id: "lombalgie", nom: "Lombalgie", poids: 15, duree: [7, 18] },
  { id: "entorse", nom: "Entorse de la cheville", poids: 15, duree: [14, 35] },
  { id: "tendinite", nom: "Tendinite à l'épaule", poids: 12, duree: [18, 40] },
  { id: "dechirure", nom: "Déchirure au mollet", poids: 8, duree: [28, 56] },
];

export interface Blessure {
  type: string;
  nom: string;
  debut: string;
  /** dernier jour d'indisponibilité (inconnu du joueur) */
  fin: string;
  /** fourchette de retour annoncée */
  estimation: [string, string];
}

/** risque de blessure d'une journée : nul sans jeu, faible en temps normal, multiplié en surcharge */
export function risqueDuJour(charge: number, lecture: LectureForme, match = false): number {
  if (charge <= 0) return 0;
  const base = 0.005 * Math.min(2, charge / 500) * (match ? 1.5 : 1);
  const surcharge = Math.max(0, lecture.fatigue - lecture.condition) / 25;
  return base * (1 + 3 * surcharge * surcharge);
}

/** une blessure tirée au hasard (deux nombres de [0, 1[) : type selon sa fréquence, durée dans sa fourchette */
export function tirerBlessure(aleaType: number, aleaDuree: number, debut: string): Blessure {
  const total = TYPES_BLESSURE.reduce((s, t) => s + t.poids, 0);
  let x = aleaType * total;
  const t = TYPES_BLESSURE.find(b => (x -= b.poids) < 0) ?? TYPES_BLESSURE[0];
  const duree = Math.round(t.duree[0] + aleaDuree * (t.duree[1] - t.duree[0]));
  return { type: t.id, nom: t.nom, debut, fin: plusJours(debut, duree), estimation: [plusJours(debut, t.duree[0]), plusJours(debut, t.duree[1])] };
}

export const estBlesseLe = (b: Blessure | null | undefined, date: string) => !!b && date >= b.debut && date <= b.fin;

export interface BlessureMembre extends Blessure { id: string }

/** part des membres qui se blessent dans une saison */
export const PART_MEMBRES_BLESSES = 0.2;

/** les blessures des membres pour une saison, tirées à l'avance (même partie, mêmes blessures) */
export function blessuresDesMembres(h: Hasard, effectif: readonly MembreClub[], debut: string, jours: number): BlessureMembre[] {
  const res: BlessureMembre[] = [];
  for (const m of effectif) {
    if (h.suivant() >= PART_MEMBRES_BLESSES) continue;
    const jour = plusJours(debut, Math.floor(h.suivant() * jours));
    res.push({ id: m.id, ...tirerBlessure(h.suivant(), h.suivant(), jour) });
  }
  return res;
}

export const membresBlessesLe = (blessures: readonly BlessureMembre[] | undefined, date: string) =>
  new Set((blessures ?? []).filter(b => estBlesseLe(b, date)).map(b => b.id));
