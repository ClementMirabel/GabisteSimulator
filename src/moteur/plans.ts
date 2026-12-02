/**
 * Le plan de match : avant un match qui compte (demi-finale, finale, ou
 * adversaire nettement mieux classé), le joueur choisit une tactique
 * d'après un indice sur le style de l'adversaire. Le bon plan dépend du
 * style ; la lecture du jeu du joueur augmente ses chances de le réussir.
 * Au plus une fois par journée, et on peut passer.
 */
import { aleaDeCle } from "./club.ts";

export type StyleAdversaire = "attaquant" | "defenseur" | "technicien";
export type ChoixPlan = "allonger" | "accelerer" | "varier";

export const PLANS: { id: ChoixPlan; libelle: string; detail: string }[] = [
  { id: "allonger", libelle: "Allonger les échanges", detail: "le faire courir aux quatre coins, défendre et attendre la faute" },
  { id: "accelerer", libelle: "Accélérer d'entrée", detail: "prendre le volant tôt, attaquer et le pousser au fond" },
  { id: "varier", libelle: "Varier et jouer au filet", detail: "amortis, feintes, changements de rythme pour le dérégler" },
];

/** le style d'un adversaire, toujours le même pour un même nom */
export function styleAdversaire(noms: readonly string[]): StyleAdversaire {
  const x = aleaDeCle(`style|${noms.join("|")}`);
  return x < 0.36 ? "attaquant" : x < 0.7 ? "defenseur" : "technicien";
}

/** ce que le joueur a remarqué en le voyant jouer */
export const INDICES: Record<StyleAdversaire, string> = {
  attaquant: "Gros smash et beaucoup d'agressivité… mais il souffle vite quand l'échange dure.",
  defenseur: "Il rattrape tout et ne fait presque jamais de faute sur les longs échanges. Par contre, il est lent à remonter au filet.",
  technicien: "Une main en or au filet et des feintes partout, mais il n'aime pas qu'on le presse et qu'on joue vite au fond.",
};

/** pour chaque style, le plan qui marche le mieux, celui qui peut marcher, celui qui l'arrange */
const EFFICACITE: Record<StyleAdversaire, Record<ChoixPlan, number>> = {
  attaquant: { allonger: 0.75, varier: 0.5, accelerer: 0.2 },
  defenseur: { varier: 0.75, accelerer: 0.5, allonger: 0.2 },
  technicien: { accelerer: 0.75, allonger: 0.5, varier: 0.2 },
};

/** bonus de niveau (en points de cote) d'un plan réussi, malus d'un plan qui arrange l'adversaire */
export const BONUS_PLAN = 90;
export const MALUS_PLAN = -40;

export interface EffetPlan { reussi: boolean; bonus: number; adapte: boolean }

/** l'effet d'un plan : la réussite dépend du plan choisi face au style et de la lecture du jeu (0-100) */
export function effetPlan(style: StyleAdversaire, choix: ChoixPlan, lectureJeu: number, alea: number): EffetPlan {
  const chance = Math.max(0.05, Math.min(0.95, EFFICACITE[style][choix] + (lectureJeu - 50) / 100));
  const reussi = alea < chance;
  const adapte = EFFICACITE[style][choix] >= 0.5;
  return { reussi, adapte, bonus: reussi ? BONUS_PLAN : adapte ? 0 : MALUS_PLAN };
}
