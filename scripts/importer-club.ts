/**
 * Importe les données publiques du club (dump de scriptsGAB, branche
 * `donnees`, statsJoueurs.json décompressé) vers src/donnees/club.json :
 * l'effectif réel, les équipes d'interclubs, les adversaires rencontrés en
 * tournoi (réservoir d'inscrits) et les tournois de la saison dont la ville
 * est connue. Les membres au profil privé (RGPD) restent anonymes : ni nom,
 * ni cote, ni équipe, ni résultat ; aucun numéro de licence n'est conservé.
 *
 *   node scripts/importer-club.ts chemin/vers/statsJoueurs.json [chemin/vers/historique_joueurs.json]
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
// joueurs mutés (badge icbad) : au plus deux par rencontre
const mutes = new Set<string>(dump.interclubs.equipes.flatMap((e: any) => e.joueurs.filter((j: any) => j.mute).map((j: any) => j.licence)));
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
      ...(mutes.has(m.licence) ? { mute: true } : {}),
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


// ------------------------------------------------------------ historique (scriptsGAB, historique_joueurs.py)
/**
 * Avec l'historique depuis 2017 : tournois récurrents (nom sans l'édition,
 * semaine habituelle, ville quand elle est sûre), adversaires des deux
 * dernières saisons avec leur club, habitudes de déplacement des membres
 * (part des tournois hors région, d'après le département des clubs adverses).
 */
