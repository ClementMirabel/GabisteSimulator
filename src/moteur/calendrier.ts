/**
 * Calendrier d'une saison : week-ends de tournois autour de Grenoble, avec
 * leurs tableaux par séries. Généré une fois au début de la partie, à partir
 * de la graine.
 */
import { rangClassement, type Classement } from "./classements.ts";
import type { TypeCompetition } from "./cote.ts";
import type { Championnat, EtapeJeunes, TournoiEquipesRegional, TournoiRecurrent, TournoiReel, TournoiRegional } from "./donnees.ts";
import { CLASSEMENTS } from "./classements.ts";
import { aleaDeCle } from "./club.ts";
import { choisir, creerHasard, entier, type Hasard } from "./hasard.ts";
import type { FormatEquipe } from "./equipes.ts";
import type { Discipline } from "./niveau.ts";

/**
 * Un tournoi est ouvert à une plage de séries et à certaines disciplines. On
 * s'y inscrit par discipline ; le jour venu, l'organisateur range tous les
 * inscrits par cote et les répartit en tableaux de niveau (voir tableaux.ts).
 */
export interface Tournoi {
  id: string;
  nom: string;
  ville: string;
  /** distance à vol d'oiseau depuis Grenoble, en km */
  distance: number;
  /** coordonnées de la ville (pour la carte) */
  lat?: number;
  lon?: number;
  /** samedi (AAAA-MM-JJ) ; le tournoi dure le samedi et le dimanche */
  date: string;
  competition: TypeCompetition;
  /** séries admises, de la plus faible à la plus forte */
  series: Classement[];
  disciplines: Discipline[];
  /** nombre d'inscrits par discipline (joueurs en simple, paires en double), joueur compris s'il s'inscrit */
  inscrits: Partial<Record<Discipline, number>>;
  /** places par discipline ; un gros tournoi finit complet, les autres gardent de la place */
  capacite: Partial<Record<Discipline, number>>;
  /** gros tournoi : il se remplit à l'approche de la date */
  gros: boolean;
  /** joueurs du club (GAB38) inscrits au tournoi */
  joueursClub: number;
  /** pour un gros tournoi, date à laquelle chaque tableau est complet */
  complet: Partial<Record<Discipline, string>>;
  /** tournoi de soirée : en semaine pendant les vacances, une discipline, poules de 4 ou 5 */
  soiree?: boolean;
  /** règlement particulier : écart maximal de classement entre les deux joueurs d'une paire (en séries) */
  ecartMaxPaire?: number;
  /** tournoi jeunes : son circuit (départemental, régional, national) */
  jeunes?: "TDJ" | "Promo" | "CDJ" | "TRJ" | "CEJ" | "France" | "autre";
  /** organisé par le GAB : le joueur y est à domicile */
  gab?: boolean;
  /** tournoi d'une journée : tous les tableaux le samedi (0) ou le dimanche (1) */
  unJour?: 0 | 1;
  /** jours entre la clôture des inscriptions et le tournoi, quand l'organisateur l'annonce (sinon CLOTURE_INSCRIPTIONS) */
  clotureJours?: number;
  /** réservé aux vétérans (35 ans et plus) */
  veterans?: boolean;
  /** tournoi par équipes (une journée, le samedi) : format des équipes et nombre d'équipes ; pas de tableau individuel */
  parEquipes?: { format: FormatEquipe; equipes: number };
  /** jour de chaque discipline après le samedi, quand le tournoi déborde du week-end (un mixte le lundi de Pentecôte) */
  joursTableaux?: Partial<Record<Discipline, number>>;
}

/** les inscriptions ouvrent 3 mois avant le tournoi et ferment 10 jours avant */
export const OUVERTURE_INSCRIPTIONS = 91;
export const CLOTURE_INSCRIPTIONS = 10;
export const ouvertureInscriptions = (t: Tournoi) => plusJours(t.date, -OUVERTURE_INSCRIPTIONS);
export const clotureInscriptions = (t: Tournoi) => plusJours(t.date, -(t.clotureJours ?? CLOTURE_INSCRIPTIONS));

/**
 * jour où se joue chaque discipline (0 = samedi, 1 = dimanche) : avec les
 * trois disciplines, simple et mixte le samedi, double le dimanche ; avec
 * double et mixte, double le samedi et mixte le dimanche ; avec simple et
 * double, simple le samedi et double le dimanche
 */
export function jourDuTableau(t: Tournoi, d: Discipline): number {
  if (t.soiree) return 0;
  if (t.joursTableaux?.[d] != null) return t.joursTableaux[d]!;
  if (t.unJour != null) return t.unJour;
  if (d === "double") return t.disciplines.includes("simple") ? 1 : 0;
  if (d === "mixte") return t.disciplines.includes("simple") && !t.disciplines.includes("double") ? 1
    : t.disciplines.includes("simple") ? 0 : 1;
  return 0;
}

/** date où se joue une discipline d'un tournoi */
export const dateDuTableau = (t: Tournoi, d: Discipline) => plusJours(t.date, jourDuTableau(t, d));

export const DEBUT_SAISON = "2026-09-01";
export const FIN_SAISON = "2027-06-30";
export const TREVE = { debut: "2026-12-19", fin: "2027-01-03" };

/** regroupements de séries habituels des tableaux de tournoi */
export const GROUPES_SERIES: readonly Classement[][] = [
  ["NC", "P12", "P11", "P10"], ["D9", "D8"], ["D7", "R6"], ["R5", "R4"], ["N3", "N2", "N1"],
];

