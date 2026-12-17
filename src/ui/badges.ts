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

const texte = (t: string, y: number, taille: number) => `<text x="50" y="${y}" font-size="${taille}" text-anchor="middle">${t}</text>`;
/** les trophées insolites : une icône par exploit, dans le même hexagone */
const ICONES_TROPHEES: Record<string, string> = {
  // un cœur qui repart
  miracule: `<path fill-rule="evenodd" d="M50 76C30 62 22 52 22 41C22 31.5 29 25 37 25C43 25 47.5 28 50 33C52.5 28 57 25 63 25C71 25 78 31.5 78 41C78 52 70 62 50 76ZM26 45V49.5H38.5L42.5 41L49 59L55.5 37L60 49.5H74V45H63.2L55.6 25.8L48.6 49L43 33.5L35.6 45Z"/>`,
  // un rouleau compresseur
  rouleau: `<path fill-rule="evenodd" d="M34 45A15 15 0 1 0 34 75A15 15 0 1 0 34 45ZM34 54.5A5.5 5.5 0 1 1 34 65.5A5.5 5.5 0 1 1 34 54.5Z"/><path fill-rule="evenodd" d="M45 28H72V33H69V48H78V61H76A9.5 9.5 0 0 0 58 61H52A18.5 18.5 0 0 0 42 43.5L45 33ZM50 33L48 46H64V33Z"/><circle cx="67" cy="66" r="8"/>`,
  "quinze-zero": texte("15", 49, 33) + `<rect x="33" y="53" width="34" height="3.5" rx="1.7"/>` + texte("0", 81, 28),
  // une balance à l'équilibre : 20 partout
  "point-decisif": `<path fill-rule="evenodd" d="M47.5 24H52.5V31H74V35.5H71.8L80 55H59L67.2 35.5H52.5V69H63V75H37V69H47.5V35.5H32.8L41 55H20L28.2 35.5H26V31H47.5ZM30.5 41L26.6 51H34.4ZM69.5 41L65.6 51H73.4Z"/><path d="M20 57H41A10.5 8 0 0 1 20 57ZM59 57H80A10.5 8 0 0 1 59 57Z"/>`,
  // un chronomètre
  marathon: `<path fill-rule="evenodd" d="M43 20H57V26H53V31.2A22.5 22.5 0 0 1 64.5 36L68 32.5L72 36.5L68.5 40A22.5 22.5 0 1 1 47 31.2V26H43ZM50 37.5A16 16 0 1 0 50 69.5A16 16 0 1 0 50 37.5Z"/><path d="M47.8 42H52.2V52L58.5 58.2L55.4 61.3L47.8 54Z"/>`,
  // une flamme qui renaît
  phenix: `<path fill-rule="evenodd" d="M52 20C55 32 72 38 72 56C72 69 62 78 50 78C38 78 28 69 28 56C28 47 33 41 37 36C38 42 40 45 43 46C42 36 45 26 52 20ZM51 50C46 55 41 58 41 64.5C41 70 45 73 50 73C55 73 59 70 59 64.5C59 58 53 56 51 50Z"/>`,
  // un gardon bien frais
  fetard: `<path fill-rule="evenodd" d="M20 50C28 35 40 31 50 33L58 27L60 36C64 38.5 67 42 69 45.5L81 35C78 45 78 55 81 65L69 54.5C64 64 54 69 44 67L38 73L36.5 64.5C29 62 23.5 57 20 50ZM33 43.5A3.4 3.4 0 1 0 33 50.3A3.4 3.4 0 1 0 33 43.5Z"/>`,
  // un bouclier sans une égratignure
  "sans-set-perdu": `<path fill-rule="evenodd" d="M50 21C58 26 66 28 75 28C76 52 68 69 50 79C32 69 24 52 25 28C34 28 42 26 50 21ZM45.8 62.5L66 42.5L61.2 37.6L45.8 53L38.8 46L34 50.8Z"/>`,
  // un plateau bien garni
  "tournee-generale": `<path d="M27 36H39L37.5 60H28.5ZM44 28H56L54.5 60H45.5ZM61 36H73L71.5 60H62.5Z"/><path d="M21 63H79V67.5H53V73H60V77H40V73H47V67.5H21Z"/>`,
};

/** un trophée : en or pour les plus durs, en argent sinon ; `cache` : secret, pas encore découvert */
export function badgeTrophee(id: string, gagne: boolean, dur: boolean, cache = false): string {
  return `<svg class="badge-theme trophee-badge ${gagne ? "niveau-gagne" : "niveau-0"}" viewBox="0 0 100 100" aria-hidden="true" style="--theme:#4a3b2a">
    <path class="fond" d="${HEXAGONE}"/><path d="${HEXAGONE}" fill="url(#relief-badge)"/><path class="bord" d="${HEXAGONE}"/>
    <g class="icone" fill="${gagne ? `url(#matiere-${dur ? 4 : 3})` : "#000"}">${cache ? texte("?", 69, 54) : ICONES_TROPHEES[id] ?? ""}</g>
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
