/**
 * Simulation d'un tableau de tournoi : génération des inscrits, poules puis
 * élimination directe (ou élimination directe seule), matchs joués avec la
 * forme du moment, score, charge physique et points de cote officielle.
 *
 * Les adversaires ont une cote officielle tirée dans les séries du tableau et
 * un niveau réel qui s'en écarte un peu (sous-cotés, sur-cotés). Tous les
 * calculs de points prennent la cote d'avant le tournoi (mise à jour
 * hebdomadaire, 03.06 § 3.1).
 */
import { effetStress, pressionDuTour, type Mental } from "./stress.ts";
import { CLASSEMENTS, rangClassement, type Classement } from "./classements.ts";
import { aleaDeCle, type Genre } from "./club.ts";
import type { AdversaireConnu } from "./donnees.ts";
import { COEFFICIENTS_COMPETITION, COTE_MAX, COTE_MIN, pointsMatchDouble, pointsMatchSimple, type TypeCompetition } from "./cote.ts";
import { ajouterCharge, avancerJour, lireForme, type EtatForme } from "./forme.ts";
import { choisir, creerHasard, entier, gaussienne, type Hasard } from "./hasard.ts";
import type { Attributs } from "./attributs.ts";
import { classementDeCote, niveauJoueur, probaVictoire, SEUILS_COTE, type Discipline } from "./niveau.ts";

/**
 * formats de tableau (Guide du Badminton, annexe 03.01.A12) :
 * - poules : poules de 3 ou 4 puis élimination directe (2 sortants par poule) ;
 * - poule-unique : tous les inscrits se rencontrent (3 à 7 inscrits) ;
 * - elimination : élimination directe (possible dès 8 inscrits, obligatoire à partir de 33)
 */
export type FormatTableau = "poules" | "poule-unique" | "elimination";

/** vérifie qu'un format est autorisé pour ce nombre d'inscrits (annexe 03.01.A12) ; lève une erreur sinon */
export function verifierFormat(format: FormatTableau, inscrits: number): void {
  const refus = (raison: string) => { throw new Error(`format « ${format} » impossible avec ${inscrits} inscrits : ${raison}`); };
  if (inscrits < 3) refus("3 inscrits au minimum");
  if (inscrits >= 33 && format !== "elimination") refus("élimination directe obligatoire à partir de 33");
  if (format === "elimination" && inscrits < 8) refus("élimination directe possible à partir de 8");
  if (format === "poule-unique" && inscrits > 7) refus("poule unique de 7 au plus");
  if (format === "poules" && nombrePoules(inscrits) > 10) refus("10 poules au plus");
}

/** nombre de poules du format « poules » : une seule jusqu'à 5 inscrits, puis des poules de 4 complétées par des poules de 3 */
export const nombrePoules = (inscrits: number): number => (inscrits <= 5 ? 1 : Math.ceil(inscrits / 4));

export interface ConfigTableau {
  nom: string;
  discipline: Discipline;
  genre: Genre;
  /** séries admises, par exemple ["D7", "D8"] */
  series: Classement[];
  /** nombre d'inscrits (joueurs en simple, paires en double), joueur compris */
  inscrits: number;
  format: FormatTableau;
  competition: TypeCompetition;
  /** 1 : tout le même jour ; 2 : poules le premier jour, sortie de poule le lendemain */
  jours: 1 | 2;
}

/** un joueur (simple) ou une paire (double, mixte) inscrit au tableau */
export interface Participant {
  id: number;
  noms: string[];
  /** cotes officielles avant le tournoi (une par joueur) */
  cotes: number[];
  /** cote de niveau réelle (moyenne pour une paire) ; pour le joueur, recalculée à chaque match */
  niveau: number;
  /** forme du jour d'un adversaire, en points de cote */
  formeDuJour: number;
  joueur: boolean;
  /** sigle du club de chaque joueur (GAB38 pour le joueur et son partenaire) */
  clubs: string[];
  /** numéro de tête de série, pour les mieux classés du tableau */
  tete?: number;
  /** tête de série au tableau final : celle de sa poule, que le premier de la poule reprend (le second la perd) */
  teteTableau?: number;
}

export interface JoueurInscrit {
  nom: string;
  attributs: Attributs;
  genre: Genre;
  /** état de forme le matin du premier jour */
  forme: EtatForme;
  /** cote officielle du joueur dans la discipline */
  cote: number;
  /** partenaire en double et en mixte */
  partenaire?: { nom: string; cote: number; niveau: number };
  /** sigle du club du joueur */
  club?: string;
  /** synergie de la paire en double et en mixte, en points de cote (habitude de jouer ensemble) */
  synergie?: number;
  /** bonus (ou malus) de niveau pour certains de ses matchs, par rang (0 = son premier match) : journées commencées avant le point par point */
  bonusMatchs?: Record<number, number>;
  /** ses matchs déjà joués point par point, par rang : les sets, ses points d'abord */
  matchsJoues?: Record<number, [number, number][]>;
  /** l'énergie mise dans ses matchs déjà joués, par rang (1 : normal) : ce qu'ils lui ont coûté en fatigue */
  efforts?: Record<number, number>;
  /** sang-froid, expérience et domicile : la pression des matchs qui comptent (voir stress.ts) */
  mental?: Mental;
  /** talents : part de fatigue en moins entre deux matchs, points de cote face à mieux classé */
  atouts?: { recuperation: number; outsider: number };
  /** forme des adversaires à cette date (tout le monde reprend en septembre) : la sienne se compare à elle */
  formeReference?: number;
  /** ajustement de niveau pour toute la journée (un verre la veille…), en points de cote */
  ajustementJour?: number;
}

