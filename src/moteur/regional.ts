/**
 * Les joueurs de la région (base régionale, export compact) : leurs cotes,
 * leurs étiquettes publiques (« Simpleur pur », « Solide dans les moments
 * chauds »…), leurs écarts d'attributs (révélés par le repérage) et leurs
 * partenaires habituels. Ils peuplent les tableaux de tournoi : en simple
 * chacun, en double et en mixte leurs vraies paires.
 */
import type { Attribut } from "./attributs.ts";
import type { Genre } from "./club.ts";
import type { Cotes } from "./cote.ts";
import type { AdversaireConnu } from "./donnees.ts";
import type { Discipline } from "./niveau.ts";
import donnees from "../donnees/joueurs-regionaux.json" with { type: "json" };
import { estRetire, pseudonyme, sansRetires } from "./retraits.ts";

interface JoueurCompact {
  i: string; n: string; g: "H" | "F"; c: string | null; d: string | null;
  k: [number, number, number]; e: number[]; a: number[]; t: number | null;
  p: [number, "D" | "M", number, number?][];
  y?: CategorieJeune;
}

/** catégories d'âge des jeunes (FFBaD), de la plus jeune à la plus âgée */
export const CATEGORIES_JEUNES = ["minibad", "poussin", "benjamin", "minime", "cadet", "junior"] as const;
export type CategorieJeune = typeof CATEGORIES_JEUNES[number];
/** trop jeunes pour les tournois adultes */
const TROP_JEUNES = new Set<CategorieJeune>(["minibad", "poussin", "benjamin"]);

export interface ProfilRegional {
  id: string;
  nom: string;
  genre: Genre;
  club: string | null;
  departement: string | null;
  cotes: Cotes;
  /** étiquettes publiques : ce que tout le monde sait de son jeu */
  etiquettes: string[];
  /** écarts d'attributs par rapport à son niveau (cachés, révélés par le repérage) */
  ecarts: Partial<Record<Attribut, number>>;
  tournoisParSaison: number;
  /** catégorie d'âge d'un jeune (rien pour un adulte) */
  categorie?: CategorieJeune;
  /** partenaires habituels : dernière saison ensemble (année de septembre) quand l'export la donne */
  partenaires: { index: number; tableau: "double" | "mixte"; matchs: number; saison?: number }[];
}

const brut = donnees as unknown as { attributs: Attribut[]; etiquettes: string[]; joueurs: JoueurCompact[]; clubs?: Record<string, [string, string]> };

/** les clubs de la région : sigle -> nom complet et ville */
export const CLUBS_REGIONAUX: Readonly<Record<string, { nom: string; ville: string }>> =
  Object.fromEntries(Object.entries(brut.clubs ?? {}).map(([sigle, [nom, ville]]) => [sigle, { nom, ville }]));

export const PROFILS_REGIONAUX: readonly ProfilRegional[] = brut.joueurs.map(j => ({
  // une personne qui a demandé son retrait garde son jeu sous un nom fictif
  id: j.i, nom: estRetire(j.n) ? pseudonyme(j.n, j.g === "F" ? "femme" : "homme") : j.n, genre: j.g === "F" ? "femme" : "homme", club: j.c, departement: j.d,
  cotes: { simple: j.k[0], double: j.k[1], mixte: j.k[2] },
  etiquettes: j.e.map(n => sansRetires(brut.etiquettes[n])),
  ecarts: Object.fromEntries(brut.attributs.map((a, n) => [a, j.a[n]]).filter(([, v]) => v)),
  tournoisParSaison: j.t ?? 3,
  ...(j.y ? { categorie: j.y } : {}),
  partenaires: j.p.map(([index, t, matchs, saison]) => ({ index, tableau: t === "M" ? "mixte" : "double", matchs, ...(saison ? { saison } : {}) })),
}));

const PAR_NOM = new Map<string, ProfilRegional>();
for (const p of PROFILS_REGIONAUX) if (!PAR_NOM.has(p.nom)) PAR_NOM.set(p.nom, p);

/** saison des données régionales (année de septembre) : la première saison du jeu */
export const SAISON_DES_DONNEES = 2026;

