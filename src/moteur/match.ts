/**
 * Le match du joueur, point par point : sets en 15 points (deux points
 * d'écart à 14-14, point décisif à 20-20), avec une pause quand le premier
 * arrive à 8. Tout est vu du côté du joueur.
 *
 * Le moteur part de la probabilité de gagner le match (niveaux, forme,
 * stress, plan de jeu) et en déduit celle de gagner chaque point : jouer
 * tous les points donne donc exactement les mêmes chances que tirer le
 * résultat d'un coup. Changer de plan à une pause change la suite.
 */
import { effortDuPlan, type Coaching, type PlanDeJeu } from "./coaching.ts";
import type { Hasard } from "./hasard.ts";
import { confianceApres, confianceDuMatch, effetMental, type MentalDuMatch } from "./mental.ts";
import { PENTE_VICTOIRE, type Discipline } from "./niveau.ts";

export const POINTS_DU_SET = 15;
export const POINT_DECISIF = 21;
/** la pause en milieu de set, quand le premier arrive à 8 */
export const PAUSE = 8;

/** un match en train de se jouer (ou tout juste terminé) */
export interface MatchEnCours {
  /** sets terminés : points du joueur, points d'en face */
  sets: [number, number][];
  /** les points de chaque set, celui en cours compris : « 1 » pour le joueur, « 0 » pour l'adversaire */
  deroules?: string[];
  /** le plan suivi à chaque étape (une étape : jusqu'à la pause, ou jusqu'à la fin du set) */
  plans: PlanDeJeu[];
  /** les points joués, chacun compté selon l'énergie mise (1 : normal) : ce que le match a coûté */
  depense?: number;
  /** ce qu'il s'est passé pendant la dernière étape */
  resume?: string;
  /** ce que le joueur ressent de son plan, à la pause */
  sensation?: string;
  /** les succès débloqués par ce match */
  succes?: { nom: string; points: number }[];
  /** quand l'adversaire s'est habitué à son jeu */
  reaction?: string;
  /** à la fin d'un set, le conseil reçu */
  coaching?: Coaching & { adversaire: string };
}

export const setFini = (a: number, b: number) => (Math.max(a, b) >= POINTS_DU_SET && Math.abs(a - b) >= 2) || Math.max(a, b) === POINT_DECISIF;

/** qui peut finir le set au prochain point : personne, le joueur, l'adversaire ou les deux (à 20-20) */
export function volantDeSet(a: number, b: number): "" | "moi" | "eux" | "deux" {
  const moi = setFini(a + 1, b), eux = setFini(a, b + 1);
  return moi && eux ? "deux" : moi ? "moi" : eux ? "eux" : "";
}

/** le score à partir duquel les points défilent plus lentement */
export const FIN_DE_SET = 13;
/** le temps (ms) avant d'afficher le point suivant, à ce score : `pas` d'ordinaire, de plus en plus long en fin de set */
export function delaiDuPoint(a: number, b: number, pas: number): number {
  if (Math.max(a, b) < FIN_DE_SET) return pas;
  // le pas d'un match joué d'un trait est court : ses fins de set aussi
  const lent = volantDeSet(a, b) ? 1150 : Math.min(a, b) >= FIN_DE_SET ? 900 : 720;
  return Math.max(pas, Math.min(lent, lent * Math.max(0.6, pas / 250)));
}

/** le score d'un set d'après ses points */
export function scoreDe(deroule: string): [number, number] {
  let a = 0;
  for (const c of deroule) if (c === "1") a++;
  return [a, deroule.length - a];
}

/** nombre de points joués depuis le début du match */
export const pointsJoues = (m: Pick<MatchEnCours, "sets" | "deroules">) =>
  m.sets.reduce((s, [a, b]) => s + a + b, 0) + (m.deroules?.[m.sets.length]?.length ?? 0);
/** ce que le match a coûté, par rapport à un match joué normalement (1) */
export const effortMoyen = (m: Pick<MatchEnCours, "sets" | "deroules" | "depense">) => (m.depense == null ? 1 : m.depense / Math.max(1, pointsJoues(m)));

/** probabilité de gagner le set depuis chaque score, si chaque point se gagne avec la probabilité `q` */
function tableDuSet(q: number): number[][] {
  const t = Array.from({ length: POINT_DECISIF + 1 }, () => new Array<number>(POINT_DECISIF + 1).fill(0));
  for (let a = POINT_DECISIF; a >= 0; a--) for (let b = POINT_DECISIF; b >= 0; b--) {
    t[a][b] = setFini(a, b) ? (a > b ? 1 : 0) : a === POINT_DECISIF || b === POINT_DECISIF ? 0 : q * t[a + 1][b] + (1 - q) * t[a][b + 1];
  }
  return t;
}

/** cherche x dans [0, 1] tel que f(x) = y, f croissante */
function inverse(f: (x: number) => number, y: number): number {
  let bas = 0, haut = 1;
  for (let i = 0; i < 40; i++) { const m = (bas + haut) / 2; if (f(m) < y) bas = m; else haut = m; }
  return (bas + haut) / 2;
}