export interface SetJoue { a: number; b: number }

export interface MatchJoue {
  tour: string;
  /** tour de poule (1, 2, 3…), pour les matchs de poule */
  ronde?: number;
  /** 0 = premier jour */
  jour: number;
  a: Participant;
  b: Participant;
  vainqueur: "a" | "b";
  sets: SetJoue[];
  /** minutes */
  duree: number;
  /** probabilité que A gagne, au moment du match */
  probaA: number;
  /** pour les matchs du joueur : sa forme au moment du match et les points de cote du match */
  formeJoueur?: number;
  /** effet du stress sur le niveau du joueur pendant ce match, en points de cote */
  stress?: number;
  pointsJoueur?: number;
  /** l'énergie que le joueur y a mise, si ce n'est pas un match normal (1) */
  effort?: number;
}

export interface ResultatTournoi {
  config: ConfigTableau;
  participants: Participant[];
  poules: Participant[][];
  matchs: MatchJoue[];
  /** place du joueur parmi les têtes de série (1 = meilleure cote du tableau) */
  teteDeSerie: number;
  /** stade atteint par le joueur : « poule », « quart de finale »…, ou « vainqueur » */
  stade: string;
  vainqueur: Participant;
  victoires: number;
  defaites: number;
  /** total des points de cote du tournoi pour le joueur */
  pointsCote: number;
  coteAvant: number;
  coteApres: number;
  /** charge physique (UA) du joueur pour chaque jour du tournoi */
  chargesParJour: number[];
}

// ---------------------------------------------------------------- inscrits

export const PRENOMS_H = ["Lucas", "Hugo", "Théo", "Nathan", "Louis", "Arthur", "Jules", "Mathis", "Tom", "Enzo", "Maxime", "Antoine",
  "Paul", "Romain", "Quentin", "Julien", "Thomas", "Alexandre", "Baptiste", "Clément", "Victor", "Adrien", "Bastien", "Florian"];
export const PRENOMS_F = ["Emma", "Léa", "Chloé", "Manon", "Camille", "Inès", "Jade", "Louise", "Sarah", "Clara", "Lucie", "Julie",
  "Marie", "Pauline", "Laura", "Océane", "Anaïs", "Margaux", "Charlotte", "Elise", "Mathilde", "Zoé", "Lisa", "Noémie"];
export const NOMS = ["Martin", "Bernard", "Dubois", "Durand", "Lefèvre", "Moreau", "Laurent", "Simon", "Michel", "Garcia", "David",
  "Bertrand", "Roux", "Vincent", "Fournier", "Morel", "Girard", "André", "Mercier", "Blanc", "Guérin", "Boyer", "Garnier",
  "Chevalier", "Faure", "Robin", "Clément", "Gauthier", "Perrin", "Morin", "Masson", "Henry", "Rousseau", "Mathieu"];

/** départements de la ligue Auvergne-Rhône-Alpes */
export const DEPARTEMENTS_AURA = ["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"] as const;

/** sigle de club fictif : quelques lettres et le numéro du département (38, 73, 74, 69, 26, 42, 05) */
export function sigleClub(h: Hasard, departement?: string): string {
  const lettres = "ABCDEFGHJLMNOPRSTUV";
  const n = entier(h, 2, 3);
  let sigle = "";
  for (let i = 0; i < n; i++) sigle += lettres[entier(h, 0, lettres.length - 1)];
  return `${sigle}B${departement ?? choisir(h, ["38", "38", "38", "73", "74", "69", "26", "42", "05"])}`;
}

/** écart type entre cote officielle et niveau réel des adversaires (sous-cotés, sur-cotés) */
const ECART_NIVEAU = 120;
/** écart type de la forme du jour des adversaires, en points de cote */
const ECART_FORME_DU_JOUR = 50;

const sexe = (g: Genre) => (g === "homme" ? "H" : "F");

/** cote officielle tirée au hasard dans une série (entre son seuil et celui de la série au-dessus) */
export function coteDansSerie(h: Hasard, serie: Classement, genre: Genre, d: Discipline): number {
  const seuils = SEUILS_COTE[sexe(genre)][d];
  const bas = serie === "NC" ? COTE_MIN : seuils[serie];
  const iSuivante = CLASSEMENTS.indexOf(serie) + 1;
  const haut = iSuivante < CLASSEMENTS.length ? seuils[CLASSEMENTS[iSuivante] as Exclude<Classement, "NC">] : bas + 400;
  return entier(h, bas, Math.max(bas, haut - 1));
}

/**
 * part de chaque série parmi les compétiteurs (annexe 03.06.A01 § 4.1),
 * adoucie par une racine carrée : les tournois attirent un peu plus les
 * joueurs des séries hautes que leur poids dans la population
 */
const PART_SERIE: Record<Classement, number> = {
  N1: 0.2, N2: 0.4, N3: 0.8, R4: 1.0, R5: 1.6, R6: 2.6, D7: 3.4, D8: 5.5, D9: 14.5, P10: 15, P11: 25, P12: 30, NC: 30,
};

