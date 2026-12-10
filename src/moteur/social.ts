/**
 * La vie du club en dehors des terrains : les groupes (running, vélo), les
 * sorties qu'ils proposent et les verres après la séance. Chaque moment
 * partagé rapproche le joueur des membres présents (affinité). Au début,
 * personne ne le connaît : un verre proposé peut rester sans réponse.
 */
import { aleaDeCle } from "./club.ts";
import type { MembreClub } from "./effectif.ts";
import type { Relations } from "./relations.ts";

export interface GroupeClub {
  fil: string;
  titre: string;
  /** séance du catalogue faite pendant la sortie */
  seance: { id: string; duree: number };
  /** jour de la sortie (0 = dimanche) et rendez-vous */
  jour: number;
  rendezVous: string;
  /** date à laquelle le groupe se lance (annonce sur le groupe du club) */
  lancement: string;
  /** mois (1-12) où il sort, et chance qu'une sortie soit proposée une semaine donnée */
  mois: number[];
  chance: number;
  /** part des membres adultes qui en font partie */
  part: number;
}

export const GROUPES: readonly GroupeClub[] = [
  {
    fil: "groupe-running", titre: "Running du GAB 🏃", seance: { id: "footing", duree: 50 }, jour: 0, rendezVous: "dimanche 10h, parc Paul-Mistral",
    lancement: "2026-09-14", mois: [9, 10, 11, 1, 2, 3, 4, 5, 6], chance: 0.6, part: 0.07,
  },
  {
    fil: "groupe-velo", titre: "Vélo du dimanche 🚴", seance: { id: "velo-long", duree: 120 }, jour: 0, rendezVous: "dimanche 9h, place de la Bastille",
    lancement: "2027-03-08", mois: [3, 4, 5, 6], chance: 0.5, part: 0.05,
  },
];

export interface Sortie {
  date: string;
  type: "verre" | "groupe";
  /** groupe de la sortie, ou fil où le verre a été proposé */
  fil: string;
  /** membres présents (pour un verre proposé par le joueur : tirés le soir même) */
  participants: string[];
  /** verre proposé par le joueur : les présents ne sont connus que le soir */
  proposeParJoueur?: boolean;
  /** une soirée de son groupe d'amis : ce qu'on y fait (resto, jeux, ciné…) */
  activite?: string;
}

export interface VieSociale {
  /** groupes rejoints */
  groupes: string[];
  /** sorties prévues ou passées */
  sorties: Sortie[];
}

export const VIE_INITIALE: VieSociale = { groupes: [], sorties: [] };

/** gain d'affinité d'un moment partagé hors des terrains */
export const GAIN_SORTIE = 4;
export const GAIN_VERRE = 5;

export const membresDuGroupe = (g: GroupeClub, effectif: readonly MembreClub[], graine: number) =>
  effectif.filter(m => !m.jeune && aleaDeCle(`${graine}|${g.fil}|${m.id}`) < g.part);

/** une sortie de groupe cette semaine ? (même partie, mêmes sorties) */
export const sortieProposee = (g: GroupeClub, dateSortie: string, graine: number) =>
  g.mois.includes(Number(dateSortie.slice(5, 7))) && aleaDeCle(`${graine}|${g.fil}|${dateSortie}|sortie`) < g.chance;

/** chance qu'un ami d'un participant vienne avec lui (effet de bande) */
export const CHANCE_BANDE = 0.5;

/** les amis présents d'un participant le suivent volontiers : on vient en bande */
function enBande(venus: string[], candidats: readonly MembreClub[], amis: ((id: string) => string[]) | undefined, cle: string, max: number): string[] {
  if (!amis) return venus.slice(0, max);
  const res = [...venus];
  for (const id of venus) {
    for (const a of amis(id)) {
      if (res.includes(a) || !candidats.some(m => m.id === a && !m.jeune)) continue;
      if (aleaDeCle(`${cle}|${a}|bande`) < CHANCE_BANDE) res.push(a);
    }
  }
  return res.slice(0, max);
}

/** qui vient à une sortie de groupe : chacun selon son envie, et un peu plus s'il apprécie le joueur ; les amis viennent ensemble */
export function participantsSortie(membres: readonly MembreClub[], relations: Relations, cle: string, amis?: (id: string) => string[]): string[] {
  return enBande(membres.filter(m => aleaDeCle(`${cle}|${m.id}`) < 0.3 + (relations[m.id]?.affinite ?? 0) / 250).map(m => m.id), membres, amis, cle, 8);
}

/**
 * qui vient boire le verre proposé par le joueur : parmi les présents à la
 * séance qui le connaissent, presque personne au début, ceux qui
 * l'apprécient ensuite
 */
export function venusAuVerre(presents: readonly MembreClub[], relations: Relations, cle: string, amis?: (id: string) => string[]): string[] {
  const venus = presents
    // seuls ceux qui connaissent déjà le joueur (ils ont joué avec lui) répondent ; leurs amis présents suivent
    .filter(m => !m.jeune && relations[m.id] && aleaDeCle(`${cle}|${m.id}|verre`) < 0.02 + 0.85 * Math.pow(relations[m.id].affinite / 100, 1.3))
    .map(m => m.id);
  return enBande(venus, presents, amis, `${cle}|verre`, 6);
}

/**
 * un membre propose un verre pour le lendemain soir, s'il apprécie assez le
 * joueur ; renvoie le membre qui propose et ceux qui viendraient
 */
export function invitationVerre(presents: readonly MembreClub[], relations: Relations, cle: string, cercle?: (id: string) => string[]): { hote: MembreClub; participants: string[] } | null {
  const amis = presents.filter(m => !m.jeune && (relations[m.id]?.affinite ?? 0) >= 25);
  // un verre de temps en temps, pas à chaque séance : de 5 à 15 % des soirs où des amis sont là
  if (!amis.length || aleaDeCle(`${cle}|invitation`) >= Math.min(0.15, 0.03 + amis.length * 0.03)) return null;
  const hote = amis[Math.floor(aleaDeCle(`${cle}|hote`) * amis.length)];
  const autres = presents.filter(m => m.id !== hote.id && !m.jeune && relations[m.id] && aleaDeCle(`${cle}|${m.id}|vient`) < 0.15 + relations[m.id].affinite / 200);
  // l'hôte vient avec sa bande
  return { hote, participants: enBande([hote.id, ...autres.map(m => m.id).slice(0, 4)], presents, cercle, `${cle}|invitation`, 6) };
}
