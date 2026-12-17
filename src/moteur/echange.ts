/**
 * L'échange derrière un point, pour le mini-terrain : une suite de frappes
 * entre les deux camps, qui finit là où le récit le dit (recit.ts). Il ne
 * décide de rien, le point est déjà joué : il le montre. Mêmes points, même
 * échange.
 *
 * Repère en mètres, vu de dessus : x de 0 (fond du joueur) à 13,4 (fond
 * adverse), filet à 6,7 ; y de 0 à 6,1. Le joueur est à gauche.
 */
import { aleaDeCle } from "./club.ts";
import type { PlanDeJeu } from "./coaching.ts";
import { coupDuPoint, type FinDePoint } from "./recit.ts";

export const LONGUEUR = 13.4, LARGEUR = 6.1, FILET = LONGUEUR / 2, COULOIR = 0.46;
export type Position = readonly [number, number];
export type GenreFrappe = "service" | "degagement" | "amorti" | "smash" | "drive";

export interface Frappe {
  /** le camp qui frappe : 0 le joueur, 1 en face ; et lequel des deux, en double */
  camp: 0 | 1;
  joueur: 0 | 1;
  genre: GenreFrappe;
  de: Position;
  a: Position;
  /** part de la durée de l'échange */
  duree: number;
}
export interface Echange { frappes: Frappe[]; fin: FinDePoint; gagne: boolean }

/** les places au repos de chaque camp, en simple et en double */
export const places = (camp: 0 | 1, double: boolean): Position[] =>
  (double ? [[2.9, 1.7], [2.9, 4.4]] as Position[] : [[3.1, 3.05]] as Position[]).map(([x, y]) => (camp ? [LONGUEUR - x, LARGEUR - y] : [x, y]));

/** temps de vol : un dégagement plane, un smash fuse */
const VOL: Record<GenreFrappe, number> = { service: 0.9, degagement: 1.35, amorti: 1, smash: 0.5, drive: 0.65 };

type Plan = Pick<PlanDeJeu, "zone" | "risque" | "rythme">;

/**
 * l'échange du dernier point de `points`, en `coups` frappes environ (une de plus ou de moins : c'est
 * toujours le gagnant du point précédent qui sert)
 */
export function echangeDuPoint(points: string, plan: Plan | undefined, cle: string, coups: number, double: boolean): Echange {
  const gagne = points.at(-1) === "1", { fin } = coupDuPoint(points, plan, cle);
  const alea = (quoi: string, i = 0) => aleaDeCle(`${cle}|${points}|${quoi}${i}`);
  const serveur: 0 | 1 = points.length > 1 ? (points.at(-2) === "1" ? 0 : 1) : alea("service") < 0.5 ? 0 : 1;
  const dernier: 0 | 1 = fin.par === "moi" ? 0 : 1;
  // le serveur frappe en premier, le dernier frappeur est connu : le nombre de coups s'ajuste
  let n = Math.max(1, Math.round(coups));
  if ((n % 2 === 1) !== (serveur === dernier)) n += n > 1 ? -1 : 1;

  const [y0, y1] = double ? [0.35, LARGEUR - 0.35] : [COULOIR + 0.35, LARGEUR - COULOIR - 0.35];
  const lateral = (i: number) => y0 + alea("y", i) * (y1 - y0);
  // profondeur comptée depuis le filet, du côté qui reçoit
  const chez = (camp: 0 | 1, depuisFilet: number, y: number): Position => [camp ? FILET + depuisFilet : FILET - depuisFilet, y];
  const frappes: Frappe[] = [];
  let ici: Position = chez(serveur, 2.3, serveur ? 2.5 : 3.6);
  const occupants = [places(0, double), places(1, double)];
  for (let i = 0; i < n; i++) {
    const camp = (i % 2 === 0 ? serveur : 1 - serveur) as 0 | 1, adverse = (1 - camp) as 0 | 1;
    const p: Plan = camp === 0 && plan ? plan : { zone: 0, risque: 0, rythme: 0 };
    // en double, le plus proche du volant le joue
    const dist = occupants[camp].map(([x, y]) => Math.hypot(x - ici[0], y - ici[1]));
    const joueur = (double && dist[1] < dist[0] ? 1 : 0) as 0 | 1;
    let genre: GenreFrappe, a: Position;
    if (i === n - 1) {
      genre = fin.type === "smash" || fin.type === "kill" ? "smash" : fin.type === "amorti" || fin.type === "filet" ? (fin.smash ? "smash" : "amorti") : fin.type === "contrepied" ? "drive" : "degagement";
      // au plus loin du joueur d'en face, là où le récit le dit
      const loin = occupants[adverse].reduce((s, [, y]) => s + y, 0) / occupants[adverse].length > LARGEUR / 2 ? y0 : y1;
      a = fin.type === "filet" ? [FILET, ici[1] + (LARGEUR / 2 - ici[1]) * 0.3]
        : fin.type === "dehors" ? chez(adverse, FILET + 0.45, lateral(i))
        : fin.type === "ligne" ? chez(adverse, FILET - 0.12, loin)
        : fin.type === "amorti" ? chez(adverse, 0.7, loin)
        : fin.type === "kill" ? chez(adverse, 2.6, loin)
        : chez(adverse, fin.type === "smash" ? 4.3 : 5, loin);
    } else if (i === 0) {
      genre = "service";
      a = chez(adverse, 2.5 + alea("x", i) * (double ? 0.8 : 3.4), lateral(i));
    } else {
      // le plan décide : au filet ou au fond, en force ou patient
      const x = alea("genre", i), filet = 0.28 + 0.14 * p.zone, force = 0.22 + 0.11 * p.risque + (double ? 0.1 : 0), plat = 0.14 + 0.05 * p.rythme + (double ? 0.08 : 0);
      const auFilet = Math.abs(ici[0] - FILET) < 2;
      genre = x < filet ? "amorti" : x < filet + force && !auFilet ? "smash" : x < filet + force + plat ? "drive" : "degagement";
      const profondeur = { amorti: 0.7 + alea("x", i) * 1.1, smash: 3 + alea("x", i) * 2, drive: 2.6 + alea("x", i) * 2, degagement: 4.9 + alea("x", i) * 1.5, service: 3 }[genre];
      a = chez(adverse, profondeur, lateral(i));
    }
    frappes.push({ camp, joueur, genre, de: ici, a, duree: VOL[genre] * (genre === "degagement" && p.rythme > 0 ? 0.85 : 1) });
    occupants[camp][joueur] = ici;
    ici = a;
  }
  const total = frappes.reduce((s, f) => s + f.duree, 0);
  return { frappes: frappes.map(f => ({ ...f, duree: f.duree / total })), fin, gagne };
}