/** villes qui organisent des tournois, avec leurs coordonnées (pour la distance et la carte) */
export const VILLES: readonly { nom: string; lat: number; lon: number }[] = [
  { nom: "Grenoble", lat: 45.188, lon: 5.724 }, { nom: "Échirolles", lat: 45.145, lon: 5.716 },
  { nom: "Meylan", lat: 45.209, lon: 5.780 }, { nom: "Saint-Égrève", lat: 45.233, lon: 5.683 },
  { nom: "Fontaine", lat: 45.193, lon: 5.686 }, { nom: "Seyssinet-Pariset", lat: 45.178, lon: 5.693 },
  { nom: "Sassenage", lat: 45.205, lon: 5.663 }, { nom: "Eybens", lat: 45.148, lon: 5.750 },
  { nom: "Le Pont-de-Claix", lat: 45.123, lon: 5.698 }, { nom: "Vizille", lat: 45.078, lon: 5.771 },
  { nom: "Crolles", lat: 45.284, lon: 5.884 }, { nom: "Le Touvet", lat: 45.358, lon: 5.950 },
  { nom: "Voiron", lat: 45.364, lon: 5.589 }, { nom: "Saint-Marcellin", lat: 45.152, lon: 5.320 },
  { nom: "La Tour-du-Pin", lat: 45.566, lon: 5.444 }, { nom: "Bourgoin-Jallieu", lat: 45.586, lon: 5.274 },
  { nom: "Villefontaine", lat: 45.613, lon: 5.150 }, { nom: "Morestel", lat: 45.679, lon: 5.469 },
  { nom: "Vienne", lat: 45.525, lon: 4.874 }, { nom: "Lyon", lat: 45.764, lon: 4.836 },
  { nom: "Rive-de-Gier", lat: 45.529, lon: 4.618 }, { nom: "Saint-Étienne", lat: 45.439, lon: 4.387 },
  { nom: "Romans-sur-Isère", lat: 45.043, lon: 5.051 }, { nom: "Bourg-de-Péage", lat: 45.037, lon: 5.053 },
  { nom: "Valence", lat: 44.933, lon: 4.892 }, { nom: "Loriol-sur-Drôme", lat: 44.749, lon: 4.822 },
  { nom: "Chambéry", lat: 45.564, lon: 5.918 }, { nom: "Aix-les-Bains", lat: 45.688, lon: 5.915 },
  { nom: "Yenne", lat: 45.704, lon: 5.758 }, { nom: "Albertville", lat: 45.676, lon: 6.392 },
  { nom: "Annecy", lat: 45.899, lon: 6.129 }, { nom: "Gap", lat: 44.559, lon: 6.079 },
];

export const GRENOBLE = VILLES[0];

/** distance à vol d'oiseau entre deux points, en km */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}

export const plusJours = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** 0 = dimanche … 6 = samedi */
export const jourSemaine = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();

/**
 * saisons suivantes : les dates de la saison 2026-2027 décalées de 364 jours
 * par saison (52 semaines), pour que les samedis restent des samedis
 */
export const DECALAGE_SAISON = 364;
export const dateDeSaison = (iso: string, saison: number) => plusJours(iso, DECALAGE_SAISON * saison);
export const debutSaison = (saison = 0) => dateDeSaison(DEBUT_SAISON, saison);
export const finSaison = (saison = 0) => dateDeSaison(FIN_SAISON, saison);
/** saison à laquelle appartient une date (l'été compte avec la saison qui s'achève) */
export const saisonDe = (iso: string) =>
  Math.max(0, Math.floor((new Date(iso + "T00:00:00Z").getTime() - new Date(DEBUT_SAISON + "T00:00:00Z").getTime()) / 86400000 / DECALAGE_SAISON));
export const libelleSaison = (saison = 0) => `${2026 + saison}-${2027 + saison}`;
export const enTreve = (d: string) => {
  const s = saisonDe(d);
  return d >= dateDeSaison(TREVE.debut, s) && d <= dateDeSaison(TREVE.fin, s);
};

/** les samedis de la saison, hors trêve */
export function samedisDeLaSaison(saison = 0): string[] {
  const res: string[] = [];
  let d = debutSaison(saison);
  while (jourSemaine(d) !== 6) d = plusJours(d, 1);
  for (; d <= finSaison(saison); d = plusJours(d, 7)) if (!enTreve(d) && !enTreve(plusJours(d, 1))) res.push(d);
  return res;
}

/** « de Voiron », « d’Annecy », « du Pont-de-Claix » */
export function deVille(ville: string): string {
  if (ville.startsWith("Le ")) return `du ${ville.slice(3)}`;
  if (ville.startsWith("La ")) return `de la ${ville.slice(3)}`;
  if (ville.startsWith("Les ")) return `des ${ville.slice(4)}`;
  return `${/^[AEIOUYÉÈ]/i.test(ville) ? "d’" : "de "}${ville}`;
}

/** « Tournoi de Voiron », « Tournoi d’Annecy », « Tournoi du Pont-de-Claix » */
export const nomTournoi = (ville: string): string => `Tournoi ${deVille(ville)}`;

/** noms de saison, selon le mois du tournoi */
const NOMS_DE_SAISON: Record<number, string[]> = {
  9: ["Tournoi de la Rentrée"], 10: ["Tournoi d’Automne", "Tournoi des Feuilles Mortes"], 11: ["Tournoi d’Automne", "Tournoi du Beaujolais"],
  12: ["Tournoi de Noël", "Tournoi des Lumières"], 1: ["Tournoi de l’Épiphanie", "Tournoi de la Galette", "Tournoi des Bonnes Résolutions"],
  2: ["Tournoi de la Chandeleur", "Tournoi d’Hiver"], 3: ["Tournoi du Printemps"], 4: ["Tournoi de Pâques", "Tournoi du Printemps"],
  5: ["Tournoi du Muguet", "Tournoi du Printemps"], 6: ["Tournoi d’Été", "Tournoi de la Saint-Jean"],
};

