/**
 * Le stress en compétition. Un match qui compte (une demi-finale, une
 * finale, une rencontre d'interclubs en division élevée) met la pression ;
 * l'expérience des compétitions et le sang-froid aident à la gérer. À
 * domicile (tournoi organisé par le GAB, rencontre à la maison), le public
 * pousse, mais la pression monte aussi : le joueur serein en profite, le
 * débutant nerveux peut la subir.
 *
 * L'effet est un bonus ou un malus de niveau, en points de cote, comme le
 * plan de match.
 */
import { niveauDivision } from "./reglement.ts";

export interface Mental {
  /** attribut sang-froid (0-100) */
  sangFroid: number;
  /** matchs de compétition déjà joués (tournois ou interclubs selon le cas) */
  experience: number;
  /** à domicile : tournoi organisé par le club, rencontre à la maison */
  domicile?: boolean;
  /** l'entraîneur est là pour le coacher (gros tournois jeunes avec Jordan) */
  coach?: boolean;
  /** part de la pression en moins (talent « Grands jours ») */
  allegement?: number;
}

/** l'entraîneur au bord du terrain : la pression pèse moins, et ses conseils valent quelques points */
export const EFFET_COACH = { reductionMalus: 0.4, bonus: 25 } as const;

/** pression d'un tour de tournoi, de 0 à 1 */
export function pressionDuTour(tour: string): number {
  if (tour === "finale") return 0.85;
  if (tour === "demi-finale") return 0.65;
  if (tour === "quart de finale") return 0.45;
  if (tour.startsWith("poule")) return 0.25;
  return 0.35;
}

/** pression d'une rencontre d'interclubs selon la division */
export function pressionInterclubs(division: string): number {
  const niveau = niveauDivision(division);
  return niveau === "national" ? 0.75 : niveau === "regional" ? 0.6 : 0.45;
}

/** échelle d'expérience : en tournoi, l'inexpérience s'efface en une centaine de matchs ; en interclubs, en une trentaine */
export const ECHELLE_EXPERIENCE = { tournoi: 40, interclubs: 10 } as const;

/** soutien du public à domicile, en points de cote */
export const SOUTIEN_DOMICILE = { tournoi: 35, interclubs: 15 } as const;

/**
 * effet du stress en points de cote : malus selon la pression, l'inexpérience
 * et le sang-froid ; à domicile, soutien du public et pression en plus
 */
export function effetStress(m: Mental, pression: number, cadre: "tournoi" | "interclubs" = "tournoi"): number {
  const inexperience = Math.exp(-Math.max(0, m.experience) / ECHELLE_EXPERIENCE[cadre]);
  const gestion = Math.max(0, Math.min(100, m.sangFroid)) / 100;
  const p = Math.min(1, pression + (m.domicile ? 0.15 : 0));
  const malus = -(140 * inexperience + 30) * p * (1 - gestion) * (m.coach ? 1 - EFFET_COACH.reductionMalus : 1) * (1 - (m.allegement ?? 0));
  return Math.round(malus + (m.domicile ? SOUTIEN_DOMICILE[cadre] : 0) + (m.coach ? EFFET_COACH.bonus : 0));
}

/** comment le joueur vit la pression, pour l'interface */
export function ressentiPression(effet: number): { niveau: "porte" | "serein" | "tendu" | "nerveux"; texte: string } {
  if (effet >= 15) return { niveau: "porte", texte: "porté par le public" };
  if (effet >= -15) return { niveau: "serein", texte: "serein" };
  if (effet >= -45) return { niveau: "tendu", texte: "un peu tendu" };
  return { niveau: "nerveux", texte: "très nerveux" };
}

/** expérience des compétitions à l'arrivée au club, selon le profil (matchs de tournoi, rencontres d'interclubs) */
export const EXPERIENCE_DE_DEPART: Record<string, { tournoi: number; interclubs: number }> = {
  jeune: { tournoi: 25, interclubs: 0 },
  etudiant: { tournoi: 40, interclubs: 4 },
  adulte: { tournoi: 80, interclubs: 10 },
  aucun: { tournoi: 50, interclubs: 4 },
};
