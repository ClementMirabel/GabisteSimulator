/**
 * Les attributs du joueur tels qu'ils sont au moment d'un match. Sa forme et
 * son moral changent déjà son niveau (voir niveau.ts et motivation.ts) : ici,
 * ce même effet est réparti sur ses attributs, sans rien ajouter à ses
 * chances. La fatigue pèse d'abord sur le physique (endurance, explosivité,
 * déplacement), puis sur trois coups tirés au hasard chaque jour ; le moral
 * joue sur la lecture du jeu et le sang-froid.
 *
 * Le plan de jeu, lui, s'appuie sur ces attributs : les jambes lourdes, un
 * jeu rapide réussit moins bien.
 */
import { ATTRIBUTS, type Attribut, type Attributs } from "./attributs.ts";
import { aleaDeCle } from "./club.ts";
import { CURSEURS, CURSEURS_PLAN } from "./coaching.ts";
import { POIDS_DISCIPLINES, modificateurForme, type Discipline } from "./niveau.ts";

/** part de chaque attribut physique dans l'effet de la forme, et celle d'un coup touché par la fatigue du jour */
const PART_PHYSIQUE: Partial<Record<Attribut, number>> = { endurance: 1.5, explosivite: 1.6, deplacement: 1.2 };
const PART_COUP = 0.7, COUPS_TOUCHES = 3;
const COUPS: readonly Attribut[] = ["coupDroit", "revers", "filet", "serviceRetour", "attaque", "finesse", "defense", "reflexes"];
const PART_MORAL: Partial<Record<Attribut, number>> = { lectureJeu: 1, sangFroid: 1 };
/** points de cote pour un point de note, autour des séries de club */
const COTE_PAR_NOTE = 57;

export interface StatsDuMoment {
  attributs: Attributs;
  /** écart de chaque attribut avec sa valeur habituelle, par cause : la forme du matin, les matchs du jour, le moral */
  fatigue: Partial<Record<Attribut, number>>;
  forme: Partial<Record<Attribut, number>>;
  moral: Partial<Record<Attribut, number>>;
}

/** les coups que la fatigue touche ce jour-là (les mêmes toute la journée) */
export const coupsDuJour = (cle: string): Attribut[] =>
  [...COUPS].sort((a, b) => aleaDeCle(`${cle}|${a}|fatigue`) - aleaDeCle(`${cle}|${b}|fatigue`)).slice(0, COUPS_TOUCHES);

/** répartit un effet (en points de note) sur des attributs, pour que la note de la discipline change d'autant */
function repartir(effet: number, parts: Partial<Record<Attribut, number>>, d: Discipline): Partial<Record<Attribut, number>> {
  const total = (Object.entries(parts) as [Attribut, number][]).reduce((s, [a, x]) => s + x * (POIDS_DISCIPLINES[d][a] ?? 0), 0);
  return total ? Object.fromEntries((Object.entries(parts) as [Attribut, number][]).map(([a, x]) => [a, (effet * x) / total])) : {};
}

/** `matin` et `forme` : la forme au réveil et maintenant, face à celle des adversaires (`reference`), `moral` : son effet en points de cote ; `cle` : le jour */
export function statsDuMoment(base: Attributs, x: { matin: number; forme: number; reference: number; moral: number; d: Discipline; cle: string }): StatsDuMoment {
  const parts = { ...PART_PHYSIQUE, ...Object.fromEntries(coupsDuJour(x.cle).map(a => [a, PART_COUP])) };
  const auReveil = modificateurForme(x.matin, x.reference);
  const forme = repartir(auReveil, parts, x.d), fatigue = repartir(modificateurForme(x.forme, x.reference) - auReveil, parts, x.d);
  const moral = repartir(x.moral / COTE_PAR_NOTE, PART_MORAL, x.d);
  return { forme, fatigue, moral, attributs: Object.fromEntries(ATTRIBUTS.map(a => [a, Math.max(1, Math.min(100, base[a] + (forme[a] ?? 0) + (fatigue[a] ?? 0) + (moral[a] ?? 0)))])) as Attributs };
}

/** les jeux que l'état du moment gêne ou favorise le plus (« rapide », « filet »…), s'il change vraiment quelque chose */
export function jeuxSelonEtat(base: Attributs, moment: Attributs): { gene?: string; tient?: string } {
  const moyenne = (xs: readonly Attribut[]) => xs.reduce((s, a) => s + moment[a] - base[a], 0) / xs.length;
  const poles = CURSEURS_PLAN.flatMap(c => CURSEURS[c].poles).map(q => ({ nom: q.nom, ecart: moyenne(q.moi) })).sort((a, b) => a.ecart - b.ecart);
  const [pire, mieux] = [poles[0], poles[poles.length - 1]];
  if (mieux.ecart - pire.ecart < 2) return {};
  return { ...(pire.ecart <= -1.5 ? { gene: pire.nom } : {}), tient: mieux.nom };
}