function tirerSerie(h: Hasard, series: readonly Classement[]): Classement {
  const poids = series.map(s => Math.sqrt(PART_SERIE[s]));
  let x = h.suivant() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < series.length; i++) { x -= poids[i]; if (x < 0) return series[i]; }
  return series[series.length - 1];
}

/** prénom et nom tirés au hasard */
export const nomAleatoire = (h: Hasard, genre: Genre): string =>
  `${choisir(h, genre === "homme" ? PRENOMS_H : PRENOMS_F)} ${choisir(h, NOMS)}`;

/** un adversaire avant le tournoi : noms, cotes officielles, niveau réel (moyenne pour une paire) */
export interface Inscrit {
  noms: string[];
  cotes: number[];
  niveau: number;
  clubs: string[];
}

/** un inscrit (joueur ou paire) d'une série tirée parmi `series`, selon leur poids dans la population */
export function genererInscrit(h: Hasard, discipline: Discipline, genre: Genre, series: readonly Classement[], departements?: readonly string[]): Inscrit {
  const nb = discipline === "simple" ? 1 : 2;
  const genres: Genre[] = discipline === "mixte" ? ["homme", "femme"] : [genre, genre];
  const serie = tirerSerie(h, series);
  const noms: string[] = [], cotes: number[] = [], niveaux: number[] = [];
  // une paire vient le plus souvent du même club
  // un circuit jeunes départemental ou régional ne réunit que les clubs de son territoire
  const tirerClub = () => sigleClub(h, departements?.length ? choisir(h, departements) : undefined);
  const club = tirerClub();
  const clubs = Array.from({ length: nb }, (_, i) => (i > 0 && h.suivant() < 0.3 ? tirerClub() : club));
  for (let i = 0; i < nb; i++) {
    const g = genres[i];
    noms.push(`${choisir(h, g === "homme" ? PRENOMS_H : PRENOMS_F)} ${choisir(h, NOMS)}`);
    const cote = coteDansSerie(h, serie, g, discipline);
    cotes.push(cote);
    niveaux.push(Math.max(COTE_MIN, cote + gaussienne(h, 0, ECART_NIVEAU)));
  }
  return { noms, cotes, niveau: niveaux.reduce((a, b) => a + b, 0) / nb, clubs };
}

/** adversaires déjà rencontrés par les joueurs du club, par discipline */
export type Reservoir = Partial<Record<Discipline, readonly AdversaireConnu[]>>;
/**
 * part des inscrits qui sont de vrais joueurs (base régionale, adversaires du club) : tous dans la région,
 * où la base couvre tout le monde ; hors de la région, la plupart des inscrits sont des locaux qu'elle ne connaît pas
 */
export const PART_ADVERSAIRES_CONNUS = { region: 1, horsRegion: 0.3 };

/** où se situe un tournoi pour le tirage de ses inscrits : l'attrait pour chaque club, et s'il est hors de la région */
export interface GeoTournoi {
  attrait: (club: string) => number;
  horsRegion: boolean;
}

/** club d'un adversaire connu : toujours le même pour un même nom (le vrai club n'est pas encore importé) */
const clubDe = (nom: string) => sigleClub(creerHasard(Math.floor(aleaDeCle(`club|${nom}`) * 4294967296)));

/**
 * un adversaire connu d'une série tirée parmi `series`, de préférence parmi
 * ceux que le club rencontre souvent ; null si aucun ne convient
 */
/** départements proches de Grenoble : leurs joueurs reviennent souvent dans les tournois du coin */
const PROCHES = new Set(["38", "73", "74", "26", "69"]);
const departementDe = (club: string) => club.match(/(\d{2})$/)?.[1];

/** la réserve rangée par série, pour une discipline et un genre (calculé une fois par réserve : elle compte des milliers de joueurs) */
const RANGEMENTS = new WeakMap<readonly AdversaireConnu[], Map<string, Map<Classement, AdversaireConnu[]>>>();
function rangesParSerie(connus: readonly AdversaireConnu[], discipline: Discipline, genre: Genre): Map<Classement, AdversaireConnu[]> {
  let parCle = RANGEMENTS.get(connus);
  if (!parCle) RANGEMENTS.set(connus, (parCle = new Map()));
  const cle = `${discipline}|${genre}`;
  let ranges = parCle.get(cle);
  if (!ranges) {
    ranges = new Map();
    const genreSerie = discipline === "mixte" ? "homme" : genre;
    for (const a of connus) {
      if (discipline !== "mixte" && !a.genres.every(g => g === genre)) continue;
      // une paire : la règle du +1000 (RGC 3.2.1.5) écarte les paires trop déséquilibrées, et elle joue dans la série de son meilleur joueur
      const bas = Math.min(...a.cotes), haut = Math.max(...a.cotes);
      if (a.cotes.length === 2 && bas < 1800 && haut - bas > 1000) continue;
      const serie = a.cotes.length === 2
        ? [0, 1].map(i => classementDeCote(a.cotes[i], a.genres[i] ?? genreSerie, discipline)).sort((x, y) => rangClassement(y) - rangClassement(x))[0]
        : classementDeCote(moyenneCotes(a.cotes), genreSerie, discipline);
      const liste = ranges.get(serie);
      if (liste) liste.push(a); else ranges.set(serie, [a]);
    }
    parCle.set(cle, ranges);
  }
  return ranges;
}

