/**
 * Équilibrage de la progression : simule chaque programme d'entraînement sur
 * une saison pour un D7 générique et affiche ce que chaque attribut a gagné.
 *
 *   npm run equilibrage:progression
 */
import { ATTRIBUTS, INFOS_ATTRIBUTS } from "../src/moteur/attributs.ts";
import { ecarts } from "../src/moteur/progression.ts";
import { PROFIL_D7, SCENARIOS_PROGRESSION, simulerScenarioProgression } from "../src/moteur/scenarios.ts";
import { typeSeance } from "../src/moteur/seances.ts";

const col = (s: string, n: number) => s.padStart(n);
const signe = (x: number) => (x >= 0.05 ? "+" : x <= -0.05 ? "" : " ") + x.toFixed(1);
const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

console.log("\nGains d'attributs sur la saison, D7 générique (départ : technique 52, physique 50, mental 48)\n");
console.log(col("", 20) + ATTRIBUTS.map(a => col(INFOS_ATTRIBUTS[a].abrege, 6)).join("") + col("moy.", 7) + col("h/sem", 7) + col("forme", 7));
for (const s of SCENARIOS_PROGRESSION) {
  const { jours, fin } = simulerScenarioProgression(s);
  const d = ecarts(PROFIL_D7, fin.attributs);
  const minutes = jours.reduce((m, j) => m + j.seances.reduce((x, sp) => x + (sp.duree ?? typeSeance(sp.id).duree), 0), 0);
  const heuresParSemaine = minutes / 60 / (jours.length / 7);
  console.log(col(s.nom, 20) + ATTRIBUTS.map(a => col(signe(d[a]), 6)).join("")
    + col(signe(moyenne(ATTRIBUTS.map(a => d[a]))), 7) + col(heuresParSemaine.toFixed(1), 7)
    + col(moyenne(jours.map(j => j.forme)).toFixed(0), 7));
}
console.log("\nAbréviations : " + ATTRIBUTS.map(a => `${INFOS_ATTRIBUTS[a].abrege} ${INFOS_ATTRIBUTS[a].nom}`).join(", ") + "\n");
