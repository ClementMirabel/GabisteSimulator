/**
 * Équilibrage de la progression : simule chaque programme d'entraînement sur
 * une saison pour un D7 générique, affiche ce que chaque attribut a gagné,
 * puis le niveau atteint (note cachée, cote, classement) dans chaque tableau.
 *
 *   npm run equilibrage:progression
 */
import { ATTRIBUTS, INFOS_ATTRIBUTS } from "../src/moteur/attributs.ts";
import { DISCIPLINES, coteDeNote, niveauJoueur, probaVictoire, NOTES_SEUILS } from "../src/moteur/niveau.ts";
import { ecarts } from "../src/moteur/progression.ts";
import { PROFIL_D7, SCENARIOS_PROGRESSION, simulerScenarioProgression } from "../src/moteur/scenarios.ts";
import { typeSeance } from "../src/moteur/seances.ts";

const col = (s: string, n: number) => s.padStart(n);
const signe = (x: number) => (x >= 0.05 ? "+" : x <= -0.05 ? "" : " ") + x.toFixed(1);
const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const resultats = SCENARIOS_PROGRESSION.map(s => ({ s, ...simulerScenarioProgression(s) }));

console.log("\nGains d'attributs sur la saison, D7 générique (départ : technique 54, physique 52, mental 50)\n");
console.log(col("", 20) + ATTRIBUTS.map(a => col(INFOS_ATTRIBUTS[a].abrege, 6)).join("") + col("moy.", 7) + col("h/sem", 7) + col("forme", 7));
for (const { s, jours, fin } of resultats) {
  const d = ecarts(PROFIL_D7, fin.attributs);
  const minutes = jours.reduce((m, j) => m + j.seances.reduce((x, sp) => x + (sp.duree ?? typeSeance(sp.id).duree), 0), 0);
  console.log(col(s.nom, 20) + ATTRIBUTS.map(a => col(signe(d[a]), 6)).join("")
    + col(signe(moyenne(ATTRIBUTS.map(a => d[a]))), 7) + col((minutes / 60 / (jours.length / 7)).toFixed(1), 7)
    + col(moyenne(jours.map(j => j.forme)).toFixed(0), 7));
}

const depart = niveauJoueur(PROFIL_D7, "homme");
const fmtNiveau = (n: { note: number; cote: number; classement: string }) =>
  `${n.classement.padEnd(3)} ${n.note.toFixed(1)} ${Math.round(n.cote).toString().padStart(4)}`;
console.log("\nNiveau en fin de saison (classement, note cachée, cote de niveau ; joueur homme)\n");
console.log(col("", 20) + DISCIPLINES.map(d => col(d, 17)).join(""));
console.log(col("départ", 20) + DISCIPLINES.map(d => col(fmtNiveau(depart[d]), 17)).join(""));
for (const { s, fin } of resultats) {
  const n = niveauJoueur(fin.attributs, "homme");
  console.log(col(s.nom, 20) + DISCIPLINES.map(d => col(fmtNiveau(n[d]), 17)).join(""));
}

console.log("\nChances de victoire en simple du D7 de départ (forme 50) contre un joueur au seuil de chaque classement\n");
const coteD7 = depart.simple.cote;
console.log(Object.entries(NOTES_SEUILS).filter(([c]) => ["D9", "D8", "D7", "R6", "R5", "R4", "N3"].includes(c))
  .map(([c, note]) => `${c} ${Math.round(probaVictoire(coteD7, coteDeNote(note, "homme", "simple"), "simple") * 100)} %`).join("   "));
console.log();