/** un adversaire d'un club proche de Grenoble */
const estLocal = (a: AdversaireConnu) => (a.clubs ?? []).some(c => PROCHES.has(departementDe(c) ?? ""));

function tirerConnu(
  h: Hasard, connus: readonly AdversaireConnu[], discipline: Discipline, genre: Genre, series: readonly Classement[], pris: Set<string>,
  distance = 0, attrait?: (club: string) => number,
): Inscrit | null {
  // une série tirée selon son poids ; si personne n'y est disponible, une autre série admise où il reste quelqu'un
  const ranges = rangesParSerie(connus, discipline, genre);
  const libres = (s: Classement) => ranges.get(s)?.filter(a => !a.noms.some(n => pris.has(n))) ?? [];
  let candidats = libres(tirerSerie(h, series));
  if (!candidats.length) {
    const restantes = series.filter(s => libres(s).length);
    if (!restantes.length) return null;
    candidats = libres(tirerSerie(h, restantes));
  }
  // chacun vient d'autant plus volontiers que son club est proche du lieu du tournoi (sans lieu : selon la distance à Grenoble)
  const proximite = (a: AdversaireConnu) => attrait
    ? (a.clubs?.length ? a.clubs.reduce((s, c) => s + attrait(c), 0) / a.clubs.length : attrait(""))
    : !a.clubs ? 1 : distance < 80 ? (estLocal(a) ? 2 : 0.5) : distance > 200 ? (estLocal(a) ? 0.3 : 2) : 1;
  const poids = candidats.map(a => Math.sqrt(a.rencontres) * proximite(a));
  let x = h.suivant() * poids.reduce((a, b) => a + b, 0);
  const a = candidats.find((_, i) => (x -= poids[i]) < 0) ?? candidats[candidats.length - 1];
  for (const n of a.noms) pris.add(n);
  const niveaux = a.cotes.map(c => Math.max(COTE_MIN, c + gaussienne(h, 0, ECART_NIVEAU)));
  return { noms: [...a.noms], cotes: [...a.cotes], niveau: moyenneCotes(niveaux), clubs: a.noms.map((n, i) => a.clubs?.[i] || clubDe(n)) };
}

const enParticipant = (h: Hasard, x: Inscrit, id: number): Participant =>
  ({ id, ...x, formeDuJour: gaussienne(h, 0, ECART_FORME_DU_JOUR), joueur: false });

const moyenneCotes = (cotes: readonly number[]) => cotes.reduce((a, b) => a + b, 0) / cotes.length;

/** un tableau composé par l'organisateur : son nom (séries de ses inscrits) et ses adversaires pour le joueur */
export interface TableauCompose {
  nom: string;
  adversaires: Inscrit[];
}

/** nombre d'inscrits visé par tableau */
const TAILLE_TABLEAU = 12;
/** taille minimale d'un tableau (deux poules) */
const TAILLE_MIN_TABLEAU = 8;
/** écart de cote au-delà duquel l'organisateur scinde un tableau trop hétérogène */
const ECART_MAX_TABLEAU = 450;
/** classements voisins au plus d'écart dans un tableau (D9/D7 passe, D9/R6 non), et la taille minimale pour y arriver */
const ETENDUE_MAX_TABLEAU = 2;
const TAILLE_MIN_RESSERREE = 4;

/** bornes de tableaux de tailles équilibrées pour `n` inscrits rangés par cote */
const bornesTableaux = (n: number, k: number) => Array.from({ length: k + 1 }, (_, i) => Math.round((i * n) / k));

/**
 * décale chaque limite entre deux tableaux de 3 places au plus, vers l'endroit où les classements
 * décrochent (`rangs` : rang de classement de chaque inscrit, du plus fort au plus faible), sans
 * descendre sous `taille` inscrits : l'organisateur coupe entre deux niveaux, pas au milieu d'un
 */
function bornesAuxDecrochages(bornes: number[], rangs: readonly number[], taille: number): number[] {
  const b = [...bornes];
  const etendue = (debut: number, fin: number) => rangs[debut] - rangs[fin - 1];
  for (let i = 1; i < b.length - 1; i++) {
    let meilleure = b[i], score = Infinity;
    for (let d = -3; d <= 3; d++) {
      const x = bornes[i] + d;
      if (x - b[i - 1] < taille || b[i + 1] - x < taille) continue;
      const s = Math.max(etendue(b[i - 1], x), etendue(x, b[i + 1])) * 10 + Math.abs(d);
      if (s < score) { score = s; meilleure = x; }
    }
    b[i] = meilleure;
  }
  return b;
}

/**
 * nombre de tableaux : une douzaine d'inscrits par tableau, mais l'organisateur
 * en ajoute tant qu'un tableau mélange des niveaux trop éloignés (plus de 450
 * points d'écart), sans descendre sous 8 inscrits par tableau
 */
/** tailles de tableau visées : une douzaine en tournoi, des poules de 4 ou 5 en soirée */
export interface TaillesTableau { cible: number; min: number }
export const TAILLES_SOIREE: TaillesTableau = { cible: 5, min: 4 };

