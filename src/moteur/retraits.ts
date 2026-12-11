/**
 * Les retraits : une personne qui a demandé à ne plus apparaître dans le jeu
 * (page « À propos et données ») est remplacée partout par un nom fictif,
 * toujours le même : membres du club, base régionale, adversaires connus.
 */
import retraits from "../donnees/retraits.json" with { type: "json" };

const RETRAITS = new Set((retraits as { noms: string[] }).noms);

/** cette personne a demandé son retrait */
export const estRetire = (nom: string) => RETRAITS.has(nom);

const PRENOMS_H = ["Lucas", "Hugo", "Thomas", "Antoine", "Julien", "Maxime", "Nicolas", "Romain", "Paul", "Louis"];
const PRENOMS_F = ["Léa", "Camille", "Manon", "Chloé", "Julie", "Sarah", "Emma", "Laura", "Marie", "Inès"];
const NOMS = ["MARTIN", "BERNARD", "DUBOIS", "ROBERT", "PETIT", "DURAND", "LEROY", "MOREAU", "SIMON", "LAURENT", "MICHEL", "GARCIA"];

/** un nom fictif, toujours le même pour une même personne */
export function pseudonyme(nom: string, genre: "homme" | "femme"): string {
  let h = 0;
  for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const prenoms = genre === "femme" ? PRENOMS_F : PRENOMS_H;
  return `${prenoms[h % prenoms.length]} ${NOMS[Math.floor(h / prenoms.length) % NOMS.length]}`;
}

/** remplace les noms retirés dans un texte (« Paire attitrée en double avec … ») */
export const sansRetires = (texte: string) => (RETRAITS.size ? [...RETRAITS].reduce((t, n) => (t.includes(n) ? t.replace(n, "un partenaire") : t), texte) : texte);
