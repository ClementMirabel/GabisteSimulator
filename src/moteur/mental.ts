/**
 * Le mental pendant un match, point par point : une série de points perdus, un
 * volant de set manqué ou un set perdu entament la confiance ; une série
 * gagnée, un volant de set sauvé la remontent. Elle s'efface peu à peu, et
 * une pause aide à souffler. Le sang-froid limite les baisses.
 *
 * Sur les points clés (volant de set, ou au-delà de 13 partout), c'est le
 * sang-froid de chacun qui fait la différence.
 *
 * Gains et pertes se répondent : avec un sang-froid moyen, le mental ne change
 * pas les chances de gagner, il rend le match moins régulier.
 */
import { ATTRIBUTS, type Attributs } from "./attributs.ts";
import { PAUSE, FIN_DE_SET, scoreDe, setFini, volantDeSet, type MatchEnCours } from "./match.ts";

/** points de cote en plus ou en moins à confiance extrême (1 ou -1) */
export const POINTS_CONFIANCE = 90;
/** points de cote sur les points clés, pour un écart de sang-froid maximal */
export const POINTS_CLES = 90;

export interface MentalDuMatch {
  /** attribut sang-froid du joueur (0-100) */
  sangFroid: number;
  /** avantage du joueur sur les points clés, de -1 à 1 */
  pointsCles: number;
}

const borne = (x: number) => Math.max(-1, Math.min(1, x));
const moyenne = (a: Attributs) => ATTRIBUTS.reduce((s, x) => s + a[x], 0) / ATTRIBUTS.length;

/** qui garde la tête froide sur les points clés : le sang-froid de chacun, comparé à son propre niveau */
export const avantagePointsCles = (moi: Attributs, lui: Attributs) =>
  borne(((moi.sangFroid - moyenne(moi)) - (lui.sangFroid - moyenne(lui))) / 25);

/** une baisse de confiance pèse plus ou moins selon le sang-froid (50 : telle quelle) */
const poidsDesBaisses = (sangFroid: number) => Math.max(0.1, Math.min(1.5, 1.5 - sangFroid / 100));
/** le sang-froid qui donne des baisses plus petites de cette part (talent « Tête froide ») */
export const sangFroidRenforce = (sangFroid: number, part: number) => 100 * (1.5 - poidsDesBaisses(sangFroid) * (1 - part));

/** ce qu'un point change à la confiance : `points` se termine par ce point */
export function confianceApres(avant: number, points: string, sangFroid: number): number {
  const gagne = points.at(-1) === "1";
  let serie = 0;
  while (serie < points.length && points[points.length - 1 - serie] === points.at(-1)) serie++;
  const [a, b] = scoreDe(points.slice(0, -1)), volant = volantDeSet(a, b);
  let delta = serie >= 3 ? 0.14 : 0;
  // un volant de set sauvé (ou manqué) marque les esprits
  if ((volant === "eux" && gagne) || (volant === "moi" && !gagne)) delta += 0.25;
  let c = avant * 0.93 + (gagne ? delta : -delta * poidsDesBaisses(sangFroid));
  const [x, y] = scoreDe(points);
  if (Math.max(x, y) === PAUSE && Math.max(a, b) < PAUSE) c *= 0.6;
  if (setFini(x, y)) c = c * 0.5 + (x > y ? 0.2 : -0.2 * poidsDesBaisses(sangFroid));
  return borne(c);
}

/** la confiance du joueur à ce moment du match, de -1 à 1 */
export function confianceDuMatch(m: Pick<MatchEnCours, "deroules">, sangFroid: number): number {
  let c = 0;
  for (const set of m.deroules ?? []) for (let i = 1; i <= set.length; i++) c = confianceApres(c, set.slice(0, i), sangFroid);
  return c;
}

/** un point qui compte double dans les têtes */
export const pointCle = (a: number, b: number) => volantDeSet(a, b) !== "" || Math.min(a, b) >= FIN_DE_SET;

/** effet du mental sur le prochain point, en points de cote */
export const effetMental = (confiance: number, a: number, b: number, m: MentalDuMatch) =>
  confiance * POINTS_CONFIANCE + (pointCle(a, b) ? m.pointsCles * POINTS_CLES : 0);

/** comment le joueur se sent, pour l'interface */
export function ressentiConfiance(c: number): { ton: "haut" | "neutre" | "bas"; texte: string } {
  return c >= 0.35 ? { ton: "haut", texte: "Tu es en pleine confiance" } : c >= 0.12 ? { ton: "haut", texte: "Tu te sens bien" }
    : c > -0.12 ? { ton: "neutre", texte: "Tu restes concentré sur ton jeu" } : c > -0.35 ? { ton: "bas", texte: "Tu doutes un peu" } : { ton: "bas", texte: "Tu te crispes" };
}
