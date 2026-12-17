/**
 * Les badges du parcours : le même hexagone pour tous, une couleur par thème,
 * et au centre l'icône du thème. C'est la matière de l'icône qui raconte le
 * palier : plastique brillant, bronze martelé, argent brossé, or à facettes,
 * plume d'oie. Les matières sont des motifs SVG posés une seule fois dans la
 * page (poserMatieres).
 */
import type { ThemeParcours } from "../moteur/parcours.ts";

export const COULEURS_THEMES: Record<ThemeParcours, string> = {
  competiteur: "#b3202c", chasseur: "#6a3ab2", mental: "#0e7c8a", bosseur: "#2f7a3b", equipe: "#23479c", club: "#a5327a",
};

/** les icônes, dessinées dans un carré de 100 (au centre de l'hexagone) ; les creux se découpent (evenodd) */
const ICONES: Record<ThemeParcours, string> = {
  // une coupe à deux anses, sur son socle
  competiteur: `<path fill-rule="evenodd" d="M34 26H66V31H76C76 45 71 52 62.5 54.5C60 58.5 57 61 54 62V68H62V75H38V68H46V62C43 61 40 58.5 37.5 54.5C29 52 24 45 24 31H34ZM34 36.5H29.6C30.3 42 32 45.6 35 47.8C34.3 44 34 40 34 36.5ZM66 36.5C66 40 65.7 44 65 47.8C68 45.6 69.7 42 70.4 36.5Z"/>`,
  // une cible
  chasseur: `<path fill-rule="evenodd" d="M47 22H53V29.2A21 21 0 0 1 70.8 47H78V53H70.8A21 21 0 0 1 53 70.8V78H47V70.8A21 21 0 0 1 29.2 53H22V47H29.2A21 21 0 0 1 47 29.2ZM50 35.5A14.5 14.5 0 1 0 50 64.5A14.5 14.5 0 1 0 50 35.5Z"/><circle cx="50" cy="50" r="7.5"/>`,
  // une tête, traversée d'un éclair
  mental: `<path fill-rule="evenodd" d="M49 23C33 23 25 34 26 47C26.5 54 30 58 32 62V77H56V69H63C67 69 68.5 67 68.5 63V57L73.5 55C75 54.2 75 52.6 74 51L68.5 42C67.5 30 61 23 49 23ZM52 31L38 50H47L43 64L58 45H49Z"/>`,
  // un haltère, en travers
  bosseur: `<g transform="rotate(-35 50 50)"><rect x="36" y="46" width="28" height="8"/><rect x="28" y="33" width="9" height="34" rx="2.5"/><rect x="63" y="33" width="9" height="34" rx="2.5"/><rect x="20" y="39" width="7" height="22" rx="2.5"/><rect x="73" y="39" width="7" height="22" rx="2.5"/></g>`,
  // trois joueurs côte à côte
  equipe: `<circle cx="29.5" cy="41" r="6.5"/><circle cx="70.5" cy="41" r="6.5"/><path d="M18.5 66C18.5 55 23 50 30 50C33 50 35.4 51 37.2 52.6C34.4 56 33 60.6 33 66ZM81.5 66C81.5 55 77 50 70 50C67 50 64.6 51 62.8 52.6C65.6 56 67 60.6 67 66Z"/><circle cx="50" cy="35" r="9"/><path d="M35.5 71C35.5 55 41 47 50 47C59 47 64.5 55 64.5 71Z"/>`,
  // une chope et sa mousse
  club: `<path d="M32 38C27 37 26 29 32 27.5C33 22.5 40 21.5 43 25C47 21 54 22 55.5 26.5C62 25 66 32 62 37Z"/><path fill-rule="evenodd" d="M32 41H62V46H69C73 46 75 48.5 75 52V62C75 66 73 68.5 69 68.5H62V73C62 76 60.5 77.5 57.5 77.5H36.5C33.5 77.5 32 76 32 73ZM62 52V62.5H67.5C68.6 62.5 69 62 69 61V53.5C69 52.4 68.6 52 67.5 52ZM39 47V71H43V47ZM51 47V71H55V47Z"/>`,
};

const HEXAGONE = "M50 3L91 26.5V73.5L50 97L9 73.5V26.5Z";

/** un badge : `niveau` de 0 (pas encore gagné) à 5 ; `avancee` (0 à 1) vers le palier suivant, sur le pourtour */
export function badge(theme: ThemeParcours, niveau: number, avancee?: number): string {
  const matiere = niveau ? `url(#matiere-${niveau})` : "#000";
  return `<svg class="badge-theme niveau-${niveau}" viewBox="0 0 100 100" aria-hidden="true" style="--theme:${COULEURS_THEMES[theme]}">
    <path class="fond" d="${HEXAGONE}"/><path class="relief" d="${HEXAGONE}" fill="url(#relief-badge)"/>
    <path class="bord" d="${HEXAGONE}"/>${avancee != null ? `<path class="avance" d="${HEXAGONE}" pathLength="100" stroke-dasharray="${Math.round(100 * avancee)} 100"/>` : ""}
    <g class="icone" fill="${matiere}">${ICONES[theme]}</g>
  </svg>`;
}

