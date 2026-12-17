/**
 * Les petites animations des moments forts : jauge de chances qui glisse,
 * pluie de volants d'une victoire, changement de classement. Elles se jouent
 * par-dessus la page, sans rien bloquer, et jamais si l'appareil demande de
 * réduire les animations. Le score qui bascule et le volant de set qui bat
 * sont en CSS (classes `bascule` et `volant-decisif`).
 */
import { rangClassement, type Classement } from "../moteur/classements.ts";
import { DISCIPLINES, type Discipline } from "../moteur/niveau.ts";
import { chancesDuMatch, dernierMatchDe, matchEnCoursDe, type Partie } from "../moteur/partie.ts";

export const animationsReduites = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Moments {
  /** la jauge de chances du match en cours : de combien à combien (%) */
  jauge?: { de: number; a: number };
  /** volants à faire pleuvoir : un match gagné, ou bien plus pour un tableau remporté */
  volants: number;
  classements: { discipline: Discipline; de: Classement; a: Classement; monte: boolean }[];
}

const VOLANTS_VICTOIRE = 14, VOLANTS_TITRE = 44;

/** ce qui vient de se passer de remarquable entre deux états d'une même partie */
export function momentsForts(avant: Partie | null, apres: Partie): Moments {
  // une autre partie (nouvelle, importée) : rien à fêter
  if (!avant || avant === apres || avant.graine !== apres.graine || avant.joueur.nom !== apres.joueur.nom || apres.date < avant.date) return { volants: 0, classements: [] };
  const fini = dernierMatchDe(apres);
  const matchGagne = !!fini && fini !== dernierMatchDe(avant) && fini.sets.filter(([a, b]) => a > b).length === 2;
  const tableauGagne = apres.resultats.length > avant.resultats.length && apres.resultats.slice(avant.resultats.length).some(r => !r.interclubs && r.stade === "vainqueur");
  const pourcent = (p: Partie) => Math.round(100 * (chancesDuMatch(p) ?? 0.5));
  const enCours = matchEnCoursDe(apres);
  const jauge = enCours && enCours !== matchEnCoursDe(avant) ? { de: pourcent(avant), a: pourcent(apres) } : undefined;
  return {
    ...(jauge && jauge.de !== jauge.a ? { jauge } : {}),
    volants: tableauGagne ? VOLANTS_TITRE : matchGagne ? VOLANTS_VICTOIRE : 0,
    classements: DISCIPLINES.filter(d => avant.classements[d] !== apres.classements[d]).map(d => ({
      discipline: d, de: avant.classements[d], a: apres.classements[d], monte: rangClassement(apres.classements[d]) > rangClassement(avant.classements[d]),
    })),
  };
}

/** un calque au-dessus de la page, hors de l'affichage du jeu : il survit à un nouveau rendu, et ne prend pas les clics */
function calque(classe: string, duree: number): HTMLElement {
  document.querySelectorAll(`.calque-animation.${classe}`).forEach(x => x.remove());
  const el = document.createElement("div");
  el.className = `calque-animation ${classe}`;
  el.setAttribute("aria-hidden", "true");
  document.body.append(el);
  setTimeout(() => el.remove(), duree);
  return el;
}

/** la jauge glisse de l'ancienne valeur à la nouvelle, et l'écart s'affiche un instant */
function glisserJauge(racine: HTMLElement, { de, a }: { de: number; a: number }) {
  const jauge = racine.querySelector<HTMLElement>(".prochain-match.en-cours .jauge-chances"), moi = jauge?.querySelector<HTMLElement>(".moi");
  if (!jauge || !moi) return;
  const largeur = (x: number) => `${Math.max(8, Math.min(92, x))}%`;
  moi.animate([{ width: largeur(de) }, { width: largeur(a) }], { duration: 800, easing: "cubic-bezier(.2,.8,.3,1)" });
  const ecart = document.createElement("i");
  ecart.className = `ecart-chances ${a > de ? "plus" : "moins"}`;
  ecart.setAttribute("aria-hidden", "true");
  ecart.textContent = `${a > de ? "+" : "−"}${Math.abs(a - de)} %`;
  jauge.append(ecart);
  ecart.style.left = largeur(a);
  ecart.animate([{ opacity: 0, transform: "translate(-50%, 4px)" }, { opacity: 1, transform: "translate(-50%, 0)", offset: 0.15 }, { opacity: 1, transform: "translate(-50%, 0)", offset: 0.75 }, { opacity: 0, transform: "translate(-50%, -4px)" }], { duration: 2000, fill: "forwards" })
    .finished.then(() => ecart.remove(), () => { /* la page a changé entre-temps */ });
}

function pluieDeVolants(nombre: number, volant: string) {
  const el = calque("pluie", 3600);
  for (let i = 0; i < nombre; i++) {
    const v = document.createElement("span");
    v.innerHTML = volant;
    v.style.left = `${Math.random() * 100}%`;
    v.style.fontSize = `${1 + Math.random() * 0.9}rem`;
    el.append(v);
    // un volant tombe bouchon en bas, en se balançant un peu
    const derive = (Math.random() - 0.5) * 90, angle = (Math.random() - 0.5) * 50;
    v.animate([{ transform: `translate(0, -10vh) rotate(${angle}deg)`, opacity: 1 }, { transform: `translate(${derive / 2}px, 50vh) rotate(${-angle}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${derive}px, 108vh) rotate(${angle}deg)`, opacity: 0.7 }],
      { duration: 1500 + Math.random() * 900, delay: Math.random() * (nombre > 20 ? 1000 : 450), easing: "ease-in", fill: "both" });
  }
}

/** l'ancien classement se retourne et laisse place au nouveau */
function montrerClassements(xs: Moments["classements"], badge: (c: Classement) => string, nomDe: (d: Discipline) => string) {
  const monte = xs.some(x => x.monte);
  const el = calque("changement-classement", 3800);
  el.innerHTML = `<div class="carte-changement ${monte ? "monte" : "descend"}">
    <b>${monte ? "Nouveau classement !" : "Classement mis à jour"}</b>
    <div>${xs.map(x => `<span class="change"><small>${nomDe(x.discipline)}</small><span class="retournement"><span class="ancien">${badge(x.de)}</span><span class="nouveau">${badge(x.a)}</span></span><i class="${x.monte ? "plus" : "moins"}">${x.monte ? "▲" : "▼"}</i></span>`).join("")}</div>
  </div>`;
}

/** joue les animations de ces moments, une fois la page affichée */
export function animer(racine: HTMLElement, m: Moments, aides: { volant: string; badge: (c: Classement) => string; nomDe: (d: Discipline) => string }) {
  if (animationsReduites()) return;
  if (m.jauge) glisserJauge(racine, m.jauge);
  if (m.volants) pluieDeVolants(m.volants, aides.volant);
  if (m.classements.length) montrerClassements(m.classements, aides.badge, aides.nomDe);
}
