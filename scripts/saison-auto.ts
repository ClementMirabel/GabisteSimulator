/**
 * Saisons jouées automatiquement selon plusieurs stratégies, pour vérifier le
 * rythme de carrière : classement de fin de saison (moyenne sur 20 graines),
 * puis le journal d'une saison.
 *
 *   npm run saison
 */
import { DISCIPLINES } from "../src/moteur/niveau.ts";
import {
  avancerSemaine, definirProgramme, inscriptionConseillee, nouvellePartie, type Partie, type Programme,
} from "../src/moteur/partie.ts";
import { PROFIL_D7 } from "../src/moteur/scenarios.ts";

interface Strategie {
  nom: string;
  programme: Programme;
  /** jouer un tournoi une semaine sur `rythme` */
  rythme: number;
}

const STRATEGIES: Strategie[] = [
  { nom: "Mardi, 1 tournoi / mois", programme: { creneaux: ["mardi"], perso: {}, exceptions: {} }, rythme: 4 },
  { nom: "Mardi, tournoi / 2 sem.", programme: { creneaux: ["mardi"], perso: {}, exceptions: {} }, rythme: 2 },
  { nom: "+ 2 midis, / 2 sem.", programme: { creneaux: ["mardi", "midi-1", "midi-4"], perso: {}, exceptions: {} }, rythme: 2 },
  {
    nom: "+ midis + perso, / 2 s.",
    programme: { creneaux: ["mardi", "midi-1", "midi-4"], perso: { 5: [{ id: "mv-revers" }], 0: [{ id: "pma-30-30" }] }, exceptions: {} },
    rythme: 2,
  },
  { nom: "+ 2 midis, chaque sem.", programme: { creneaux: ["mardi", "midi-1", "midi-4"], perso: {}, exceptions: {} }, rythme: 1 },
];

function jouerSaison(s: Strategie, graine: number): Partie {
  let p = definirProgramme(nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine), s.programme);
  let semaine = 0;
  while (!p.terminee) {
    // une fois R5, on ajoute le mercredi au programme
    if (p.objectifsAtteints.includes("r5") && !p.programme.creneaux.includes("mercredi-hommes"))
      p = definirProgramme(p, { ...p.programme, creneaux: [...p.programme.creneaux, "mercredi-hommes"] });
    if (semaine % s.rythme === 0) p = inscriptionConseillee(p);
    p = avancerSemaine(p);
    semaine++;
  }
  return p;
}

const col = (x: string, n: number) => x.padStart(n);
const GRAINES = Array.from({ length: 20 }, (_, i) => i + 1);

console.log("\nFin de saison du D7 générique (20 saisons par stratégie) : cotes moyennes et classements les plus fréquents\n");
console.log(col("", 26) + ["simple", "double", "mixte", "tournois", "V/D", "R6 atteint", "R5 atteint"].map(h => col(h, 12)).join("") + "  équipe en fin de saison (nombre de saisons)");
for (const s of STRATEGIES) {
  const parties = GRAINES.map(g => jouerSaison(s, g));
  const moy = (f: (p: Partie) => number) => parties.reduce((a, p) => a + f(p), 0) / parties.length;
  const frequent = (d: (typeof DISCIPLINES)[number]) => {
    const n = new Map<string, number>();
    for (const p of parties) n.set(p.classements[d], (n.get(p.classements[d]) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  const v = moy(p => p.resultats.reduce((a, r) => a + r.victoires, 0)), d = moy(p => p.resultats.reduce((a, r) => a + r.defaites, 0));
  const part = (c: string) => parties.filter(p => DISCIPLINES.some(x => p.classements[x] === c || p.journal.some(e => e.texte.includes(`Montée en ${c}`)))).length / parties.length;
  console.log(col(s.nom, 26) + [
    ...DISCIPLINES.map(x => `${frequent(x)} ${Math.round(moy(p => p.cotes[x]))}`),
    moy(p => new Set(p.resultats.map(r => r.date)).size).toFixed(0),
    `${v.toFixed(0)}/${d.toFixed(0)}`,
    `${Math.round(part("R6") * 100)} %`, `${Math.round(part("R5") * 100)} %`,
  ].map(x => col(x, 12)).join("") + "  " + [1, 2, 3, 4, 5, 6, null].map(n => [n, parties.filter(p => p.equipe === n).length] as const)
    .filter(([, k]) => k).map(([n, k]) => `${n == null ? "aucune" : `éq. ${n}`} : ${k}`).join(", "));
}

const exemple = jouerSaison(STRATEGIES[3], 7);
console.log(`\nJournal d'une saison (« ${STRATEGIES[3].nom} », graine 7)\n`);
for (const e of exemple.journal.filter(e => e.type !== "tournoi" || /remporte|finale/.test(e.texte))) console.log(`${e.date}  ${e.texte}`);
console.log();