export function nombreDeTableaux(cotesTriees: readonly number[], tailles: TaillesTableau = { cible: TAILLE_TABLEAU, min: TAILLE_MIN_TABLEAU }): number {
  const n = cotesTriees.length;
  const max = Math.max(1, Math.floor(n / tailles.min));
  let k = Math.min(max, Math.max(1, Math.round(n / tailles.cible)));
  const ecartMax = (k: number) => {
    const b = bornesTableaux(n, k);
    return Math.max(...b.slice(0, -1).map((debut, i) => cotesTriees[debut] - cotesTriees[b[i + 1] - 1]));
  };
  while (k < max && ecartMax(k) > ECART_MAX_TABLEAU) k++;
  return k;
}

/**
 * compose les tableaux d'une discipline : tous les inscrits du tournoi sont
 * rangés par cote (moyenne pour une paire) puis répartis en tableaux de
 * niveau homogènes (voir nombreDeTableaux). Renvoie le tableau où tombe le joueur.
 */
export function composerTableau(
  h: Hasard, discipline: Discipline, genre: Genre, series: readonly Classement[], inscrits: number, cotesJoueur: readonly number[],
  reservoir?: Reservoir, exclus: readonly string[] = [], tailles?: TaillesTableau, distance = 0, departements?: readonly string[],
  /** inscrits imposés : les membres du club du joueur venus au même tournoi */
  imposes: readonly Inscrit[] = [],
  /** lieu du tournoi : attrait pour les joueurs de chaque club, et s'il est hors de la région (sans : selon la distance à Grenoble) */
  geo?: GeoTournoi,
): TableauCompose & { nombreTableaux: number; numero: number; teteDeSerie: number } {
  // une partie des inscrits sont des adversaires que le club croise vraiment en tournoi
  const connus = reservoir?.[discipline] ?? [];
  const pris = new Set<string>([...exclus, ...imposes.flatMap(x => x.noms)]);
  const venus = imposes.slice(0, Math.max(0, inscrits - 1));
  const autres = [...venus, ...Array.from({ length: Math.max(0, inscrits - 1 - venus.length) }, () =>
    (connus.length && h.suivant() < ((geo ? geo.horsRegion : distance > 200) ? PART_ADVERSAIRES_CONNUS.horsRegion : PART_ADVERSAIRES_CONNUS.region)
      ? tirerConnu(h, connus, discipline, genre, series, pris, distance, geo?.attrait) : null)
    ?? genererInscrit(h, discipline, genre, series, departements))];
  const tous: (Inscrit | null)[] = [...autres, null];  // null = le joueur
  const cote = (x: Inscrit | null) => moyenneCotes(x ? x.cotes : cotesJoueur);
  tous.sort((a, b) => cote(b) - cote(a));
  const classementDe = (x: Inscrit | null) => classementDeCote(cote(x), discipline === "mixte" ? "homme" : genre, discipline);
  // l'organisateur ne mélange pas plus de trois classements voisins dans un tableau (pas de « R4/P10 ») :
  // il ouvre des tableaux plus petits, jusqu'à une poule unique de 4
  const rangs = tous.map(x => CLASSEMENTS.indexOf(classementDe(x)));
  const etendue = (b: number[]) => Math.max(...b.slice(0, -1).map((debut, i) => rangs[debut] - rangs[b[i + 1] - 1]));
  const decoupe = (k: number) => bornesAuxDecrochages(bornesTableaux(inscrits, k), rangs, Math.min(TAILLE_MIN_RESSERREE, tailles?.min ?? TAILLE_MIN_RESSERREE));
  let nombreTableaux = nombreDeTableaux(tous.map(cote), tailles);
  while (etendue(decoupe(nombreTableaux)) > ETENDUE_MAX_TABLEAU && Math.floor(inscrits / (nombreTableaux + 1)) >= TAILLE_MIN_RESSERREE) nombreTableaux++;
  const rang = tous.indexOf(null);
  // tableaux de tailles à peu près équilibrées, du plus fort au plus faible, coupés là où le niveau décroche
  const bornes = decoupe(nombreTableaux);
  const numero = bornes.findIndex((b, i) => rang >= b && rang < bornes[i + 1]);
  const membres = tous.slice(bornes[numero], bornes[numero + 1]);
  const fort = classementDe(membres[0]), faible = classementDe(membres[membres.length - 1]);
  return {
    nom: fort === faible ? fort : `${faible}/${fort}`,
    adversaires: membres.filter((x): x is Inscrit => x !== null),
    nombreTableaux, numero: numero + 1, teteDeSerie: rang - bornes[numero] + 1,
  };
}

const coteOfficielle = (p: Participant) => moyenneCotes(p.cotes);

// ---------------------------------------------------------------- score

/** probabilité de gagner un set telle que la probabilité de gagner le match en 2 sets gagnants soit `p` */
function probaSet(p: number): number {
  let bas = 0, haut = 1;
  for (let i = 0; i < 40; i++) {
    const m = (bas + haut) / 2;
    if (m * m * (3 - 2 * m) < p) bas = m; else haut = m;
  }
  return (bas + haut) / 2;
}

/** score d'un set (en 15 points) ; plus le set est déséquilibré, moins le perdant marque */
function scoreSet(h: Hasard, ps: number): [number, number] {
  // sets en 15 points : à 14-14, il faut 2 points d'écart, et point décisif à 20-20
  const perdant = Math.max(0, Math.round(gaussienne(h, 12.9 - 18 * Math.abs(ps - 0.5), 2.2)));
  if (perdant <= 13) return [15, perdant];
  if (perdant >= 20) return [21, 20];
  return [perdant + 2, perdant];
}

