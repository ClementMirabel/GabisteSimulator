/**
 * Calendrier d'une saison : week-ends de tournois autour de Grenoble, avec
 * leurs tableaux par séries. Généré une fois au début de la partie, à partir
 * de la graine.
 */
import { rangClassement, type Classement } from "./classements.ts";
import type { TypeCompetition } from "./cote.ts";
import { choisir, entier, type Hasard } from "./hasard.ts";
import type { Discipline } from "./niveau.ts";

/**
 * Un tournoi est ouvert à une plage de séries et à certaines disciplines. On
 * s'y inscrit par discipline ; le jour venu, l'organisateur range tous les
 * inscrits par cote et les répartit en tableaux de niveau (voir tableaux.ts).
 */
export interface Tournoi {
  id: string;
  nom: string;
  /** samedi (AAAA-MM-JJ) ; le tournoi dure le samedi et le dimanche */
  date: string;
  competition: TypeCompetition;
  /** séries admises, de la plus faible à la plus forte */
  series: Classement[];
  disciplines: Discipline[];
  /** nombre d'inscrits par discipline (joueurs en simple, paires en double), joueur compris s'il s'inscrit */
  inscrits: Partial<Record<Discipline, number>>;
  /** gros tournoi : il se remplit à l'approche de la date */
  gros: boolean;
  /** pour un gros tournoi, date à laquelle chaque tableau est complet */
  complet: Partial<Record<Discipline, string>>;
}

/** les inscriptions ouvrent 3 mois avant le tournoi et ferment 10 jours avant */
export const OUVERTURE_INSCRIPTIONS = 91;
export const CLOTURE_INSCRIPTIONS = 10;
export const ouvertureInscriptions = (t: Tournoi) => plusJours(t.date, -OUVERTURE_INSCRIPTIONS);
export const clotureInscriptions = (t: Tournoi) => plusJours(t.date, -CLOTURE_INSCRIPTIONS);

/**
 * jour où se joue chaque discipline (0 = samedi, 1 = dimanche) : avec les
 * trois disciplines, simple et mixte le samedi, double le dimanche ; avec
 * double et mixte, double le samedi et mixte le dimanche ; avec simple et
 * double, simple le samedi et double le dimanche
 */
export function jourDuTableau(t: Tournoi, d: Discipline): 0 | 1 {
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

const VILLES = ["Voiron", "Échirolles", "Meylan", "Saint-Égrève", "Fontaine", "Seyssinet", "Crolles", "Vienne",
  "Bourgoin-Jallieu", "Villefontaine", "Saint-Marcellin", "Vizille", "Le Pont-de-Claix", "Eybens", "Sassenage",
  "Chambéry", "Annecy", "Valence", "Romans", "Lyon"];

export const plusJours = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** 0 = dimanche … 6 = samedi */
export const jourSemaine = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();
export const enTreve = (d: string) => d >= TREVE.debut && d <= TREVE.fin;

/** les samedis de la saison, hors trêve */
export function samedisDeLaSaison(): string[] {
  const res: string[] = [];
  let d = DEBUT_SAISON;
  while (jourSemaine(d) !== 6) d = plusJours(d, 1);
  for (; d <= FIN_SAISON; d = plusJours(d, 7)) if (!enTreve(d) && !enTreve(plusJours(d, 1))) res.push(d);
  return res;
}

/** « Tournoi de Voiron », « Tournoi d’Annecy », « Tournoi du Pont-de-Claix » */
export function nomTournoi(ville: string): string {
  if (ville.startsWith("Le ")) return `Tournoi du ${ville.slice(3)}`;
  if (ville.startsWith("Les ")) return `Tournoi des ${ville.slice(4)}`;
  return `Tournoi ${/^[AEIOUYÉÈ]/i.test(ville) ? "d’" : "de "}${ville}`;
}

function genererTournoi(h: Hasard, date: string, n: number): Tournoi {
  const ville = choisir(h, VILLES);
  // un tournoi couvre 2 à 4 groupes de séries contigus
  const nbGroupes = entier(h, 2, 4);
  const premier = entier(h, 0, GROUPES_SERIES.length - nbGroupes);
  const series = GROUPES_SERIES.slice(premier, premier + nbGroupes).flat().sort((a, b) => rangClassement(a) - rangClassement(b));
  // disciplines proposées : simple + double, double + mixte, ou les trois
  const disciplines = choisir<Discipline[]>(h, [["simple", "double"], ["double", "mixte"], ["simple", "double", "mixte"]]);
  // un tournoi sur quatre est un gros tournoi, plus fourni, qui affiche complet avant la clôture
  const gros = h.suivant() < 0.25;
  const inscrits: Partial<Record<Discipline, number>> = {};
  const complet: Partial<Record<Discipline, string>> = {};
  for (const d of disciplines) {
    inscrits[d] = d === "simple" ? entier(h, gros ? 36 : 16, gros ? 60 : 40) : entier(h, gros ? 24 : 12, gros ? 44 : 30);
    if (gros) complet[d] = plusJours(date, -entier(h, 20, 75));
  }
  return { id: `${date}-${n}`, nom: nomTournoi(ville), date, competition: "tournoi", series, disciplines, inscrits, gros, complet };
}

/** 1 à 3 tournois par week-end hors trêve, aucun certains week-ends */
export function genererCalendrier(h: Hasard): Tournoi[] {
  const tournois: Tournoi[] = [];
  for (const samedi of samedisDeLaSaison()) {
    const nb = choisir(h, [0, 1, 1, 2, 2, 3]);
    for (let i = 0; i < nb; i++) tournois.push(genererTournoi(h, samedi, i));
  }
  return tournois;
}

/** un joueur peut s'inscrire si son classement fait partie des séries admises */
export const peutSInscrire = (classement: Classement, tournoi: Tournoi): boolean => tournoi.series.includes(classement);

/** « D9 à R4 » */
export const plageSeries = (t: Tournoi): string => t.series.length > 1 ? `${t.series[0]} à ${t.series[t.series.length - 1]}` : t.series[0];
