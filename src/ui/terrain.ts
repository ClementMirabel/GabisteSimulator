/**
 * Le mini-terrain vu de dessus, pendant que le score défile : les joueurs, le
 * volant et son ombre. Il rejoue l'échange de chaque point (echange.ts).
 */
import { COULOIR, FILET, LARGEUR, LONGUEUR, places, type Echange, type Position } from "../moteur/echange.ts";

const M = 20, MARGE = 14;
const X = (x: number) => MARGE + x * M, Y = (y: number) => MARGE + y * M;
const ligne = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}"/>`;

function dessin(double: boolean, volant: string): string {
  const pion = (camp: 0 | 1, i: number) => `<g class="pion ${camp ? "eux" : "moi"}" data-pion="${camp}${i}"><ellipse class="ombre" cx="1" cy="2.5" rx="8" ry="7"/><circle r="7.5"/>${camp === 0 && i === 0 ? `<circle class="centre" r="2.6"/>` : ""}</g>`;
  const n = double ? [0, 1] : [0];
  return `<svg class="terrain" viewBox="0 0 ${LONGUEUR * M + 2 * MARGE} ${LARGEUR * M + 2 * MARGE}" aria-hidden="true">
    <rect class="salle" width="100%" height="100%" rx="6"/><rect class="sol" x="${X(0)}" y="${Y(0)}" width="${LONGUEUR * M}" height="${LARGEUR * M}"/>
    ${double ? "" : `<rect class="couloir" x="${X(0)}" y="${Y(0)}" width="${LONGUEUR * M}" height="${COULOIR * M}"/><rect class="couloir" x="${X(0)}" y="${Y(LARGEUR - COULOIR)}" width="${LONGUEUR * M}" height="${COULOIR * M}"/>`}
    <g class="lignes"><rect x="${X(0)}" y="${Y(0)}" width="${LONGUEUR * M}" height="${LARGEUR * M}"/>${ligne(0, COULOIR, LONGUEUR, COULOIR)}${ligne(0, LARGEUR - COULOIR, LONGUEUR, LARGEUR - COULOIR)}
      ${[FILET - 1.98, FILET + 1.98, 0.76, LONGUEUR - 0.76].map(x => ligne(x, 0, x, LARGEUR)).join("")}${ligne(0, LARGEUR / 2, FILET - 1.98, LARGEUR / 2)}${ligne(FILET + 1.98, LARGEUR / 2, LONGUEUR, LARGEUR / 2)}</g>
    <line class="filet" x1="${X(FILET)}" y1="${Y(-0.2)}" x2="${X(FILET)}" y2="${Y(LARGEUR + 0.2)}"/>
    <circle class="impact" r="0"/><polyline class="trace"/>
    ${n.map(i => pion(0, i)).join("")}${n.map(i => pion(1, i)).join("")}
    <ellipse class="ombre-volant" rx="3" ry="2.2"/><g class="vol"><g class="icone-volant" transform="translate(-8 -10) scale(0.8)">${volant.replace(/<\/?svg[^>]*>/g, "")}</g></g>
  </svg>`;
}

const melange = (a: Position, b: Position, t: number): Position => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const doux = (t: number) => t * t * (3 - 2 * t);

export interface Terrain { jouer: (e: Echange, duree: number) => void; arreter: () => void }

