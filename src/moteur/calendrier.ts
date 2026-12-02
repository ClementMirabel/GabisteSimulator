/**
 * Calendrier d'une saison : week-ends de tournois autour de Grenoble, avec
 * leurs tableaux par séries. Généré une fois au début de la partie, à partir
 * de la graine.
 */
import { rangClassement, type Classement } from "./classements.ts";
import type { TypeCompetition } from "./cote.ts";
import { choisir, entier, type Hasard } from "./hasard.ts";
import type { Discipline } from "./niveau.ts";
import type { FormatTableau } from "./tournoi.ts";

export interface TableauOffert {
  discipline: Discipline;
  series: Classement[];
  /** nombre d'inscrits, joueur compris s'il s'inscrit */
  inscrits: number;
  format: FormatTableau;
}

export interface Tournoi {
  id: string;
  nom: string;
  /** samedi (AAAA-MM-JJ) ; le tournoi dure le samedi et le dimanche */
  date: string;
  competition: TypeCompetition;
  tableaux: TableauOffert[];
}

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
  const groupes = GROUPES_SERIES.slice(premier, premier + nbGroupes);
  // disciplines proposées : simple + double, double + mixte, ou les trois
  const disciplines = choisir<Discipline[]>(h, [["simple", "double"], ["double", "mixte"], ["simple", "double", "mixte"]]);
  const tableaux: TableauOffert[] = [];
  for (const discipline of disciplines)
    for (const series of groupes) tableaux.push({ discipline, series, inscrits: entier(h, 8, 16), format: "poules" });
  return { id: `${date}-${n}`, nom: nomTournoi(ville), date, competition: "tournoi", tableaux };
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

/**
 * un joueur peut jouer dans les séries de son classement ou au-dessus
 * (surclassement), pas en dessous
 */
export function peutSInscrire(classement: Classement, tableau: TableauOffert): boolean {
  const plusHaute = Math.max(...tableau.series.map(rangClassement));
  return rangClassement(classement) <= plusHaute;
}