/** déroulé d'un match ; `p` = probabilité que A gagne */
export function tirerMatch(h: Hasard, p: number): { vainqueur: "a" | "b"; sets: SetJoue[] } {
  const ps = probaSet(p);
  const sets: SetJoue[] = [];
  let a = 0, b = 0;
  while (a < 2 && b < 2) {
    const [g, perd] = scoreSet(h, ps);
    if (h.suivant() < ps) { sets.push({ a: g, b: perd }); a++; } else { sets.push({ a: perd, b: g }); b++; }
  }
  return { vainqueur: a === 2 ? "a" : "b", sets };
}

/** secondes par point joué, pauses comprises (un 15-11 15-11 dure moins d'une demi-heure) */
export const SECONDES_PAR_POINT = 32;
export const INTENSITE_MATCH = 8;

// ---------------------------------------------------------------- tableau

/** ordre des têtes de série dans un tableau de taille puissance de 2 : 1, 8, 4, 5, 2, 7, 3, 6… */
function ordreTableau(taille: number): number[] {
  let o = [1];
  while (o.length < taille) {
    const m = o.length * 2;
    o = o.flatMap(s => [s, m + 1 - s]);
  }
  return o;
}

const nomTour = (restants: number) =>
  restants === 2 ? "finale" : restants === 4 ? "demi-finale" : restants === 8 ? "quart de finale"
    : restants === 16 ? "huitième de finale" : `tour de ${restants}`;

interface Contexte {
  h: Hasard;
  cfg: ConfigTableau;
  joueur: JoueurInscrit;
  matchs: MatchJoue[];
  jour: number;
  etatDuJour: EtatForme;
  chargeDuJour: number;
  chargesParJour: number[];
}

/** facteur de fatigue entre deux matchs de la même journée selon la récupération (50 → 1 ; 80 → 0,7) */
export const facteurRecuperation = (recuperation: number) => Math.max(0.6, Math.min(1.3, 1.5 - recuperation / 100));

function passerAuJour(ctx: Contexte, jour: number) {
  while (ctx.jour < jour) {
    ctx.chargesParJour.push(ctx.chargeDuJour);
    ctx.etatDuJour = avancerJour(ctx.etatDuJour, ctx.chargeDuJour);
    ctx.chargeDuJour = 0;
    ctx.jour++;
  }
}

/** un match déjà joué par le joueur, remis dans le sens du tableau */
function matchImpose(joue: [number, number][], joueurEnA: boolean): { vainqueur: "a" | "b"; sets: SetJoue[] } {
  const gagne = joue.filter(([moi, eux]) => moi > eux).length === 2;
  return { vainqueur: gagne === joueurEnA ? "a" : "b", sets: joue.map(([moi, eux]) => (joueurEnA ? { a: moi, b: eux } : { a: eux, b: moi })) };
}

function jouer(ctx: Contexte, tour: string, a: Participant, b: Participant): MatchJoue {
  const { cfg, joueur } = ctx;
  let formeJoueur: number | undefined;
  let stress: number | undefined;
  const niveauDe = (p: Participant) => {
    if (!p.joueur) return p.niveau + p.formeDuJour;
    const fatigue = ctx.chargeDuJour * facteurRecuperation(joueur.attributs.recuperation) * (1 - (joueur.atouts?.recuperation ?? 0));
    formeJoueur = lireForme(ajouterCharge(ctx.etatDuJour, fatigue)).forme;
    const moi = niveauJoueur(joueur.attributs, joueur.genre, formeJoueur, joueur.formeReference)[cfg.discipline].cote + (coteOfficielle(p === a ? b : a) > coteOfficielle(p) ? joueur.atouts?.outsider ?? 0 : 0);
    const bonus = joueur.bonusMatchs?.[ctx.matchs.filter(m => m.a.joueur || m.b.joueur).length] ?? 0;
    stress = joueur.mental ? effetStress(joueur.mental, pressionDuTour(tour)) : undefined;
    return (joueur.partenaire ? (moi + joueur.partenaire.niveau) / 2 + (joueur.synergie ?? 0) : moi) + bonus + (stress ?? 0) + (joueur.ajustementJour ?? 0);
  };
  const probaA = probaVictoire(niveauDe(a), niveauDe(b), cfg.discipline);
  const rang = ctx.matchs.filter(m => m.a.joueur || m.b.joueur).length;
  const joue = a.joueur || b.joueur ? joueur.matchsJoues?.[rang] : undefined;
  const { vainqueur, sets } = joue ? matchImpose(joue, a.joueur) : tirerMatch(ctx.h, probaA);
  const points = sets.reduce((s, x) => s + x.a + x.b, 0);
  const duree = (points * SECONDES_PAR_POINT) / 60;
  const match: MatchJoue = { tour, jour: ctx.jour, a, b, vainqueur, sets, duree, probaA };
  const camp = a.joueur ? "a" : b.joueur ? "b" : null;
  if (camp) {
    const moi = camp === "a" ? a : b, adv = camp === "a" ? b : a;
    const victoire = vainqueur === camp;
    const e = COEFFICIENTS_COMPETITION[cfg.competition];
    match.pointsJoueur = cfg.discipline === "simple"
      ? pointsMatchSimple(moi.cotes[0], adv.cotes[0], victoire, e)
      : pointsMatchDouble([moi.cotes[0], moi.cotes[1]], [adv.cotes[0], adv.cotes[1]], victoire, e)[0];
    match.formeJoueur = formeJoueur;
    if (stress) match.stress = stress;
    const effort = joueur.efforts?.[rang] ?? 1;
    if (effort !== 1) match.effort = effort;
    ctx.chargeDuJour += duree * INTENSITE_MATCH * effort;
  }
  ctx.matchs.push(match);
  return match;
}