/**
 * l'affinité de départ avec un partenaire de tournoi : selon les matchs joués ensemble, moins 15 par saison
 * écoulée depuis la dernière fois (on perd le contact)
 */
export const affiniteDePartenaire = (matchs: number, saison?: number, saisonDuJeu = 0): number =>
  Math.max(0, Math.min(85, Math.round(35 + 1.5 * matchs)) - 15 * Math.max(0, SAISON_DES_DONNEES + saisonDuJeu - (saison ?? SAISON_DES_DONNEES)));

/** un joueur qui s'est mis en retrait (changement de vie, baisse d'activité) : il joue moins de tournois */
export const enRetrait = (p: ProfilRegional): boolean => p.etiquettes.some(e => /en retrait/i.test(e));

/** le profil d'un joueur de la région d'après son nom (tel qu'il apparaît sur myffbad) */
export const profilRegional = (nom: string): ProfilRegional | undefined => PAR_NOM.get(nom);

/** les joueurs du club du joueur sont ses coéquipiers, pas des adversaires de tournoi */
const CLUB = "GAB38";

/** matchs ensemble à partir desquels deux joueurs forment une vraie paire */
const MATCHS_PAIRE = 3;

let reservoir: Record<Discipline, AdversaireConnu[]> | null = null;

/** un joueur qui peut jouer un tournoi adulte (pas les benjamins et plus jeunes) */
export const adulteOuPresque = (p: ProfilRegional) => !p.categorie || !TROP_JEUNES.has(p.categorie);

/**
 * les adversaires de tournoi tirés de la région : en simple chaque joueur, en
 * double et en mixte les paires qui jouent vraiment ensemble ; plus un joueur
 * fait de tournois, plus on le croise
 */
export function reservoirRegional(): Record<Discipline, AdversaireConnu[]> {
  return (reservoir ??= construireReservoir(adulteOuPresque));
}

const RESERVOIRS_JEUNES = new Map<string, Record<Discipline, AdversaireConnu[]>>();
/**
 * les adversaires d'un tournoi jeunes : les tableaux s'y font par catégorie d'âge (livret des
 * circuits jeunes de l'Isère), donc les jeunes de sa catégorie, de ses départements s'ils sont donnés
 */
export function reservoirJeunes(categorie: CategorieJeune, departements?: readonly string[]): Record<Discipline, AdversaireConnu[]> {
  const cle = `${categorie}|${departements?.join(",") ?? ""}`;
  let r = RESERVOIRS_JEUNES.get(cle);
  if (!r) {
    r = construireReservoir(p => p.categorie === categorie && (!departements?.length || departements.includes(p.departement ?? "")));
    RESERVOIRS_JEUNES.set(cle, r);
  }
  return r;
}

const RESERVOIRS_ELITE = new Map<string, Record<Discipline, AdversaireConnu[]>>();
/**
 * les adversaires d'un championnat régional jeunes : les meilleurs jeunes de la région dans la catégorie
 * (les `n` meilleures cotes de chaque genre, dans au moins une discipline)
 */
export function meilleursJeunes(categorie: CategorieJeune, n = 16): Record<Discipline, AdversaireConnu[]> {
  const cle = `${categorie}|${n}`;
  let r = RESERVOIRS_ELITE.get(cle);
  if (!r) {
    const jeunes = PROFILS_REGIONAUX.filter(p => p.categorie === categorie && p.club !== CLUB);
    const retenus = new Set<ProfilRegional>();
    for (const g of ["homme", "femme"] as const) for (const d of ["simple", "double", "mixte"] as const)
      jeunes.filter(p => p.genre === g).sort((a, b) => b.cotes[d] - a.cotes[d]).slice(0, n).forEach(p => retenus.add(p));
    r = construireReservoir(p => retenus.has(p));
    RESERVOIRS_ELITE.set(cle, r);
  }
  return r;
}