const matchEnDeuxSets = (s: number) => s * s * (3 - 2 * s);
/** probabilité de gagner un set, puis un point, quand celle de gagner le match est `p` */
const probaDuSet = (p: number) => inverse(matchEnDeuxSets, p);
/** la dernière conversion, gardée : tout un match se joue avec deux ou trois probabilités différentes */
let derniere = { p: 0.5, q: 0.5 };
export function probaDuPoint(p: number): number {
  if (derniere.p !== p) { const s = probaDuSet(p); derniere = { p, q: inverse(q => tableDuSet(q)[0][0], s) }; }
  return derniere.q;
}

/** la probabilité de victoire `p`, avec quelques points de cote de plus ou de moins (un plan de jeu) */
export function avecBonus(p: number, points: number, d: Discipline): number {
  const borne = Math.max(1e-6, Math.min(1 - 1e-6, p));
  return 1 / (1 + Math.exp(-Math.log(borne / (1 - borne)) - (PENTE_VICTOIRE[d] * points) / 100));
}

/** les chances de gagner le match depuis le score actuel ; `p` : celles du début */
export function chancesActuelles(p: number, m: Pick<MatchEnCours, "sets" | "deroules">): number {
  const s = probaDuSet(p);
  const g = m.sets.filter(([a, b]) => a > b).length, pe = m.sets.length - g;
  if (g === 2) return 1;
  if (pe === 2) return 0;
  // gagner un set de plus mène à 2 sets, ou à un set partout
  const ensuite = (gg: number, pp: number): number => (gg === 2 ? 1 : pp === 2 ? 0 : s * ensuite(gg + 1, pp) + (1 - s) * ensuite(gg, pp + 1));
  const enCours = m.deroules?.[m.sets.length];
  const [a, b] = enCours ? scoreDe(enCours) : [0, 0];
  const ceSet = tableDuSet(probaDuPoint(p))[a][b];
  return ceSet * ensuite(g + 1, pe) + (1 - ceSet) * ensuite(g, pe + 1);
}

export const matchFini = (m: Pick<MatchEnCours, "sets">) => {
  const g = m.sets.filter(([a, b]) => a > b).length;
  return g === 2 || m.sets.length - g === 2;
};

/**
 * joue l'étape suivante : jusqu'à la pause, ou jusqu'à la fin du set.
 * `p` est la probabilité de gagner le match avec le plan suivi ; `mental` :
 * la confiance et les points clés font varier celle de chaque point.
 */
export function jouerEtape(h: Hasard, m: MatchEnCours, p: number, plan: PlanDeJeu, mental?: MentalDuMatch & { d: Discipline }): MatchEnCours {
  const n = m.sets.length;
  const deroules = [...(m.deroules ?? [])].slice(0, n + 1);
  while (deroules.length <= n) deroules.push("");  // un match commencé avant le point par point n'a pas ses premiers sets
  const debut = deroules[n];
  let points = debut;
  let [a, b] = scoreDe(points);
  const avantPause = Math.max(a, b) < PAUSE;
  const q = probaDuPoint(p);
  // ce que 50 points de cote changent à un point : le mental déplace la probabilité d'autant
  const pour50 = mental ? (probaDuPoint(avecBonus(p, 50, mental.d)) - probaDuPoint(avecBonus(p, -50, mental.d))) / 2 : 0;
  let confiance = mental ? confianceDuMatch(m, mental.sangFroid) : 0;
  do {
    const x = mental ? q + (pour50 * effetMental(confiance, a, b, mental)) / 50 : q;
    if (h.suivant() < x) { a++; points += "1"; } else { b++; points += "0"; }
    if (mental) confiance = confianceApres(confiance, points, mental.sangFroid);
  } while (!setFini(a, b) && !(avantPause && Math.max(a, b) === PAUSE));
  deroules[n] = points;
  return {
    ...m, deroules, plans: [...m.plans, { ...plan }], sets: setFini(a, b) ? [...m.sets, [a, b]] : m.sets,
    depense: (m.depense ?? pointsJoues({ deroules: m.deroules?.slice(0, n), sets: m.sets }) + debut.length) + (points.length - debut.length) * effortDuPlan(plan).fatigue,
    resume: resumeEtape(debut, points), coaching: undefined, sensation: undefined, reaction: undefined,
  };
}

/** en une phrase, ce qu'il s'est passé entre deux moments d'un set : la plus longue série de points */
export function resumeEtape(debut: string, points: string): string {
  let meilleure = { debut: 0, n: 0 };
  for (let i = debut.length; i < points.length;) {
    let j = i;
    while (j < points.length && points[j] === points[i]) j++;
    if (j - i > meilleure.n) meilleure = { debut: i, n: j - i };
    i = j;
  }
  const [a, b] = scoreDe(points);
  if (meilleure.n < 4) return Math.abs(a - b) <= 2 ? "Personne ne prend le large." : a > b ? "Tu creuses l'écart petit à petit." : "L'écart se creuse petit à petit.";
  const [a0, b0] = scoreDe(points.slice(0, meilleure.debut)), [a1, b1] = scoreDe(points.slice(0, meilleure.debut + meilleure.n));
  return points[meilleure.debut] === "1" ? `Tu enchaînes ${meilleure.n} points d'affilée : de ${a0}-${b0} à ${a1}-${b1}.` : `En face, ${meilleure.n} points d'affilée : de ${a0}-${b0} à ${a1}-${b1}.`;
}