const gagnant = (m: MatchJoue) => (m.vainqueur === "a" ? m.a : m.b);

/**
 * tours d'une poule (méthode du cercle) : chacun joue au plus une fois par
 * tour ; avec un nombre impair de joueurs, l'un d'eux est exempt à chaque tour
 */
function rondesDePoule(poule: Participant[]): [Participant, Participant][][] {
  const liste: (Participant | null)[] = poule.length % 2 ? [...poule, null] : [...poule];
  const n = liste.length;
  const rondes: [Participant, Participant][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const ronde: [Participant, Participant][] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = liste[i], y = liste[n - 1 - i];
      if (x && y) ronde.push([x, y]);
    }
    rondes.push(ronde);
    liste.splice(1, 0, liste.pop()!);  // rotation, le premier reste fixe
  }
  return rondes;
}

/** classement d'une poule : victoires, puis différence de sets, puis différence de points */
function classerPoule(poule: Participant[], matchs: MatchJoue[]): Participant[] {
  const stats = new Map(poule.map(p => [p.id, { v: 0, sets: 0, pts: 0 }]));
  for (const m of matchs) {
    const sa = stats.get(m.a.id)!, sb = stats.get(m.b.id)!;
    (m.vainqueur === "a" ? sa : sb).v++;
    for (const s of m.sets) {
      sa.sets += s.a > s.b ? 1 : -1; sb.sets += s.b > s.a ? 1 : -1;
      sa.pts += s.a - s.b; sb.pts += s.b - s.a;
    }
  }
  const cle = (p: Participant) => { const s = stats.get(p.id)!; return [s.v, s.sets, s.pts, coteOfficielle(p)]; };
  return [...poule].sort((x, y) => {
    const a = cle(x), b = cle(y);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i];
    return 0;
  });
}

/** élimination directe ; `tetes` = participants classés du meilleur au moins bon ; renvoie le vainqueur et le stade du joueur */
function elimination(ctx: Contexte, tetes: Participant[], placement?: (Participant | null)[]): { vainqueur: Participant; stade: string | null } {
  let taille = 1;
  while (taille < tetes.length) taille *= 2;
  let tour: (Participant | null)[] = placement ?? ordreTableau(taille).map(s => tetes[s - 1] ?? null);
  let stade: string | null = null;
  while (tour.length > 1) {
    const nom = nomTour(tour.length);
    const suivant: (Participant | null)[] = [];
    for (let i = 0; i < tour.length; i += 2) {
      const a = tour[i], b = tour[i + 1];
      if (!a || !b) { suivant.push(a ?? b); continue; }  // exempt
      const m = jouer(ctx, nom, a, b);
      const g = gagnant(m);
      if ((a.joueur || b.joueur) && !g.joueur) stade = nom;
      suivant.push(g);
    }
    tour = suivant;
  }
  return { vainqueur: tour[0]!, stade };
}

/**
 * la tête de série telle qu'on l'affiche : 1, 2, puis par groupes 3/4, 5/8…
 * un groupe incomplet (3 poules : pas de « 3/4 ») n'est pas affiché
 */
export function libelleTete(n: number | undefined, nombre: number): string {
  if (!n || nombre < 2) return "";
  if (n <= 2) return String(n);
  let bas = 3, haut = 4;
  while (n > haut) { bas = haut + 1; haut *= 2; }
  return nombre >= haut ? `${bas}/${haut}` : "";
}

/**
 * placement des sortants de poule : les premiers dans l'ordre des têtes de
 * série, les deuxièmes ensuite, en évitant que deux joueurs d'une même poule
 * se retrouvent au premier tour
 */
function placementSortants(premiers: Participant[], seconds: Participant[], pouleDe: Map<number, number>): (Participant | null)[] {
  const tetes = [...premiers, ...seconds.slice().reverse()];
  let taille = 1;
  while (taille < tetes.length) taille *= 2;
  const place = ordreTableau(taille).map(s => tetes[s - 1] ?? null);
  for (let essai = 0; essai < 10; essai++) {
    let conflit = false;
    for (let i = 0; i < place.length; i += 2) {
      const a = place[i], b = place[i + 1];
      if (!a || !b || pouleDe.get(a.id) !== pouleDe.get(b.id)) continue;
      conflit = true;
      // échange le second de ce match avec le second d'un autre match sans créer de nouveau conflit
      const iSecond = seconds.includes(a) ? i : i + 1;
      for (let j = 0; j < place.length; j += 2) {
        if (j === i) continue;
        const jSecond = place[j] && seconds.includes(place[j]!) ? j : place[j + 1] && seconds.includes(place[j + 1]!) ? j + 1 : -1;
        if (jSecond < 0) continue;
        const autrePremier = place[jSecond === j ? j + 1 : j];
        const ok = pouleDe.get(place[jSecond]!.id) !== pouleDe.get(place[iSecond === i ? i + 1 : i]!.id)
          && (!autrePremier || pouleDe.get(place[iSecond]!.id) !== pouleDe.get(autrePremier.id));
        if (ok) { [place[iSecond], place[jSecond]] = [place[jSecond], place[iSecond]]; break; }
      }
    }
    if (!conflit) break;
  }
  return place;
}