const degrade = (id: string, couleurs: [number, string][], axe = 'x1="20" y1="15" x2="80" y2="85"') =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${axe}>${couleurs.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const matiere = (n: number, contenu: string) => `<pattern id="matiere-${n}" patternUnits="userSpaceOnUse" width="100" height="100">${contenu}</pattern>`;
const fond = (id: string) => `<rect width="100" height="100" fill="url(#${id})"/>`;

/** les matières, une fois pour toute la page (le calque est de taille nulle, pas masqué : un motif masqué ne s'affiche plus) */
export function poserMatieres(): void {
  if (document.getElementById("matieres-badges")) return;
  // des suites régulières, sans hasard : les badges sont les mêmes partout
  const marteau = Array.from({ length: 100 }, (_, i) => { const x = (i % 10) * 10 + (Math.floor(i / 10) % 2) * 5 + ((i * 7) % 5) - 2, y = Math.floor(i / 10) * 10 + 5 + ((i * 3) % 5) - 2, r = 2.6 + ((i * 5) % 3) * 0.7; return `<circle cx="${x}" cy="${y}" r="${r}" fill="#5e3112" opacity=".28"/><circle cx="${x - 0.8}" cy="${y - 0.9}" r="${r * 0.62}" fill="#ffd3a3" opacity=".38"/>`; }).join("");
  const brosse = Array.from({ length: 50 }, (_, i) => `<line x1="0" x2="100" y1="${i * 2 + 0.6}" y2="${i * 2 + 0.6}" stroke="${i % 3 ? "#fff" : "#5d6a7d"}" stroke-width="${i % 4 ? 0.5 : 0.9}" opacity="${i % 3 ? 0.45 : 0.4}"/>`).join("");
  const facettes = Array.from({ length: 49 }, (_, i) => { const x = (i % 7) * 15, y = Math.floor(i / 7) * 15; return `<path d="M${x} ${y}H${x + 15}L${x} ${y + 15}Z" fill="#fff6c4" opacity="${0.12 + ((i * 5) % 7) * 0.07}"/><path d="M${x + 15} ${y}V${y + 15}H${x}Z" fill="#7d5200" opacity="${0.06 + ((i * 3) % 5) * 0.06}"/>`; }).join("");
  // des barbes de plume, de part et d'autre d'un rachis
  const barbes = [0, 1, 2, 3].map(k => { const x = k * 25 + 12.5; return `<line x1="${x}" x2="${x}" y1="0" y2="100" stroke="#b9a06a" stroke-width="1.1"/>${Array.from({ length: 30 }, (_, i) => `<path d="M${x} ${i * 4 - 8}l11.5 8M${x} ${i * 4 - 8}l-11.5 8" stroke="#9aa6b8" stroke-width=".7" opacity=".75" fill="none"/>`).join("")}`; }).join("");
  const div = document.createElement("div");
  div.id = "matieres-badges";
  div.setAttribute("aria-hidden", "true");
  div.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  div.innerHTML = `<svg width="0" height="0"><defs>
    ${degrade("relief-badge", [[0, "rgba(255,255,255,.28)"], [0.45, "rgba(255,255,255,0)"], [0.46, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.42)"]], 'x1="50" y1="0" x2="50" y2="100"')}
    ${degrade("base-1", [[0, "#fdfbd0"], [0.5, "#ece37a"], [1, "#c9bd48"]])}
    ${degrade("base-2", [[0, "#ffcd98"], [0.5, "#dd8f4c"], [1, "#ad642b"]])}
    ${degrade("base-3", [[0, "#f4f7fb"], [0.4, "#b9c3d1"], [0.6, "#e6ebf2"], [1, "#8794a8"]])}
    ${degrade("base-4", [[0, "#fff0a0"], [0.45, "#efbb24"], [0.6, "#ffe27a"], [1, "#b57a08"]])}
    ${degrade("base-5", [[0, "#ffffff"], [1, "#e4e9f1"]])}
    ${matiere(1, `${fond("base-1")}<path d="M-10 60L60 -10H76L-10 76Z" fill="#fff" opacity=".7"/><path d="M-10 84L84 -10H88L-10 88Z" fill="#fff" opacity=".55"/>`)}
    ${matiere(2, `${fond("base-2")}${marteau}`)}
    ${matiere(3, `${fond("base-3")}${brosse}`)}
    ${matiere(4, `${fond("base-4")}${facettes}`)}
    ${matiere(5, `${fond("base-5")}${barbes}`)}
  </defs></svg>`;
  document.body.prepend(div);
}