const cheminHistorique = process.argv[3];
const historique = cheminHistorique ? JSON.parse(readFileSync(cheminHistorique, "utf-8")) : null;
const AURA = new Set(["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"]);
const departement = (club: string) => club.match(/(\d{2}|2A|2B)$/)?.[1];
const saisonDe = (iso: string) => (Number(iso.slice(5, 7)) >= 9 ? Number(iso.slice(0, 4)) : Number(iso.slice(0, 4)) - 1);
/** « 17ème Edition du BAD A VILLETTE » → « Edition du BAD A VILLETTE » ; « Meylan To Night N°2 » → « Meylan To Night » */
const nomDeBase = (nom: string) => nom
  .replace(/\b\d{1,3}\s*(?:è|e)(?:me|r|re)?\b\.?/gi, "").replace(/\b(19|20)\d{2}(\s*[-/]\s*(19|20)?\d{2})?\b/g, "")
  .replace(/N°\s*\d+|#\s*\d+(\s*\d{2}\/\d{2})?/gi, "").replace(/\b(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b/gi, "")
  .replace(/[–-]\s*$/g, "").replace(/\s{2,}/g, " ").trim();
const editionDe = (nom: string) => Number(nom.match(/\b(\d{1,3})\s*(?:è|e)(?:me|r|re)?\b/i)?.[1] ?? 0) || null;

const tournoisRecurrents: unknown[] = [];
const adversairesHistoriques: Record<string, { noms: string[]; genres: G[]; cotes: number[]; clubs: string[]; rencontres: number }[]> = { simple: [], double: [], mixte: [] };
const habitudes: Record<string, { tournoisParSaison: number; horsRegion: number }> = {};
if (historique) {
  const nomsPublics = new Set(membres.filter((m: any) => !m.anonyme).map((m: any) => m.nom));
  const occurrences = new Map<string, { nom: string; date: string; joueurs: Set<string>; disciplines: Set<string> }[]>();
  const vus = new Map<string, { o: { noms: string[]; d: string; genreClub: G }; cotes: number[]; clubs: string[]; rencontres: number }>();
  const derniereSaison = Math.max(...historique.joueurs.flatMap((j: any) => j.evenements.map((e: any) => saisonDe(e.date))));
  for (const j of historique.joueurs) {
    if (!nomsPublics.has(j.Nom)) continue;
    const parSaison = new Map<number, { total: number; loin: number }>();
    for (const e of j.evenements) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
      const sexe = j.Sexe ?? (sexeDe.get(j.Nom) === "femme" ? "F" : "H");
      const genreClub: G = sexe === "F" ? "femme" : "homme";
      if (!e.interclub) {
        const base = nomDeBase(e.evenement);
        const liste = occurrences.get(base) ?? [];
        let occ = liste.find(o => Math.abs(new Date(o.date).getTime() - new Date(e.date).getTime()) < 4 * 86400000);
        if (!occ) { occ = { nom: e.evenement, date: e.date, joueurs: new Set(), disciplines: new Set() }; liste.push(occ); }
        occ.joueurs.add(j.Nom); occ.disciplines.add(String(e.tableau).toLowerCase());
        occurrences.set(base, liste);
        // hors région : la majorité des clubs adverses vient d'un département hors AURA
        const deps = e.matchs.flatMap((m: any) => (m.clubs ?? []).map(departement)).filter(Boolean);
        const loin = deps.length > 0 && deps.filter((x: string) => !AURA.has(x)).length * 2 > deps.length;
        const s = parSaison.get(saisonDe(e.date)) ?? { total: 0, loin: 0 };
        s.total++; if (loin) s.loin++;
        parSaison.set(saisonDe(e.date), s);
      }
      // adversaires des deux dernières saisons
      if (saisonDe(e.date) < derniereSaison - 1) continue;
      for (const m of e.matchs) {
        const noms: string[] = (m.adversaires ?? []).filter((n: string) => !nomsDuClub.has(n) && !nomsPrives.has(n));
        if (!noms.length || noms.length !== (m.adversaires ?? []).length || !m.cote || noms.some(x => !x)) continue;
        const d = String(e.tableau).toLowerCase();
        // une paire de double ou de mixte incomplète (nom illisible) ne sert à rien
        if (noms.length !== (d === "simple" ? 1 : 2)) continue;
        const cle = `${d}|${noms.join("|")}`;
        const r = vus.get(cle) ?? { o: { noms, d, genreClub }, cotes: [], clubs: m.clubs ?? [], rencontres: 0 };
        r.cotes.push(m.cote); r.rencontres++;
        vus.set(cle, r);
      }
    }
    const saisons = [...parSaison.values()];
    const total = saisons.reduce((a, s) => a + s.total, 0);
    if (total) habitudes[j.Nom] = { tournoisParSaison: Math.round((10 * total) / saisons.length) / 10, horsRegion: Math.round((100 * saisons.reduce((a, s) => a + s.loin, 0)) / total) / 100 };
  }
  // tournois revenus au moins deux saisons : semaine habituelle (jours depuis le 1er septembre), ville sûre
  for (const [base, liste] of occurrences) {
    const saisons = new Set(liste.map(o => saisonDe(o.date)));
    if (saisons.size < 2 || base.length < 4) continue;
    const decalages = liste.map(o => Math.round((new Date(o.date).getTime() - new Date(`${saisonDe(o.date)}-09-01`).getTime()) / 86400000)).sort((a, b) => a - b);
    const derniere = liste.sort((a, b) => b.date.localeCompare(a.date))[0];
    const v = VILLES_CONNUES.find(([re]) => re.test(base));
    const jour = new Date(derniere.date + "T00:00:00Z").getUTCDay();
    tournoisRecurrents.push({
      nom: base, dernierNom: derniere.nom, edition: editionDe(derniere.nom), saison: saisonDe(derniere.date),
      jourDeSaison: decalages[Math.floor(decalages.length / 2)], soiree: ![0, 6].includes(jour),
      saisons: saisons.size, joueursClub: Math.round(liste.reduce((a, o) => a + o.joueurs.size, 0) / liste.length),
      disciplines: [...new Set(liste.flatMap(o => [...o.disciplines]))].sort(),
      ...(v ? { ville: v[1], lat: v[2], lon: v[3] } : {}),
    });
  }
  // genre des adversaires (comme pour la saison en cours), puis regroupement
  const genreH = new Map<string, G>();
  for (const { o } of vus.values()) if (o.d !== "mixte") for (const n of o.noms) genreH.set(n, o.genreClub);
  for (const { o } of vus.values()) if (o.d === "mixte" && o.noms.length === 2) {
    const [a, b] = o.noms;
    if (genreH.has(a) && !genreH.has(b)) genreH.set(b, oppose(genreH.get(a)!));
    if (genreH.has(b) && !genreH.has(a)) genreH.set(a, oppose(genreH.get(b)!));
  }
  for (const n of [...vus.values()].flatMap(x => x.o.noms)) if (!genreH.has(n) && (genre.get(n) || parPrenom(n))) genreH.set(n, genre.get(n) ?? parPrenom(n)!);
  for (const { o, cotes, clubs, rencontres } of vus.values()) {
    const genres = o.noms.map(n => genreH.get(n));
    if (genres.some(g => !g) || (o.d === "mixte" && genres[0] === genres[1])) continue;
    const moyenne = cotes.reduce((a, b) => a + b, 0) / cotes.length;
    const ordre = o.d === "mixte" && genres[0] === "femme" ? [1, 0] : o.noms.map((_, i) => i);
    adversairesHistoriques[o.d]?.push({
      noms: ordre.map(i => o.noms[i]), genres: ordre.map(i => genres[i]!), cotes: ordre.map(() => Math.round(moyenne)),
      clubs: ordre.map(i => clubs[i] ?? clubs[0] ?? ""), rencontres,
    });
  }
  // fusion avec les adversaires de la saison en cours : l'historique apporte les clubs et les rencontres passées
  for (const d of ["simple", "double", "mixte"]) {
    const parCle = new Map(adversaires[d].map(a => [a.noms.join("|"), a as typeof a & { clubs?: string[] }]));
    for (const h of adversairesHistoriques[d]) {
      const actuel = parCle.get(h.noms.join("|"));
      if (actuel) { actuel.clubs = h.clubs; actuel.rencontres = Math.max(actuel.rencontres, h.rencontres); }
      else { adversaires[d].push(h); parCle.set(h.noms.join("|"), h); }
    }
    adversaires[d].sort((a, b) => b.rencontres - a.rencontres || b.cotes[0] - a.cotes[0]);
  }
}