function nomDuTournoi(h: Hasard, ville: string, date: string): string {
  const mois = Number(date.slice(5, 7));
  const edition = entier(h, 2, 40);
  const modeles = [
    () => nomTournoi(ville),
    () => `${edition}e Tournoi ${deVille(ville)}`,
    () => `Volant d’Or ${deVille(ville)}`,
    () => `Les Plumes ${deVille(ville)}`,
    () => `Open ${deVille(ville)}`,
    () => choisir(h, NOMS_DE_SAISON[mois] ?? ["Tournoi du club"]),
    () => choisir(h, NOMS_DE_SAISON[mois] ?? ["Tournoi du club"]),
  ];
  return choisir(h, modeles)();
}

/**
 * nombre d'inscrits dans une discipline à une date donnée : le tableau se
 * remplit de l'ouverture à la clôture (un gros tournoi atteint sa capacité
 * à sa date « complet »), plus vite au début qu'à la fin
 */
export function remplissage(t: Tournoi, d: Discipline, date: string): number {
  const final = t.inscrits[d] ?? 0;
  const debut = ouvertureInscriptions(t), fin = t.complet[d] ?? clotureInscriptions(t);
  if (date <= debut) return 0;
  if (date >= fin) return final;
  const jours = (x: string) => new Date(x + "T00:00:00Z").getTime() / 86400000;
  const avancement = (jours(date) - jours(debut)) / (jours(fin) - jours(debut));
  return Math.round(final * Math.pow(avancement, 0.6));
}

function genererTournoi(h: Hasard, date: string, n: number, reel?: TournoiReel): Tournoi {
  // les tournois proches de Grenoble sont plus nombreux
  const proches = VILLES.filter(v => distanceKm(GRENOBLE, v) < 40);
  const lieu = reel ? { nom: reel.ville, lat: reel.lat, lon: reel.lon } : h.suivant() < 0.45 ? choisir(h, proches) : choisir(h, VILLES);
  const ville = lieu.nom;
  // un tournoi couvre 2 à 4 groupes de séries contigus
  const nbGroupes = entier(h, 2, 4);
  const premier = entier(h, 0, GROUPES_SERIES.length - nbGroupes);
  const series = reel?.series ?? GROUPES_SERIES.slice(premier, premier + nbGroupes).flat().sort((a, b) => rangClassement(a) - rangClassement(b));
  // disciplines proposées : simple + double, double + mixte, ou les trois
  const tirees = choisir<Discipline[]>(h, [["simple", "double"], ["double", "mixte"], ["simple", "double", "mixte"]]);
  const disciplines = reel?.disciplines.length ? reel.disciplines : tirees;
  // un tournoi sur quatre est un gros tournoi, plus fourni, qui affiche complet avant la clôture
  const gros = h.suivant() < 0.25;
  const inscrits: Partial<Record<Discipline, number>> = {};
  const capacite: Partial<Record<Discipline, number>> = {};
  const complet: Partial<Record<Discipline, string>> = {};
  for (const d of disciplines) {
    // de quoi former plusieurs séries homogènes par discipline (une douzaine d'inscrits par tableau)
    inscrits[d] = d === "simple" ? entier(h, gros ? 60 : 30, gros ? 110 : 70) : entier(h, gros ? 45 : 24, gros ? 80 : 50);
    // un tournoi ordinaire finit rempli entre 60 et 95 % ; un gros tournoi à 100 %
    capacite[d] = gros ? inscrits[d]! : Math.ceil(inscrits[d]! / (0.6 + 0.35 * h.suivant()));
    if (gros) complet[d] = plusJours(date, -entier(h, 20, 75));
  }
  return {
    id: `${date}-${n}`, nom: reel?.nom ?? nomDuTournoi(h, ville, date), ville, distance: Math.round(distanceKm(GRENOBLE, lieu)),
    lat: lieu.lat, lon: lieu.lon,
    date, competition: "tournoi", series, disciplines, inscrits, capacite, gros, complet, ...(reel?.unJour != null ? { unJour: reel.unJour } : {}), ...(reel?.veterans ? { veterans: true } : {}),
    // les joueurs du club vont surtout aux tournois proches
    joueursClub: reel?.joueursClub
      ?? (distanceKm(GRENOBLE, lieu) < 25 ? entier(h, 3, 25) : distanceKm(GRENOBLE, lieu) < 70 ? entier(h, 0, 8) : entier(h, 0, 3)),
  };
}

/**
 * 1 à 3 tournois par week-end hors trêve, aucun certains week-ends ; les
 * tournois réels connus (données du club) s'ajoutent à leur week-end
 */
/** jours après le début de la saison avant lesquels aucun tableau n'affiche complet */
export const PLACE_A_LA_RENTREE = 10;

/**
 * les tableaux qui se rempliraient avant la rentrée (gros tournois de
 * septembre et d'octobre) restent ouverts au moins dix jours après le début de
 * la saison, sans dépasser la clôture des inscriptions
 */
function laisserDeLaPlaceALaRentree(t: Tournoi, debut: string): Tournoi {
  const auPlusTot = plusJours(debut, PLACE_A_LA_RENTREE);
  const cloture = clotureInscriptions(t);
  const complet = { ...t.complet };
  let change = false;
  for (const [d, date] of Object.entries(complet) as [Discipline, string][]) {
    if (date >= auPlusTot) continue;
    change = true;
    if (cloture <= auPlusTot) delete complet[d];
    else complet[d] = auPlusTot;
  }
  return change ? { ...t, complet } : t;
}

