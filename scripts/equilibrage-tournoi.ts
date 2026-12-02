/**
 * Équilibrage des tournois : le D7 générique joue 500 fois chaque tableau ;
 * répartition des stades atteints, victoires, points de cote, charge.
 * Affiche aussi le déroulé complet d'un tournoi.
 *
 *   npm run equilibrage:tournoi
 */
import { ETAT_FORME_REPOS, avancerJour } from "../src/moteur/forme.ts";
import { creerHasard } from "../src/moteur/hasard.ts";
import { niveauJoueur } from "../src/moteur/niveau.ts";
import { PROFIL_D7 } from "../src/moteur/scenarios.ts";
import { simulerTableau, type ConfigTableau, type JoueurInscrit, type MatchJoue } from "../src/moteur/tournoi.ts";

let forme = ETAT_FORME_REPOS;
for (let j = 0; j < 60; j++) forme = avancerJour(forme, j % 7 === 1 || j % 7 === 3 ? 600 : j % 7 === 5 ? 500 : 0);

const niveau = niveauJoueur(PROFIL_D7, "homme");
const moi = (d: "simple" | "double"): JoueurInscrit => ({
  nom: "Moi", attributs: PROFIL_D7, genre: "homme", forme, cote: Math.round(niveau[d].cote),
  ...(d === "double" ? { partenaire: { nom: "Partenaire", cote: 1450, niveau: 1450 } } : {}),
});

const base = { genre: "homme", inscrits: 12, format: "poules", competition: "tournoi", jours: 2 } as const;
const TABLEAUX: ConfigTableau[] = [
  { ...base, nom: "Simple D9/D8", discipline: "simple", series: ["D9", "D8"] },
  { ...base, nom: "Simple D7/D8", discipline: "simple", series: ["D7", "D8"] },
  { ...base, nom: "Simple R6/D7", discipline: "simple", series: ["R6", "D7"] },
  { ...base, nom: "Simple R5/R6", discipline: "simple", series: ["R5", "R6"] },
  { ...base, nom: "Double D7/D8", discipline: "double", series: ["D7", "D8"] },
];
const STADES = ["poule", "quart de finale", "demi-finale", "finale", "vainqueur"];
const col = (s: string, n: number) => s.padStart(n);
const pct = (x: number) => `${Math.round(x * 100)} %`;

console.log(`\nLe D7 générique (cote de niveau ${Math.round(niveau.simple.cote)} en simple, forme régulière) joue 500 fois chaque tableau de 12\n`);
console.log(col("", 16) + ["sort en poule", "quart", "demie", "finale", "gagne", "matchs gagnés", "points/tournoi", "charge"].map(h => col(h, 15)).join(""));
for (const cfg of TABLEAUX) {
  const rs = Array.from({ length: 500 }, (_, i) => simulerTableau(creerHasard(i), cfg, moi(cfg.discipline === "simple" ? "simple" : "double")));
  const part = (s: string) => rs.filter(r => r.stade === s).length / rs.length;
  const v = rs.reduce((s, r) => s + r.victoires, 0), n = rs.reduce((s, r) => s + r.victoires + r.defaites, 0);
  const points = rs.reduce((s, r) => s + r.pointsCote, 0) / rs.length;
  const charge = rs.reduce((s, r) => s + r.chargesParJour.reduce((a, b) => a + b, 0), 0) / rs.length;
  console.log(col(cfg.nom, 16) + [...STADES.map(s => pct(part(s))), pct(v / n), (points >= 0 ? "+" : "") + points.toFixed(0), charge.toFixed(0)].map(x => col(x, 15)).join(""));
}

// un tournoi raconté
const r = simulerTableau(creerHasard(42), TABLEAUX[1], moi("simple"));
const nom = (m: MatchJoue, c: "a" | "b") => { const p = m[c]; return `${p.noms.join(" / ")} (${p.cotes.join("/")})`; };
console.log(`\n${r.config.nom} — un exemple (graine 42)\n`);
r.poules.forEach((p, i) => console.log(`Poule ${String.fromCharCode(65 + i)} : ${p.map(x => `${x.noms.join(" / ")} ${x.cotes.join("/")}`).join(", ")}`));
console.log();
for (const m of r.matchs.filter(m => m.a.joueur || m.b.joueur)) {
  const jeSuisA = m.a.joueur;
  const score = m.sets.map(s => (jeSuisA ? `${s.a}-${s.b}` : `${s.b}-${s.a}`)).join(" ");
  const gagne = (m.vainqueur === "a") === jeSuisA;
  console.log(`J${m.jour + 1} ${m.tour.padEnd(16)} contre ${nom(m, jeSuisA ? "b" : "a").padEnd(28)} ${gagne ? "victoire" : "défaite "} ${score.padEnd(15)}`
    + ` chances ${pct(jeSuisA ? m.probaA : 1 - m.probaA).padStart(5)}  forme ${m.formeJoueur!.toFixed(0)}  ${m.pointsJoueur! >= 0 ? "+" : ""}${m.pointsJoueur} pts  ${m.duree.toFixed(0)} min`);
}
console.log(`\nStade : ${r.stade} · vainqueur du tableau : ${r.vainqueur.noms.join(" / ")} · cote ${r.coteAvant} → ${r.coteApres}\n`);
