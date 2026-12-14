/**
 * Retire une personne des données du jeu, à sa demande : son nom est effacé
 * des fichiers de src/donnees (et pas seulement caché à l'affichage, car ces
 * fichiers sont publics).
 *
 *   npm run retirer -- "Prénom NOM"    une nouvelle demande
 *   npm run retirer                    refait tous les retraits, après un nouvel export des données
 *
 * La liste des demandes reste dans donnees-locales/retraits.txt, jamais
 * publiée. Dans le jeu, un membre du club devient anonyme ; un joueur de la
 * région garde son niveau sous un nom fictif.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PRENOMS = {
  H: ["Lucas", "Hugo", "Thomas", "Antoine", "Julien", "Maxime", "Nicolas", "Romain", "Paul", "Louis"],
  F: ["Léa", "Camille", "Manon", "Chloé", "Julie", "Sarah", "Emma", "Laura", "Marie", "Inès"],
};
const NOMS = ["MARTIN", "BERNARD", "DUBOIS", "ROBERT", "PETIT", "DURAND", "LEROY", "MOREAU", "SIMON", "LAURENT", "MICHEL", "GARCIA"];

interface Club {
  membres: { anonyme?: boolean; nom?: string; genre: string; classements: string[]; partenaire?: string }[];
  adversaires: Record<string, { noms: string[] }[]>;
}
interface Region { etiquettes: string[]; joueurs: { n: string; g: "H" | "F" }[] }

/** majuscules, accents et espaces ne comptent pas pour reconnaître un nom */
const cle = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** efface ces noms des deux fichiers qui en contiennent ; renvoie les noms effectivement trouvés */
export function retirer(club: Club, region: Region, noms: readonly string[]): string[] {
  const vises = new Set(noms.map(cle)), trouves = new Set<string>();
  const est = (n: string | undefined): n is string => { const oui = !!n && vises.has(cle(n)); if (oui) trouves.add(cle(n!)); return oui; };
  // les membres gardent leur place dans la liste (elle leur sert d'identifiant dans les parties)
  club.membres = club.membres.map(m => {
    if (est(m.nom)) return { anonyme: true, genre: m.genre, classements: m.classements };
    if (!est(m.partenaire)) return m;
    const { partenaire: _, ...reste } = m;
    return reste;
  });
  for (const d of Object.keys(club.adversaires)) club.adversaires[d] = club.adversaires[d].filter(a => !a.noms.filter(est).length);
  const pris = new Set(region.joueurs.map(j => cle(j.n)));
  for (const j of region.joueurs) if (est(j.n)) {
    // un nom fictif que personne ne porte dans la base
    const libres = PRENOMS[j.g].flatMap(p => NOMS.map(n => `${p} ${n}`)).filter(n => !pris.has(cle(n)));
    j.n = libres[Math.floor(Math.random() * libres.length)];
    pris.add(cle(j.n));
  }
  region.etiquettes = region.etiquettes.map(e => { const [debut, avec] = e.split(" avec "); return est(avec) ? debut : e; });
  return [...trouves];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
  const donnees = join(racine, "src", "donnees"), liste = join(racine, "donnees-locales", "retraits.txt");
  const deja = existsSync(liste) ? readFileSync(liste, "utf-8").split(/\r?\n/).map(x => x.trim()).filter(Boolean) : [];
  const demande = process.argv.slice(2).join(" ").trim();
  const noms = demande && !deja.some(n => cle(n) === cle(demande)) ? [...deja, demande] : deja;
  if (!noms.length) { console.log('Aucun retrait enregistré. Usage : npm run retirer -- "Prénom NOM"'); process.exit(0); }

  const lire = (f: string) => readFileSync(join(donnees, f), "utf-8");
  const club = JSON.parse(lire("club.json")), region = JSON.parse(lire("joueurs-regionaux.json"));
  const trouves = retirer(club, region, noms);
  if (demande && !trouves.includes(cle(demande)) && !deja.some(n => cle(n) === cle(demande))) {
    console.error(`« ${demande} » n'est pas dans les données : vérifie l'orthographe (« Prénom NOM », comme sur myffbad). Rien n'a été modifié.`);
    process.exit(1);
  }
  // même mise en forme que les exports : un retour à la ligne final seulement s'il y en avait un
  const ecrire = (f: string, contenu: unknown) => { const avant = lire(f); writeFileSync(join(donnees, f), JSON.stringify(contenu, null, /^\{\r?\n/.test(avant) ? 1 : undefined) + (avant.endsWith("\n") ? "\n" : "")); };
  if (trouves.length) { ecrire("club.json", club); ecrire("joueurs-regionaux.json", region); }
  mkdirSync(dirname(liste), { recursive: true });
  writeFileSync(liste, noms.join("\n") + "\n");

  // contrôle : le nom ne doit plus figurer dans aucun fichier
  const restes = readdirSync(donnees).filter(f => f.endsWith(".json")).filter(f => { const t = cle(lire(f)); return noms.some(n => t.includes(cle(n))); });
  console.log(`${trouves.length} personne(s) retirée(s), ${noms.length} demande(s) en tout.`);
  if (restes.length) { console.error(`Attention, un nom retiré figure encore dans : ${restes.join(", ")}.`); process.exit(1); }
  console.log("Plus aucune trace dans src/donnees. Lance les tests, puis commite.");
}