// ------------------------------------------------------------ écriture
const sortie = {
  source: `myffbad (export scriptsGAB du ${String(dump.genere_le).slice(0, 10)})`,
  membres: membres.map((m: any) => (!m.anonyme && habitudes[m.nom] ? { ...m, habitudes: habitudes[m.nom] } : m)),
  adversaires, tournois: tournoisReels,
  ...(historique ? { tournoisRecurrents, historique: `historique myffbad depuis 2017 (scriptsGAB, ${String(historique.genere_le).slice(0, 10)})` } : {}),
};
mkdirSync("src/donnees", { recursive: true });
writeFileSync("src/donnees/club.json", JSON.stringify(sortie) + "\n");
console.log(`${membres.length} membres (dont ${prives.size} anonymes, profil privé), ${membres.filter((m: any) => m.equipe).length} en interclubs`);
console.log(`adversaires : ${adversaires.simple.length} en simple, ${adversaires.double.length} paires de double, ${adversaires.mixte.length} paires de mixte (${genre.size} joueurs dont le genre est connu)`);
if (historique) console.log(`historique : ${tournoisRecurrents.length} tournois récurrents, ${Object.keys(habitudes).length} habitudes de déplacement, ${Object.values(adversairesHistoriques).reduce((a, l) => a + l.length, 0)} adversaires des deux dernières saisons`);
console.log(`tournois réels placés : ${tournoisReels.map(t => `${t.date} ${t.nom} (${t.ville}, ${t.joueursClub} du club)`).join(" ; ")}`);
