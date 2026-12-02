/**
 * Équilibrage du modèle physique : simule chaque scénario sur une saison et
 * affiche, mois par mois, la forme moyenne du samedi matin (jour de match).
 * Écrit aussi les courbes jour par jour dans scripts/sortie/forme.json.
 *
 *   npm run equilibrage:forme
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { ETAT_FORME_REPOS, avancerJour, lireForme } from "../src/moteur/forme.ts";
import { SCENARIOS, simulerScenario } from "../src/moteur/scenarios.ts";

const MOIS = ["09", "10", "11", "12", "01", "02", "03", "04", "05", "06"];
const NOMS_MOIS = ["sept", "oct", "nov", "déc", "janv", "févr", "mars", "avr", "mai", "juin"];
const r = (x: number) => Math.round(x).toString();
const col = (s: string, n: number) => s.padStart(n);

const resultats = SCENARIOS.map(s => ({ scenario: s, jours: simulerScenario(s) }));

console.log("\nForme moyenne le samedi matin (0-100, 50 = frais sans entraînement)\n");
console.log(col("", 20) + NOMS_MOIS.map(m => col(m, 6)).join(""));
for (const { scenario, jours } of resultats) {
  const samedis = jours.filter(j => new Date(j.date + "T00:00:00Z").getUTCDay() === 6);
  const parMois = MOIS.map(m => {
    const xs = samedis.filter(j => j.date.slice(5, 7) === m).map(j => j.forme);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
  });
  console.log(col(scenario.nom, 20) + parMois.map(x => col(r(x), 6)).join(""));
}

console.log("\nBilan de saison\n");
console.log(col("", 20) + ["charge/sem", "cond. max", "fatigue max", "forme min", "forme max", "jours < 40", "ratio max"].map(h => col(h, 12)).join(""));
for (const { scenario, jours } of resultats) {
  const charge = jours.reduce((s, j) => s + j.charge, 0) / (jours.length / 7);
  const max = (f: (j: (typeof jours)[number]) => number) => Math.max(...jours.map(f));
  const min = (f: (j: (typeof jours)[number]) => number) => Math.min(...jours.map(f));
  const ratios = jours.map(j => j.ratioCharge).filter((x): x is number => x != null);
  console.log(col(scenario.nom, 20) + [
    r(charge), r(max(j => j.condition)), r(max(j => j.fatigue)), r(min(j => j.forme)), r(max(j => j.forme)),
    r(jours.filter(j => j.forme < 40).length), ratios.length ? Math.max(...ratios).toFixed(2) : "–",
  ].map(x => col(x, 12)).join(""));
}

console.log("\nRégime établi : forme selon la charge hebdomadaire (répartie sur la semaine, après 1 an)\n");
for (const hebdo of [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000]) {
  let e = ETAT_FORME_REPOS;
  for (let d = 0; d < 365; d++) e = avancerJour(e, hebdo / 7);
  const l = lireForme(e);
  console.log(col(`${hebdo} UA/sem`, 14) + `  condition ${col(r(l.condition), 3)}  fatigue ${col(r(l.fatigue), 3)}  forme ${col(r(l.forme), 3)}`);
}

mkdirSync(new URL("./sortie/", import.meta.url), { recursive: true });
writeFileSync(new URL("./sortie/forme.json", import.meta.url), JSON.stringify(resultats.map(({ scenario, jours }) => ({
  nom: scenario.nom, description: scenario.description,
  jours: jours.map(j => ({ d: j.date, c: +j.condition.toFixed(1), f: +j.fatigue.toFixed(1), forme: +j.forme.toFixed(1), charge: j.charge })),
}))));
console.log("\nCourbes jour par jour : scripts/sortie/forme.json\n");