/**
 * simule un tableau. Sans `adversaires`, ils sont générés dans les séries de
 * `cfg.series` ; avec, ce sont eux qui jouent (tableau composé par
 * l'organisateur), et le nombre d'inscrits en découle.
 */
export function simulerTableau(h: Hasard, cfg: ConfigTableau, joueur: JoueurInscrit, adversaires?: Inscrit[]): ResultatTournoi {
  const inscrits = adversaires ? adversaires.length + 1 : cfg.inscrits;
  verifierFormat(cfg.format, inscrits);
  const moi: Participant = {
    id: 0,
    noms: joueur.partenaire ? [joueur.nom, joueur.partenaire.nom] : [joueur.nom],
    cotes: joueur.partenaire ? [joueur.cote, joueur.partenaire.cote] : [joueur.cote],
    niveau: 0, formeDuJour: 0, joueur: true,
    clubs: joueur.partenaire ? [joueur.club ?? "GAB38", joueur.club ?? "GAB38"] : [joueur.club ?? "GAB38"],
  };
  const participants = [moi, ...(adversaires ?? Array.from({ length: inscrits - 1 }, () => genererInscrit(h, cfg.discipline, cfg.genre, cfg.series)))
    .map((x, i) => enParticipant(h, x, i + 1))];
  const tetes = [...participants].sort((x, y) => coteOfficielle(y) - coteOfficielle(x));
  const nbTetes = cfg.format === "elimination" ? Math.min(4, Math.floor(inscrits / 4)) : cfg.format === "poule-unique" ? 0 : nombrePoules(inscrits);
  tetes.slice(0, nbTetes > 1 ? nbTetes : 0).forEach((x, i) => { x.tete = i + 1; });
  const ctx: Contexte = {
    h, cfg, joueur, matchs: [], jour: 0, etatDuJour: joueur.forme, chargeDuJour: 0, chargesParJour: [],
  };

  let poules: Participant[][] = [];
  let stade: string;
  let vainqueur: Participant;
  if (cfg.format === "elimination") {
    const r = elimination(ctx, tetes);
    vainqueur = r.vainqueur;
    stade = r.stade ?? "vainqueur";
  } else {
    // poules de 3 ou 4 (ou poule unique), têtes de série réparties en serpentin
    const nbPoules = cfg.format === "poule-unique" ? 1 : nombrePoules(inscrits);
    poules = Array.from({ length: nbPoules }, () => []);
    tetes.forEach((p, i) => {
      const rang = Math.floor(i / nbPoules), pos = i % nbPoules;
      poules[rang % 2 === 0 ? pos : nbPoules - 1 - pos].push(p);
    });
    const rondesParPoule = poules.map(rondesDePoule);
    const matchsParPoule: MatchJoue[][] = poules.map(() => []);
    const nbRondes = Math.max(...rondesParPoule.map(r => r.length));
    for (let r = 0; r < nbRondes; r++)
      rondesParPoule.forEach((rondes, ip) => {
        for (const [x, y] of rondes[r] ?? []) {
          const m = jouer(ctx, `poule ${String.fromCharCode(65 + ip)}`, x, y);
          m.ronde = r + 1;
          matchsParPoule[ip].push(m);
        }
      });
    const classements = poules.map((poule, ip) => classerPoule(poule, matchsParPoule[ip]));
    if (nbPoules === 1) {
      vainqueur = classements[0][0];
      // poule unique (soirée) : pas de « sortie de poule », le rang final
      const rang = classements[0].findIndex(x => x.joueur) + 1;
      stade = rang === 1 ? "vainqueur" : `${rang}e sur ${classements[0].length}`;
    } else {
      passerAuJour(ctx, cfg.jours - 1);
      const pouleDe = new Map(poules.flatMap((p, i) => p.map(x => [x.id, i] as const)));
      const premiers = classements.map(c => c[0]), seconds = classements.map(c => c[1]);
      // la tête de série d'une poule passe à son vainqueur pour le tableau final
      premiers.forEach((x, i) => { const tete = poules[i].find(y => y.tete)?.tete; if (tete) x.teteTableau = tete; });
      const qualifie = [...premiers, ...seconds].includes(moi);
      const r = elimination(ctx, [], placementSortants(premiers, seconds, pouleDe));
      vainqueur = r.vainqueur;
      stade = !qualifie ? "poule" : r.stade ?? "vainqueur";
    }
  }
  ctx.chargesParJour.push(ctx.chargeDuJour);

  const mesMatchs = ctx.matchs.filter(m => m.pointsJoueur != null);
  const pointsCote = mesMatchs.reduce((s, m) => s + m.pointsJoueur!, 0);
  const victoires = mesMatchs.filter(m => gagnant(m).joueur).length;
  return {
    config: cfg, participants, poules, matchs: ctx.matchs, stade, vainqueur, teteDeSerie: tetes.indexOf(moi) + 1,
    victoires, defaites: mesMatchs.length - victoires, pointsCote,
    coteAvant: joueur.cote,
    coteApres: Math.max(COTE_MIN, Math.min(COTE_MAX[joueur.genre][cfg.discipline], joueur.cote + pointsCote)),
    chargesParJour: ctx.chargesParJour,
  };
}
