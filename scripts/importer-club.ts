/**
 * Importe les données publiques du club (dump de scriptsGAB, branche
 * `donnees`, statsJoueurs.json décompressé) vers src/donnees/club.json :
 * l'effectif réel, les équipes d'interclubs, les adversaires rencontrés en
 * tournoi (réservoir d'inscrits) et les tournois de la saison dont la ville
 * est connue. Les membres au profil privé (RGPD) restent anonymes : ni nom,
 * ni cote, ni équipe, ni résultat ; aucun numéro de licence n'est conservé.
 *
 *   node scripts/importer-club.ts chemin/vers/statsJoueurs.json
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

type G = "homme" | "femme";
const genreDe = (s: string): G => (s === "F" ? "femme" : "homme");
const oppose = (g: G): G => (g === "homme" ? "femme" : "homme");

const chemin = process.argv[2];
if (!chemin) throw new Error("usage : node scripts/importer-club.ts statsJoueurs.json");
const dump = JSON.parse(readFileSync(chemin, "utf-8"));

const prives = new Set<string>([...(dump.interclubs?.prives ?? []), ...dump.effectif.filter((m: any) => m.prive).map((m: any) => m.licence)]);
const nomsPrives = new Set<string>(dump.effectif.filter((m: any) => prives.has(m.licence)).map((m: any) => m.nom));

// ------------------------------------------------------------ effectif
const JEUNES = /^(Minibad|Poussin|Benjamin|Minime|Cadet|Junior)/;
// équipe d'interclubs : celle où le joueur a disputé le plus de rencontres
const equipeDe = new Map<string, { equipe: number; rencontres: number; capitaine: boolean }>();
for (const e of dump.interclubs.equipes) {
  for (const j of e.joueurs) {
    const avant = equipeDe.get(j.licence);
    if (!avant || j.rencontres > avant.rencontres) equipeDe.set(j.licence, { equipe: e.numero, rencontres: j.rencontres, capitaine: !!j.capitaine && (avant?.capitaine ?? true) });
  }
}
const partenaireDe = new Map<string, string>(dump.all_stats
  .filter((x: any) => !prives.has(x.Licence) && x.meilleur_partenaire_double_mixte_club?.nom && !nomsPrivesAvant(x.meilleur_partenaire_double_mixte_club.nom))
  .map((x: any) => [x.Nom, x.meilleur_partenaire_double_mixte_club.nom]));
function nomsPrivesAvant(nom: string) { return dump.effectif.some((m: any) => m.nom === nom && prives.has(m.licence)); }
const membres = dump.effectif
  .map((m: any) => {
    // profil privé (RGPD) : membre anonyme, seuls son genre et son classement public sont gardés
    if (prives.has(m.licence)) return { anonyme: true, genre: genreDe(m.sexe), classements: m.classements as string[] };
    const categorie: string = m.categorie ?? "Senior";
    const eq = equipeDe.get(m.licence);
    return {
      nom: m.nom as string,
      genre: genreDe(m.sexe),
      categorie,
      jeune: JEUNES.test(categorie),
      classements: m.classements as string[],
      cotes: (m.cotes as number[]).map(c => Math.round(c ?? 0)),
      equipe: eq?.equipe ?? null,
      ...(eq?.capitaine ? { capitaine: true } : {}),
      // partenaire de double ou de mixte le plus fréquent au club (joueurs suivis par scriptsGAB)
      ...(partenaireDe.get(m.nom) ? { partenaire: partenaireDe.get(m.nom) } : {}),
    };
  });
const nomsDuClub = new Set<string>(dump.effectif.map((m: any) => m.nom));

// ------------------------------------------------------------ adversaires
interface Obs { noms: string[]; d: "simple" | "double" | "mixte"; cote: number; genreClub: G }
const obs: Obs[] = [];
const sexeDe = new Map<string, G>(dump.all_stats.map((x: any) => [x.Nom, genreDe(x.Sexe)]));
for (const x of dump.all_stats) {
  if (prives.has(x.Licence)) continue;
  for (const m of x.match_log) {
    if (m.est_interclub || m.intra_club || m.forfait || !m.adversaire_cote || !m.noms_adverses?.length) continue;
    const noms: string[] = m.noms_adverses.filter((n: string) => !nomsDuClub.has(n) && !nomsPrives.has(n));
    if (noms.length !== m.noms_adverses.length) continue;
    obs.push({ noms, d: m.tableau.toLowerCase(), cote: m.adversaire_cote, genreClub: sexeDe.get(x.Nom)! });
  }
}
// genre : connu en simple et en double (même sexe que le joueur du club) ; en mixte, l'autre est du sexe opposé
const genre = new Map<string, G>();
for (const o of obs) if (o.d !== "mixte") for (const n of o.noms) genre.set(n, o.genreClub);
for (let passe = 0; passe < 3; passe++) {
  for (const o of obs) {
    if (o.d !== "mixte" || o.noms.length !== 2) continue;
    const [a, b] = o.noms;
    if (genre.has(a) && !genre.has(b)) genre.set(b, oppose(genre.get(a)!));
    if (genre.has(b) && !genre.has(a)) genre.set(a, oppose(genre.get(b)!));
  }
}
// à défaut, d'après le prénom (appris sur les noms déjà résolus)
const prenom = (n: string) => n.split(" ")[0];
const votes = new Map<string, Record<G, number>>();
for (const [n, g] of genre) { const v = votes.get(prenom(n)) ?? { homme: 0, femme: 0 }; v[g]++; votes.set(prenom(n), v); }
const parPrenom = (n: string): G | undefined => { const v = votes.get(prenom(n)); return v ? (v.homme >= v.femme ? "homme" : "femme") : undefined; };
for (const o of obs) for (const n of o.noms) if (!genre.has(n) && parPrenom(n)) genre.set(n, parPrenom(n)!);

// cote individuelle estimée : moyenne de toutes les apparitions (en paire, la cote observée est la moyenne de la paire)
const estime = new Map<string, number[]>();
for (const o of obs) for (const n of o.noms) estime.set(n, [...(estime.get(n) ?? []), o.cote]);
const coteEstimee = (n: string) => { const v = estime.get(n)!; return v.reduce((a, b) => a + b, 0) / v.length; };

const cle = (o: Obs) => `${o.d}|${o.noms.join("|")}`;
const regroupes = new Map<string, { o: Obs; cotes: number[] }>();
for (const o of obs) { const r = regroupes.get(cle(o)) ?? { o, cotes: [] }; r.cotes.push(o.cote); regroupes.set(cle(o), r); }
const adversaires: Record<string, { noms: string[]; genres: G[]; cotes: number[]; rencontres: number }[]> = { simple: [], double: [], mixte: [] };
for (const { o, cotes } of regroupes.values()) {
  const genres = o.noms.map(n => genre.get(n));
  if (genres.some(g => !g)) continue;
  if (o.d === "mixte" && (o.noms.length !== 2 || genres[0] === genres[1])) continue;
  const moyenne = cotes.reduce((a, b) => a + b, 0) / cotes.length;
  // en paire : écart individuel estimé, recentré sur la cote moyenne observée de la paire
  const ind = o.noms.map(coteEstimee);
  const decalage = moyenne - ind.reduce((a, b) => a + b, 0) / ind.length;
  // en mixte, l'homme d'abord (même ordre que les inscrits générés)
  const ordre = o.d === "mixte" && genres[0] === "femme" ? [1, 0] : o.noms.map((_, i) => i);
  adversaires[o.d].push({
    noms: ordre.map(i => o.noms[i]), genres: ordre.map(i => genres[i]!),
    cotes: ordre.map(i => Math.round(ind[i] + decalage)), rencontres: cotes.length,
  });
}
for (const d in adversaires) adversaires[d].sort((a, b) => b.rencontres - a.rencontres || b.cotes[0] - a.cotes[0]);

// ------------------------------------------------------------ tournois
/** villes sûres d'après le nom du tournoi ; les autres viendront avec l'export de l'historique (lieu myffbad) */
const VILLES_CONNUES: [RegExp, string, number, number][] = [
  [/Plume Crolloise/i, "Crolles", 45.284, 5.884],
  [/Doublavoreppe/i, "Voreppe", 45.294, 5.637],
  [/Touv'Volant/i, "Le Touvet", 45.358, 5.950],
  [/d'Annecy/i, "Annecy", 45.899, 6.129],
  [/Aix-en-Provence/i, "Aix-en-Provence", 43.529, 5.447],
  [/Carri[eè]res sur Seine/i, "Carrières-sur-Seine", 48.909, 2.178],
  [/Aire sur la Lys/i, "Aire-sur-la-Lys", 50.639, 2.396],
];
/** hors du jeu pour l'instant : circuits jeunes, vétérans, par équipes, soirées, championnats */
const EXCLUS = /Circuit Jeune|TDJ|TRJ|CEJ|v[ée]t[ée]ran|par [ée]quipe|Championnat|Top Elite/i;
const tournois = new Map<string, { nom: string; dates: Set<string>; joueurs: Set<string>; disciplines: Set<string>; type: string }>();
for (const x of dump.all_stats) {
  if (prives.has(x.Licence)) continue;
  for (const t of x.tournois.tournois) {
    const r = tournois.get(t.nom) ?? { nom: t.nom, dates: new Set(), joueurs: new Set(), disciplines: new Set(), type: t.type };
    r.dates.add(t.date); r.joueurs.add(x.Nom); tournois.set(t.nom, r);
  }
  for (const m of x.match_log) if (!m.est_interclub && tournois.has(m.evenement)) tournois.get(m.evenement)!.disciplines.add(m.tableau.toLowerCase());
}
const samediDe = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  const j = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + (j === 0 ? -1 : 6 - j));
  return d.toISOString().slice(0, 10);
};
const tournoisReels = [...tournois.values()]
  .filter(t => t.type === "weekend" && !EXCLUS.test(t.nom))
  .flatMap(t => {
    const v = VILLES_CONNUES.find(([re]) => re.test(t.nom));
    const premier = [...t.dates].sort()[0];
    if (!v || ![0, 6].includes(new Date(premier + "T00:00:00Z").getUTCDay())) return [];
    return [{ nom: t.nom, date: samediDe(premier), ville: v[1], lat: v[2], lon: v[3], joueursClub: t.joueurs.size, disciplines: [...t.disciplines].sort() }];
  })
  .sort((a, b) => a.date.localeCompare(b.date));

// ------------------------------------------------------------ écriture
const sortie = {
  source: `myffbad (export scriptsGAB du ${String(dump.genere_le).slice(0, 10)})`,
  membres, adversaires, tournois: tournoisReels,
};
mkdirSync("src/donnees", { recursive: true });
writeFileSync("src/donnees/club.json", JSON.stringify(sortie) + "\n");
console.log(`${membres.length} membres (dont ${prives.size} anonymes, profil privé), ${membres.filter((m: any) => m.equipe).length} en interclubs`);
console.log(`adversaires : ${adversaires.simple.length} en simple, ${adversaires.double.length} paires de double, ${adversaires.mixte.length} paires de mixte (${genre.size} joueurs dont le genre est connu)`);
console.log(`tournois réels placés : ${tournoisReels.map(t => `${t.date} ${t.nom} (${t.ville}, ${t.joueursClub} du club)`).join(" ; ")}`);