/** pose le terrain dans `hote` ; `jouer` anime un échange en `duree` ms (le précédent s'arrête là où il en est) */
export function creerTerrain(hote: HTMLElement, double: boolean, volant: string): Terrain {
  hote.innerHTML = dessin(double, volant);
  const svg = hote.querySelector("svg")!, vol = svg.querySelector<SVGGElement>(".vol")!, ombre = svg.querySelector(".ombre-volant")!, impact = svg.querySelector(".impact")!, trace = svg.querySelector(".trace")!;
  const pions = [0, 1].map(c => [0, 1].map(i => svg.querySelector(`[data-pion="${c}${i}"]`)).filter(Boolean) as Element[]);
  const base = [places(0, double), places(1, double)];
  const ou: Position[][] = base.map(c => [...c]);
  const poser = () => pions.forEach((ps, c) => ps.forEach((el, i) => el.setAttribute("transform", `translate(${X(ou[c][i][0]).toFixed(1)} ${Y(ou[c][i][1]).toFixed(1)})`)));
  const poserVolant = ([x, y]: Position, hauteur: number, angle: number) => {
    vol.setAttribute("transform", `translate(${X(x).toFixed(1)} ${(Y(y) - hauteur * 9).toFixed(1)}) rotate(${angle.toFixed(0)}) scale(${(0.85 + hauteur * 0.5).toFixed(2)})`);
    ombre.setAttribute("transform", `translate(${X(x).toFixed(1)} ${(Y(y) + 1).toFixed(1)})`);
  };
  poser();
  poserVolant([FILET - 2.3, 3.6], 0, 90);
  let image = 0;
  const arreter = () => cancelAnimationFrame(image);

  const jouer = (e: Echange, duree: number) => {
    arreter();
    impact.setAttribute("r", "0");
    // qui court où, pendant chaque frappe : le receveur va au volant, le frappeur revient se placer
    const departs: Position[][][] = [], arrivees: Position[][][] = [];
    let depart = ou.map(c => [...c]);
    e.frappes.forEach((f, k) => {
      const cible = base.map(c => [...c]), suivante = e.frappes[k + 1];
      if (suivante) cible[suivante.camp][suivante.joueur] = f.a;
      else if (e.fin.type !== "filet") {
        // le dernier coup : en face on court, sans y arriver
        const c = 1 - f.camp, i = depart[c].length > 1 && Math.hypot(depart[c][1][0] - f.a[0], depart[c][1][1] - f.a[1]) < Math.hypot(depart[c][0][0] - f.a[0], depart[c][0][1] - f.a[1]) ? 1 : 0;
        cible[c][i] = melange(depart[c][i], f.a, e.fin.type === "dehors" ? 0.35 : 0.6);
      }
      departs.push(depart); arrivees.push(cible);
      depart = cible;
    });
    // le premier frappeur se met à la place du service tout de suite
    const debuts = e.frappes.reduce<number[]>((s, f) => [...s, s[s.length - 1] + f.duree], [0]);
    const t0 = performance.now();
    const pas = (t: number) => {
      const x = Math.min(1, (t - t0) / duree);
      let k = e.frappes.length - 1;
      while (k > 0 && x < debuts[k]) k--;
      const f = e.frappes[k], u = Math.max(0, Math.min(1, (x - debuts[k]) / f.duree));
      for (const c of [0, 1]) for (let i = 0; i < ou[c].length; i++) ou[c][i] = melange(departs[k][c][i], arrivees[k][c][i], doux(Math.min(1, u * 1.15)));
      poser();
      // un dégagement monte haut, un smash descend, un amorti passe juste au-dessus du filet
      const cloche = f.genre === "degagement" ? 1.5 : f.genre === "amorti" || f.genre === "service" ? 0.55 : f.genre === "drive" ? 0.3 : 0;
      const hauteur = cloche * 4 * u * (1 - u) + (f.genre === "smash" ? 1.1 * (1 - u) : 0.25 * (1 - u));
      const ici = melange(f.de, f.a, u);
      poserVolant(ici, hauteur, (Math.atan2(f.a[1] - f.de[1], f.a[0] - f.de[0]) * 180) / Math.PI - 90);
      const queue = melange(f.de, f.a, Math.max(0, u - (f.genre === "smash" ? 0.7 : 0.3)));
      trace.setAttribute("points", `${X(queue[0])},${Y(queue[1])} ${X(ici[0])},${Y(ici[1])}`);
      trace.setAttribute("class", `trace ${f.genre === "smash" ? "vive" : ""}`);
      if (x >= 1) {
        impact.setAttribute("cx", String(X(f.a[0]))); impact.setAttribute("cy", String(Y(f.a[1])));
        impact.setAttribute("r", "7"); impact.setAttribute("class", `impact ${e.gagne ? "gagne" : "perdu"}`);
        return;
      }
      image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
  };
  return { jouer, arreter };
}