export function genererCalendrier(
  h: Hasard, reels: readonly TournoiReel[] = [], saison = 0, recurrents: readonly TournoiRecurrent[] = [],
  regional: { tournois: readonly TournoiRegional[]; equipes: readonly TournoiEquipesRegional[] } = { tournois: [], equipes: [] },
  /** samedis des week-ends d'interclubs régionaux : pas de tournoi au-dessus de D7 */
  weekendsIC: readonly string[] = [],
  /** les vrais circuits jeunes de l'Isère : ils remplacent les TDJ reconstitués d'après l'historique du club */
  jeunesIsere?: { tdj: readonly EtapeJeunes[]; promo: readonly EtapeJeunes[]; cdj: readonly EtapeJeunes[] },
  /** les championnats départementaux et régionaux à date connue */
  championnats: readonly Championnat[] = [],
): Tournoi[] {
  const tournois: Tournoi[] = [];
  if (regional.tournois.length) {
    // le vrai calendrier de la région : chaque tournoi revient à sa semaine habituelle
    tournois.push(...placerRegionaux(h, regional.tournois, saison, weekendsIC));
    reels.forEach((r, i) => { if (!tournois.some(t => t.date === r.date && memeTournoi(t.nom, r.nom))) tournois.push(genererTournoi(h, r.date, 1000 + i, r)); });
  } else {
    for (const samedi of samedisDeLaSaison(saison)) {
      const nb = choisir(h, [0, 1, 1, 2, 2, 3]);
      for (let i = 0; i < nb; i++) tournois.push(genererTournoi(h, samedi, i));
      reels.filter(r => r.date === samedi).forEach((r, i) => tournois.push(genererTournoi(h, samedi, nb + i, r)));
    }
  }
  // les tournois récurrents de l'historique du club qui ne sont pas déjà au calendrier (jeunes, nationaux lointains…), édition à jour
  const recurrentsPlaces = placerRecurrents(h, recurrents.filter(r => !reels.some(x => x.nom.includes(r.nom)) && !tournois.some(t => memeTournoi(t.nom, r.nom))
    && !(jeunesIsere && circuitJeunes(r.nom) === "TDJ") && !championnats.some(c => c.remplace?.some(x => r.nom.includes(x)))), saison, tournois.length);
  const jeunes = jeunesIsere ? placerCircuitsJeunes(h, jeunesIsere, saison) : [];
  const titres = placerChampionnats(h, championnats, saison);
  const equipes = regional.equipes.length ? placerEquipesRegionaux(h, regional.equipes, saison) : genererTournoisEquipes(h, saison);
  return [...tournois, ...recurrentsPlaces, ...jeunes, ...titres, ...genererNationaux(h, saison), ...genererSoirees(h, saison), ...equipes]
    // un nom de tournoi du GAB ne suffit pas (« Tournoi des bonnes résolutions » existe ailleurs) : il faut qu'il soit à Grenoble
    .map(t => (!t.gab && organiseParLeGab(t.nom) && t.ville === "Grenoble" ? { ...t, gab: true } : t))
    // certains organisateurs limitent l'écart de classement dans les paires (règlement particulier) : deux séries au plus
    .map(t => (!t.jeunes && t.disciplines.some(d => d !== "simple") && aleaDeCle(`ecart-paire|${t.id}`) < 0.4 ? { ...t, ecartMaxPaire: 2 } : t))
    // à la rentrée, le joueur doit pouvoir s'inscrire : un tableau ne se remplit pas avant dix jours après le début de la saison
    .map(t => laisserDeLaPlaceALaRentree(t, debutSaison(saison)))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** un même tournoi sous deux noms d'édition : « 26e Tournoi de Meylan » et « Tournoi de Meylan » */
const cleNom = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/\b20\d\d\b/g, " ").replace(/\b\d+\s*(e|eme|ieme|er|ere)?\b/g, " ")
  .replace(/\b(edition|tournoi|du|de|des|la|le|les|d|l|en|a|n|par)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
export const memeTournoi = (a: string, b: string): boolean => { const x = cleNom(a), y = cleNom(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };

/** le samedi de la semaine ISO `semaine` d'une saison (septembre à juin) */
export function samediDeLaSemaine(semaine: number, saison: number): string {
  const annee = 2026 + saison + (semaine >= 35 ? 0 : 1);
  // le 4 janvier est toujours dans la semaine 1
  const quatre = `${annee}-01-04`;
  const lundi1 = plusJours(quatre, -((jourSemaine(quatre) + 6) % 7));
  return plusJours(lundi1, (semaine - 1) * 7 + 5);
}

/**
 * les séries d'un tableau d'après les niveaux qu'on y croise : les groupes habituels qui couvrent la
 * fourchette, sauf en haut dans les séries nationales, où l'on s'arrête au meilleur niveau croisé (un
 * tournoi où l'on croise au mieux des N3 n'ouvre pas ses tableaux aux N1)
 */
export function seriesDesNiveaux(niveaux: readonly [Classement, Classement]): Classement[] {
  const [bas, haut] = niveaux.map(c => CLASSEMENTS.indexOf(c as never));
  const n3 = CLASSEMENTS.indexOf("N3");
  return GROUPES_SERIES.filter(g => g.some(c => { const i = CLASSEMENTS.indexOf(c as never); return i >= bas && i <= haut; }))
    .flat().filter(c => CLASSEMENTS.indexOf(c as never) < n3 || CLASSEMENTS.indexOf(c as never) <= haut)
    .sort((a, b) => rangClassement(a) - rangClassement(b));
}

/** la métropole lyonnaise : assez de joueurs pour deux tournois du même public le même week-end */
const LYON = { lat: 45.764, lon: 4.836 };
const enMetropoleLyonnaise = (x: { lat: number; lon: number }) => distanceKm(LYON, x) < 25;

/** les séries d'un vrai tournoi : celles que l'organisateur annonce, sinon déduites des niveaux qu'on y croise */
const seriesDuRegional = (r: TournoiRegional): Classement[] => (r.series?.length ? [...r.series] : seriesDesNiveaux(r.niveaux));

/** deux tournois visent le même public : séries communes pour l'essentiel, une discipline commune, même catégorie vétérans */
function memePublic(a: TournoiRegional, b: TournoiRegional): boolean {
  const sa = seriesDuRegional(a), sb = seriesDuRegional(b);
  const communes = sa.filter(c => sb.includes(c)).length;
  return a.veterans === b.veterans && a.disciplines.some(d => b.disciplines.includes(d)) && communes >= Math.min(sa.length, sb.length) / 2;
}

/**
 * le week-end de chaque vrai tournoi, avec deux règles d'organisation :
 * pas de tournoi au-dessus de D7 un week-end d'interclubs régionaux, et pas deux
 * tournois du même public à moins de 30 km le même week-end (sauf métropole
 * lyonnaise) ; le tournoi qui gêne glisse au week-end libre le plus proche, le
 * plus ancien garde sa date
 */
function weekendsDesRegionaux(regionaux: readonly TournoiRegional[], saison: number, weekendsIC: readonly string[]): Map<TournoiRegional, string> {
  const valable = (d: string) => d >= debutSaison(saison) && d <= finSaison(saison) && !enTreve(d) && !enTreve(plusJours(d, 1));
  const ic = new Set(weekendsIC);
  const auDessusD7 = (r: TournoiRegional) => seriesDuRegional(r).some(c => rangClassement(c) > rangClassement("D7"));
  const places = new Map<TournoiRegional, string>();
  const ordre = [...regionaux].sort((a, b) => b.saisons - a.saisons);
  for (const r of ordre) {
    const habituel = samediDeLaSemaine(r.semaine, saison);
    if (!valable(habituel)) continue;
    const libre = (d: string) => valable(d) && !(ic.has(d) && auDessusD7(r))
      && ![...places].some(([x, dx]) => dx === d && memePublic(r, x) && distanceKm(r, x) < 30 && !(enMetropoleLyonnaise(r) && enMetropoleLyonnaise(x)));
    const date = [0, 7, -7, 14, -14].map(k => plusJours(habituel, k)).find(libre);
    if (date) places.set(r, date);
  }
  return places;
}

/** les vrais tournois de la région, à leur semaine de la saison (pas pendant la trêve) */
function placerRegionaux(h: Hasard, regionaux: readonly TournoiRegional[], saison: number, weekendsIC: readonly string[] = []): Tournoi[] {
  const weekends = weekendsDesRegionaux(regionaux, saison, weekendsIC);
  return regionaux.flatMap((r, i): Tournoi[] => {
    const date = weekends.get(r);
    if (!date) return [];
    const reel: TournoiReel = {
      nom: r.nom, date, ville: r.ville, lat: r.lat, lon: r.lon, joueursClub: 0, disciplines: r.disciplines.length ? r.disciplines : ["simple", "double"],
      series: seriesDuRegional(r), ...(r.jours === 1 ? { unJour: r.dimanche ? 1 : 0 } : {}), ...(r.veterans ? { veterans: true } : {}),
    };
    const t = genererTournoi(h, date, i, reel);
    // les joueurs du club vont surtout aux tournois proches
    return [{
      ...t, id: `reg-${date}-${i}`, joueursClub: r.distance < 25 ? entier(h, 3, 25) : r.distance < 70 ? entier(h, 0, 8) : entier(h, 0, 3),
      // la clôture annoncée par l'organisateur, si elle est plausible
      ...(r.cloture != null && r.cloture >= 3 && r.cloture <= 45 ? { clotureJours: r.cloture } : {}),
    }];
  });
}

/** les vrais tournois par équipes de la région, à leur semaine de la saison */
function placerEquipesRegionaux(h: Hasard, equipes: readonly TournoiEquipesRegional[], saison: number): Tournoi[] {
  const g = creerHasard((h.etat() ^ 0x7ea3) >>> 0);
  return equipes.flatMap((e, i): Tournoi[] => {
    const date = samediDeLaSemaine(e.semaine, saison);
    if (date < debutSaison(saison) || date > finSaison(saison) || enTreve(date)) return [];
    return [{
      id: `equipes-${date}-${i}`, nom: e.nom, ville: e.ville, distance: e.distance, lat: e.lat, lon: e.lon, date, competition: "tournoi",
      // un tournoi par équipes s'ouvre largement vers le bas : de NC jusqu'aux meilleurs qu'on y croise
      series: seriesDesNiveaux(["NC", e.niveaux[1]]), disciplines: [], inscrits: {}, capacite: {}, gros: false, complet: {},
      joueursClub: e.distance < 30 ? entier(g, 2, 12) : entier(g, 0, 5), parEquipes: { format: e.format, equipes: choisir(g, [4, 8, 8, 16]) },
    }];
  });
}

/** le samedi le plus proche d'une date */
export const samediProche = (iso: string) => { const j = jourSemaine(iso); return plusJours(iso, j === 6 ? 0 : j === 0 ? -1 : 6 - j <= 3 ? 6 - j : -(j + 1)); };

/** les tournois qui reviennent chaque saison, à leur semaine habituelle, si leur ville est connue */
function placerRecurrents(h: Hasard, recurrents: readonly TournoiRecurrent[], saison: number, n: number): Tournoi[] {
  // la ville : connue, ou Grenoble pour les tournois du GAB, ou lue dans le nom (« TDJ38 Voiron »), ou une grande ville pour le national jeunes
  const lieuDe = (r: TournoiRecurrent) => r.ville && r.lat != null && r.lon != null ? { nom: r.ville, lat: r.lat, lon: r.lon }
    : organiseParLeGab(r.nom) ? VILLES.find(v => v.nom === "Grenoble")!
    : VILLES.find(v => r.nom.toLowerCase().includes(v.nom.toLowerCase()))
    ?? (["CEJ", "France"].includes(circuitJeunes(r.nom) ?? "") ? VILLES_NATIONALES[Math.floor(aleaDeCle(`lieu|${r.nom}|${saison}`) * VILLES_NATIONALES.length)] : undefined);
  // pas de doublon : un même tournoi qui revient sous deux noms (« Trophée des Alpes » et « … Victor Ecobad »)
  const vus = new Set<string>();
  // le Trophée des Alpes du GAB se joue désormais le dernier week-end des vacances de la Toussaint
  const finToussaint = vacancesScolaires(saison)[0].fin;
  const dateDe = (r: TournoiRecurrent) => /Trophée des Alpes/.test(r.nom) ? plusJours(finToussaint, -1) : samediProche(plusJours(debutSaison(saison), r.jourDeSaison));
  return recurrents.filter(r => !r.soiree && lieuDe(r)).flatMap((r, i) => {
    const date = dateDe(r);
    const lieu = lieuDe(r)!;
    if (enTreve(date) || enTreve(plusJours(date, 1)) || date > finSaison(saison) || vus.has(date + lieu.nom)) return [];
    vus.add(date + lieu.nom);
    const edition = r.edition ? r.edition + (2026 + saison - r.saison) : null;
    const jeunes = circuitJeunes(r.nom);
    const reel: TournoiReel = {
      nom: edition ? `${edition}e ${r.nom}` : r.nom, date, ville: lieu.nom, lat: lieu.lat, lon: lieu.lon,
      joueursClub: r.joueursClub, disciplines: jeunes ? ["simple", "double"] : r.disciplines.length ? r.disciplines : ["simple", "double"],
    };
    const t = genererTournoi(h, date, n + i, reel);
    if (!jeunes) return [t];
    // tournois jeunes : toutes les séries, des tableaux de 8 (TRJ) à une douzaine (TDJ)
    const taille = jeunes === "TRJ" ? 8 : jeunes === "TDJ" ? 10 : 12;
    const inscrits = Object.fromEntries(t.disciplines.map(d => [d, taille])) as Partial<Record<Discipline, number>>;
    return [{ ...t, jeunes, series: [...GROUPES_SERIES.flat()].sort((a, b) => rangClassement(a) - rangClassement(b)), inscrits, capacite: { ...inscrits }, gros: false, complet: {} }];
  });
}

/**
 * les circuits jeunes de l'Isère (livret du comité 2026-2027), une journée chacun, tableaux par catégorie :
 * TDJ38 pour les jeunes classés (P à R), Promo 38 jusqu'à D9, Coupe départementale jeunes à partir d'un
 * niveau intermédiaire. Les saisons suivantes, chaque étape revient au même jour de la semaine, 52 semaines plus tard.
 */
function placerCircuitsJeunes(h: Hasard, c: { tdj: readonly EtapeJeunes[]; promo: readonly EtapeJeunes[]; cdj: readonly EtapeJeunes[] }, saison: number): Tournoi[] {
  const tousLesRangs = [...GROUPES_SERIES.flat()].sort((a, b) => rangClassement(a) - rangClassement(b));
  const entre = (bas: Classement, haut: Classement) => tousLesRangs.filter(s => rangClassement(s) >= rangClassement(bas) && rangClassement(s) <= rangClassement(haut));
  const circuits: { etapes: readonly EtapeJeunes[]; jeunes: "TDJ" | "Promo" | "CDJ"; nom: (e: EtapeJeunes, i: number) => string; series: Classement[]; taille: number }[] = [
    { etapes: c.tdj, jeunes: "TDJ", nom: e => `TDJ38 ${e.ville}`, series: entre("P12", "R4"), taille: 10 },
    { etapes: c.promo, jeunes: "Promo", nom: e => `Promo 38 ${e.ville}`, series: entre("NC", "D9"), taille: 8 },
    { etapes: c.cdj, jeunes: "CDJ", nom: (_, i) => `Coupe départementale jeunes, ${i ? "2e" : "1re"} journée`, series: entre("P11", "R4"), taille: 8 },
  ];
  return circuits.flatMap(({ etapes, jeunes, nom, series, taille }) => etapes.flatMap((e, i): Tournoi[] => {
    const jour = plusJours(e.date, 364 * saison);
    const dimanche = jourSemaine(jour) === 0;
    const samedi = dimanche ? plusJours(jour, -1) : jour;
    if (enTreve(jour) || jour > finSaison(saison)) return [];
    const reel: TournoiReel = { nom: nom(e, i), date: samedi, ville: e.ville, lat: e.lat, lon: e.lon, joueursClub: entier(h, 1, 6), disciplines: [...e.disciplines], series, unJour: dimanche ? 1 : 0 };
    const t = genererTournoi(h, samedi, 3000 + i + (jeunes === "TDJ" ? 0 : jeunes === "Promo" ? 100 : 200), reel);
    const inscrits = Object.fromEntries(t.disciplines.map(d => [d, taille])) as Partial<Record<Discipline, number>>;
    // les points de classement : circuit départemental (juge-arbitre) pour le TDJ et la coupe, promobad pour la Promo 38
    const competition: TypeCompetition = jeunes === "Promo" ? "promobad" : "circuit-departemental";
    return [{ ...t, jeunes, competition, series, inscrits, capacite: { ...inscrits }, gros: false, complet: {}, ...(e.club === "GAB38" ? { gab: true } : {}) }];
  }));
}

/**
 * les championnats (départemental et régional vétérans, départemental adultes) : toutes les séries, tableaux
 * faits au CPPH ; les saisons suivantes, au même jour de la semaine, 52 semaines plus tard
 */
function placerChampionnats(h: Hasard, championnats: readonly Championnat[], saison: number): Tournoi[] {
  const toutes = [...GROUPES_SERIES.flat()].sort((a, b) => rangClassement(a) - rangClassement(b));
  return championnats.flatMap((c, i): Tournoi[] => {
    const date = plusJours(c.date, 364 * saison);
    if (enTreve(date) || date > finSaison(saison)) return [];
    const reel: TournoiReel = { nom: c.nom, date, ville: c.ville, lat: c.lat, lon: c.lon, joueursClub: entier(h, 2, 8), disciplines: [...c.disciplines], series: toutes, ...(c.veterans ? { veterans: true } : {}) };
    const t = genererTournoi(h, date, 4000 + i, reel);
    const inscrits = Object.fromEntries(c.disciplines.map(d => [d, d === "simple" ? 48 : 36])) as Partial<Record<Discipline, number>>;
    return [{ ...t, competition: c.competition, inscrits, capacite: { ...inscrits }, gros: false, complet: {}, ...(c.jours ? { joursTableaux: { ...c.jours } } : {}), ...(c.jeunes ? { jeunes: "autre" as const } : {}) }];
  });
}

/** circuit jeunes d'un tournoi, d'après son nom */
export function circuitJeunes(nom: string): Tournoi["jeunes"] | undefined {
  if (/TDJ/.test(nom)) return "TDJ";
  if (/TRJ/.test(nom)) return "TRJ";
  if (/CEJ|Circuit Jeune de France/.test(nom)) return "CEJ";
  if (/Championnats? de France Jeunes/.test(nom)) return "France";
  if (/[Jj]eunes\b/.test(nom) && !/Adultes/.test(nom)) return "autre";
  return undefined;
}

/** grandes villes pour les gros tournois nationaux, loin de Grenoble */
const VILLES_NATIONALES: readonly { nom: string; lat: number; lon: number }[] = [
  { nom: "Marseille", lat: 43.296, lon: 5.370 }, { nom: "Montpellier", lat: 43.611, lon: 3.877 }, { nom: "Toulouse", lat: 43.605, lon: 1.444 },
  { nom: "Clermont-Ferrand", lat: 45.778, lon: 3.087 }, { nom: "Dijon", lat: 47.322, lon: 5.041 }, { nom: "Strasbourg", lat: 48.573, lon: 7.752 },
  { nom: "Paris", lat: 48.857, lon: 2.352 }, { nom: "Nantes", lat: 47.218, lon: -1.554 }, { nom: "Bordeaux", lat: 44.838, lon: -0.579 },
  { nom: "Nice", lat: 43.710, lon: 7.262 }, { nom: "Besançon", lat: 47.238, lon: 6.024 }, { nom: "Lille", lat: 50.629, lon: 3.057 },
];

/**
 * gros tournois nationaux, un par mois environ, loin de Grenoble : là où
 * les joueurs N vont chercher de gros matchs
 */
function genererNationaux(h: Hasard, saison: number): Tournoi[] {
  const samedis = samedisDeLaSaison(saison);
  const res: Tournoi[] = [];
  for (let k = 2; k < samedis.length; k += 4) {
    const date = samedis[Math.min(samedis.length - 1, k + entier(h, 0, 2))];
    const lieu = choisir(h, VILLES_NATIONALES);
    const disciplines = choisir<Discipline[]>(h, [["simple", "double"], ["double", "mixte"], ["simple", "double", "mixte"]]);
    const inscrits: Partial<Record<Discipline, number>> = {}, capacite: Partial<Record<Discipline, number>> = {}, complet: Partial<Record<Discipline, string>> = {};
    for (const d of disciplines) {
      inscrits[d] = d === "simple" ? entier(h, 70, 120) : entier(h, 50, 90);
      capacite[d] = inscrits[d]!;
      complet[d] = plusJours(date, -entier(h, 25, 70));
    }
    res.push({
      id: `national-${date}`, nom: choisir(h, [`Tournoi National de ${lieu.nom}`, `Grand Prix de ${lieu.nom}`, `International de ${lieu.nom}`]),
      ville: lieu.nom, distance: Math.round(distanceKm(GRENOBLE, lieu)), lat: lieu.lat, lon: lieu.lon, date, competition: "tournoi",
      series: ["R5", "R4", "N3", "N2", "N1"], disciplines, inscrits, capacite, gros: true, complet, joueursClub: entier(h, 1, 5),
    });
  }
  return res;
}

/** vacances scolaires de la zone A (Grenoble) hors Noël : Toussaint, hiver, printemps */
export function vacancesScolaires(saison = 0): { nom: string; debut: string; fin: string }[] {
  return [
    { nom: "Toussaint", debut: "2026-10-17", fin: "2026-11-01" },
    { nom: "hiver", debut: "2027-02-06", fin: "2027-02-21" },
    { nom: "printemps", debut: "2027-04-03", fin: "2027-04-18" },
  ].map(v => ({ ...v, debut: dateDeSaison(v.debut, saison), fin: dateDeSaison(v.fin, saison) }));
}

/** les organisateurs de soirées, près de Grenoble */
const SOIREES: readonly { ville: string; modele: string }[] = [
  { ville: "Meylan", modele: "Meylan To Night" }, { ville: "Sassenage", modele: "Sassenage Afterwork" },
  { ville: "Échirolles", modele: "Nocturne d’Échirolles" }, { ville: "Saint-Égrève", modele: "Soirée Bad de Saint-Égrève" },
  { ville: "Eybens", modele: "Eybens by Night" }, { ville: "Fontaine", modele: "Afterwork de Fontaine" },
];

/** tournoi organisé par le GAB (le joueur y est à domicile) : d'après son nom, en attendant l'organisateur réel */
export const organiseParLeGab = (nom: string) => /\bGAB\b|PromoGAB|Grenoble Alpes Badminton|Trophée des Alpes|[Bb]onnes [Rr]ésolutions/.test(nom);

/**
 * tournois de soirée : trois ou quatre par période de vacances, du mardi au
 * vendredi, une discipline, 12 à 20 inscrits répartis en poules de 4 ou 5
 */
function genererSoirees(h: Hasard, saison: number): Tournoi[] {
  const res: Tournoi[] = [];
  const numeros = new Map<string, number>();
  for (const v of vacancesScolaires(saison)) {
    const soirs: string[] = [];
    for (let d = v.debut; d <= v.fin; d = plusJours(d, 1)) if ([2, 3, 4, 5].includes(jourSemaine(d))) soirs.push(d);
    const nb = entier(h, 3, 4);
    for (let i = 0; i < nb && soirs.length; i++) {
      const date = soirs.splice(entier(h, 0, soirs.length - 1), 1)[0];
      const org = choisir(h, SOIREES);
      const lieu = VILLES.find(x => x.nom === org.ville)!;
      const discipline = choisir<Discipline>(h, ["double", "double", "mixte", "mixte", "simple"]);
      const inscrits = entier(h, 12, 20);
      // des séries larges : les poules par niveau font le tri
      const premier = entier(h, 0, 2);
      const series = GROUPES_SERIES.slice(premier, premier + 3).flat().sort((a, b) => rangClassement(a) - rangClassement(b));
      res.push({
        id: `soiree-${date}-${i}`, nom: org.modele, ville: org.ville, distance: Math.round(distanceKm(GRENOBLE, lieu)),
        lat: lieu.lat, lon: lieu.lon, date, competition: "tournoi", series, disciplines: [discipline],
        inscrits: { [discipline]: inscrits }, capacite: { [discipline]: inscrits + entier(h, 0, 6) }, gros: false, complet: {},
        joueursClub: org.ville === "Grenoble" ? entier(h, 8, 14) : entier(h, 2, 8), soiree: true,
        ...(organiseParLeGab(org.modele) ? { gab: true } : {}),
      });
    }
  }
  // numérotées dans l'ordre de la saison : « Meylan To Night N°1 », « N°2 »…
  return res.sort((a, b) => a.date.localeCompare(b.date)).map(t => {
    const n = (numeros.get(t.nom) ?? 0) + 1;
    numeros.set(t.nom, n);
    return { ...t, nom: `${t.nom} N°${n}` };
  });
}

/**
 * semaines des tournois par équipes de la région (base régionale : octobre,
 * novembre, fin janvier, mars, fin mai et juin), en jours depuis le 1er septembre
 */
const SEMAINES_EQUIPES = [39, 74, 88, 151, 186, 200, 270, 291];

/**
 * les tournois par équipes de la saison, près de Grenoble : six à huit, d'une
 * journée, en équipes de 2 à 6 ; tirés à part pour ne pas changer le reste
 * du calendrier
 */
function genererTournoisEquipes(h: Hasard, saison: number): Tournoi[] {
  const g = creerHasard((h.etat() ^ 0x7ea3) >>> 0);
  const proches = VILLES.filter(v => distanceKm(GRENOBLE, v) < 50);
  const toutes = [...GROUPES_SERIES.flat()].sort((a, b) => rangClassement(a) - rangClassement(b));
  return SEMAINES_EQUIPES.filter(() => g.suivant() < 0.85).flatMap((jours, i): Tournoi[] => {
    const date = samediProche(plusJours(debutSaison(saison), jours));
    if (enTreve(date) || date > finSaison(saison)) return [];
    const lieu = choisir(g, proches);
    // le « 2 gars 2 filles » (4 à 6 joueurs) est le plus courant dans la région, en doubles surtout
    const format = choisir<FormatEquipe>(g, ["quatuor-doubles", "quatuor-doubles", "quatuor-simples", "trio-mixte", "trio-mixte", "duo-mixte", "duo"]);
    const equipes = choisir(g, [4, 8, 8, 16]);
    // des séries larges : chacun forme son équipe ; on écarte les plus hautes et les plus basses
    const premier = entier(g, 0, 3);
    const series = toutes.slice(premier, toutes.length - entier(g, 0, 2));
    return [{
      id: `equipes-${date}-${i}`, nom: `Tournoi par équipes ${deVille(lieu.nom)}`, ville: lieu.nom, distance: Math.round(distanceKm(GRENOBLE, lieu)),
      lat: lieu.lat, lon: lieu.lon, date, competition: "tournoi", series, disciplines: [], inscrits: {}, capacite: {}, gros: false, complet: {},
      joueursClub: entier(g, 2, 12), parEquipes: { format, equipes },
    }];
  });
}

/** un joueur peut s'inscrire si son classement fait partie des séries admises */
export const peutSInscrire = (classement: Classement, tournoi: Tournoi): boolean => tournoi.series.includes(classement);

/** « D9 à R4 » */
export const plageSeries = (t: Tournoi): string => t.series.length > 1 ? `${t.series[0]} à ${t.series[t.series.length - 1]}` : t.series[0];

/** nom du tournoi suivi de sa ville quand le nom ne la donne pas : « Tournoi de la Galette (Voiron) » */
export const libelleTournoi = (t: Tournoi): string => (t.nom.includes(t.ville) ? t.nom : `${t.nom} (${t.ville})`);