function construireReservoir(admis: (p: ProfilRegional) => boolean): Record<Discipline, AdversaireConnu[]> {
  const hors = PROFILS_REGIONAUX.filter(p => p.club !== CLUB && admis(p));
  const poids = (p: ProfilRegional) => Math.max(1, Math.round(p.tournoisParSaison));
  const simple = hors.map((p): AdversaireConnu => ({ noms: [p.nom], genres: [p.genre], cotes: [p.cotes.simple], rencontres: poids(p), clubs: [p.club ?? ""] }));
  const paires = (d: "double" | "mixte") => {
    const vues = new Set<string>();
    const res: AdversaireConnu[] = [];
    PROFILS_REGIONAUX.forEach((a, ia) => {
      if (a.club === CLUB || !admis(a)) return;
      for (const q of a.partenaires) {
        const b = PROFILS_REGIONAUX[q.index];
        if (!b || q.tableau !== d || q.matchs < MATCHS_PAIRE || b.club === CLUB || !admis(b)) continue;
        if ((d === "mixte") === (a.genre === b.genre)) continue;
        const cle = [ia, q.index].sort((x, y) => x - y).join("|");
        if (vues.has(cle)) continue;
        vues.add(cle);
        // en mixte, l'homme d'abord
        const [x, y] = d === "mixte" && a.genre === "femme" ? [b, a] : [a, b];
        res.push({ noms: [x.nom, y.nom], genres: [x.genre, y.genre], cotes: [x.cotes[d], y.cotes[d]], rencontres: Math.max(1, Math.round(q.matchs / 3)), clubs: [x.club ?? "", y.club ?? ""] });
      }
    });
    return res;
  };
  return { simple, double: paires("double"), mixte: paires("mixte") };
}

/** la réserve de la région complétée par les adversaires que le club croise (historique), sans doublon */
const FUSIONS = new WeakMap<object, Record<Discipline, AdversaireConnu[]>>();
export function reservoirAvecLeClub(club: Partial<Record<Discipline, AdversaireConnu[]>>): Record<Discipline, AdversaireConnu[]> {
  // toujours la même réserve pour les mêmes données du club : les tirages la rangent une fois pour toutes
  const deja = FUSIONS.get(club);
  if (deja) return deja;
  const r = reservoirRegional();
  const avec = (d: Discipline) => {
    const connus = new Set(r[d].map(a => a.noms.join("|")));
    return [...r[d], ...(club[d] ?? []).filter(a => !connus.has(a.noms.join("|")))];
  };
  const fusion = { simple: avec("simple"), double: avec("double"), mixte: avec("mixte") };
  FUSIONS.set(club, fusion);
  return fusion;
}

/** un effectif de club tel qu'il peut s'aligner en interclubs : ses équipes, des plus fortes aux plus faibles */
export interface EquipeDeClub {
  club: string;
  /** numéro de l'équipe dans le club (1 : la première) */
  numero: number;
  hommes: ProfilRegional[];
  femmes: ProfilRegional[];
}

let equipesDeClubs: EquipeDeClub[] | null = null;

/**
 * les équipes d'interclubs possibles des clubs de la région : l'effectif rangé
 * par meilleure cote, la 1re équipe prend les meilleurs (6 hommes, 5 femmes),
 * la 2e les suivants, sans recouvrement (un joueur ne joue que dans une équipe), etc.
 */
export function equipesDesClubs(): EquipeDeClub[] {
  if (equipesDeClubs) return equipesDeClubs;
  const parClub = new Map<string, ProfilRegional[]>();
  for (const p of PROFILS_REGIONAUX) if (p.club && p.club !== CLUB) parClub.set(p.club, [...(parClub.get(p.club) ?? []), p]);
  const meilleure = (p: ProfilRegional) => Math.max(p.cotes.simple, p.cotes.double, p.cotes.mixte * (p.genre === "femme" ? 0.85 : 1));
  equipesDeClubs = [];
  for (const [club, joueurs] of parClub) {
    const hommes = joueurs.filter(p => p.genre === "homme").sort((a, b) => meilleure(b) - meilleure(a));
    const femmes = joueurs.filter(p => p.genre === "femme").sort((a, b) => meilleure(b) - meilleure(a));
    for (let k = 0; k < 4; k++) {
      const h = hommes.slice(k * 6, k * 6 + 6), f = femmes.slice(k * 5, k * 5 + 5);
      if (h.length < 4 || f.length < 3) break;
      equipesDeClubs.push({ club, numero: k + 1, hommes: h, femmes: f });
    }
  }
  return equipesDeClubs;
}
