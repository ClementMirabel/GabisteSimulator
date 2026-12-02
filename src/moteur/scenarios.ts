/**
 * Scénarios d'équilibrage du modèle physique sur une saison type
 * (1er septembre 2026 → 30 juin 2027). Calendrier simplifié : trêve de Noël,
 * week-ends d'interclubs environ toutes les 3 semaines, un tournoi par mois.
 */
import { simulerPeriode, type JourSimule, type Seance } from "./forme.ts";

export const DEBUT_SAISON = "2026-09-01";
export const FIN_SAISON = "2027-06-30";

/** séance de club : 2 h à intensité 5 = 600 UA */
const ENTRAINEMENT: Seance = { type: "entrainement", duree: 120, intensite: 5 };
/** match de compétition d'un D7 : ~35 min à intensité 8 = 280 UA */
const MATCH: Seance = { type: "match", duree: 35, intensite: 8 };

const TREVE = { debut: "2026-12-19", fin: "2027-01-03" };
/** samedis d'interclubs (2 matchs chacun) */
const INTERCLUBS = ["2026-10-03", "2026-10-17", "2026-11-14", "2026-11-28", "2026-12-12",
  "2027-01-16", "2027-02-06", "2027-03-06", "2027-03-20", "2027-04-10"];
/** tournois (samedi : 4 matchs, dimanche : 3 matchs), un par mois hors trêve */
const TOURNOIS = ["2026-09-26", "2026-10-24", "2026-11-21", "2027-01-23", "2027-02-20",
  "2027-03-27", "2027-04-24", "2027-05-22", "2027-06-12"];

/** 0 = dimanche … 6 = samedi */
const jourSemaine = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay();
const veille = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};
const enTreve = (d: string) => d >= TREVE.debut && d <= TREVE.fin;
const fois = (s: Seance, n: number) => Array.from({ length: n }, () => s);

interface Options {
  /** jours d'entraînement (0 = dimanche … 6 = samedi) */
  entrainements: number[];
  interclubs?: boolean;
  tournois?: boolean | "chaque-week-end";
}

function programme(o: Options) {
  return (d: string): Seance[] => {
    if (enTreve(d)) return [];
    const js = jourSemaine(d);
    const seances: Seance[] = o.entrainements.includes(js) ? [ENTRAINEMENT] : [];
    if (o.interclubs && INTERCLUBS.includes(d)) seances.push(...fois(MATCH, 2));
    if (o.tournois === "chaque-week-end") {
      if (js === 6) seances.push(...fois(MATCH, 4));
      if (js === 0) seances.push(...fois(MATCH, 3));
    } else if (o.tournois) {
      if (TOURNOIS.includes(d)) seances.push(...fois(MATCH, 4));
      if (TOURNOIS.includes(veille(d))) seances.push(...fois(MATCH, 3));
    }
    return seances;
  };
}

export interface Scenario {
  nom: string;
  description: string;
  options: Options;
}

export const SCENARIOS: Scenario[] = [
  { nom: "1 séance", description: "1 entraînement par semaine (mardi), aucune compétition", options: { entrainements: [2] } },
  { nom: "2 séances", description: "2 entraînements par semaine (mardi, jeudi)", options: { entrainements: [2, 4] } },
  { nom: "3 séances", description: "3 entraînements par semaine (lundi, mercredi, vendredi)", options: { entrainements: [1, 3, 5] } },
  { nom: "1 séance + compét", description: "1 entraînement + interclubs + 1 tournoi par mois", options: { entrainements: [2], interclubs: true, tournois: true } },
  { nom: "2 séances + compét", description: "2 entraînements + interclubs + 1 tournoi par mois", options: { entrainements: [2, 4], interclubs: true, tournois: true } },
  { nom: "3 séances + compét", description: "3 entraînements + interclubs + 1 tournoi par mois", options: { entrainements: [1, 3, 5], interclubs: true, tournois: true } },
  { nom: "Surcharge", description: "5 entraînements + un tournoi chaque week-end", options: { entrainements: [1, 2, 3, 4, 5], tournois: "chaque-week-end" } },
];

export const simulerScenario = (s: Scenario): JourSimule[] =>
  simulerPeriode(DEBUT_SAISON, FIN_SAISON, programme(s.options));
