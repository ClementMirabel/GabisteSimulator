/**
 * L'hexagone du parcours : un axe par thème, du centre (aucun badge) au bord
 * (plume d'oie). Il résume le profil du joueur, et s'agrandit à l'écran quand
 * un palier est franchi.
 */
import { COULEURS_THEMES } from "./badges.ts";
import { MATIERES, THEMES } from "../moteur/parcours.ts";

const R = 62, CX = 110, CY = 84;
const point = (i: number, niveau: number): [number, number] => {
  // un petit hexagone au centre, même sans aucun badge
  const r = R * (0.08 + (0.92 * niveau) / MATIERES.length), a = -Math.PI / 2 + (i * Math.PI) / 3;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const contour = (niveaux: readonly number[]) => niveaux.map((n, i) => point(i, n).map(v => v.toFixed(1)).join(",")).join(" ");

/** `niveaux` : le palier atteint dans chaque thème, dans l'ordre de THEMES ; `accent` : les thèmes à mettre en avant */
export function hexagone(niveaux: readonly number[], accent: readonly number[] = []): string {
  const ANCRES = ["middle", "start", "start", "middle", "end", "end"];
  return `<svg class="hexagone" viewBox="0 0 220 172" role="img" aria-label="${THEMES.map((t, i) => `${t.nom} : ${niveaux[i]} sur ${MATIERES.length}`).join(", ")}">
    ${MATIERES.map((_, k) => `<polygon class="grille" points="${contour(THEMES.map(() => k + 1))}"/>`).join("")}
    ${THEMES.map((_, i) => { const [x, y] = point(i, MATIERES.length); return `<line class="grille" x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; }).join("")}
    <polygon class="profil" points="${contour(niveaux)}"/>
    ${THEMES.map((t, i) => {
      const [x, y] = point(i, niveaux[i]), [bx, by] = point(i, MATIERES.length), dx = i === 1 || i === 2 ? 5 : i > 3 ? -5 : 0, dy = i === 0 ? -5 : i === 3 ? 12 : 3;
      return `<circle class="${accent.includes(i) ? "accent" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${accent.includes(i) ? 5 : 3.5}" style="fill:${COULEURS_THEMES[t.id]}"/>
        <text class="${accent.includes(i) ? "accent" : ""}" x="${(bx + dx).toFixed(1)}" y="${(by + dy).toFixed(1)}" text-anchor="${ANCRES[i]}">${t.court}</text>`;
    }).join("")}
  </svg>`;
}

/** l'hexagone glisse de l'ancien profil au nouveau (en ms, après un court délai) */
export function agrandirHexagone(svg: Element, de: readonly number[], a: readonly number[], delai = 900, duree = 800): void {
  const profil = svg.querySelector(".profil"), points = [...svg.querySelectorAll("circle")];
  if (!profil) return;
  const poser = (x: number) => {
    const n = de.map((d, i) => d + (a[i] - d) * x);
    profil.setAttribute("points", contour(n));
    points.forEach((c, i) => { const [cx, cy] = point(i, n[i]); c.setAttribute("cx", String(cx)); c.setAttribute("cy", String(cy)); });
  };
  poser(0);
  const debut = performance.now() + delai;
  const pas = (t: number) => {
    const x = Math.max(0, Math.min(1, (t - debut) / duree));
    poser(1 - (1 - x) ** 3);
    if (x < 1 && svg.isConnected) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
