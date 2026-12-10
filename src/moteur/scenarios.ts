/**
 * Scénarios d'équilibrage sur une saison type (1er septembre 2026 → 30 juin
 * 2027). Calendrier simplifié : trêve de Noël, week-ends d'interclubs environ
 * toutes les 3 semaines, un tournoi par mois.
 */
import { attributsUniformes, type Attributs } from "./attributs.ts";
import { creneauxAccessibles, seanceDuCreneau, type ProfilAcces } from "./club.ts";
import { simulerPeriode, type JourSimule } from "./forme.ts";
import { nouveauJoueur, simulerProgression } from "./progression.ts";
import { chargeDe, type SeanceProgrammee } from "./seances.ts";

export const DEBUT_SAISON = "2026-09-01";
export const FIN_SAISON = "2027-06-30";

const TREVE = { debut: "2026-12-19", fin: "2027-01-03" };
/** samedis d'interclubs (2 matchs chacun) */
const INTERCLUBS = ["2026-10-03", "2026-10-17", "2026-11-14", "2026-11-28", "2026-12-12",
  "2027-01-16", "2027-02-06", "2027-03-06", "2027-03-20", "2027-04-10"];
/** tournois (samedi : 4 matchs, dimanche : 3 matchs), un par mois hors trêve */
const TOURNOIS = ["2026-09-26", "2026-10-24", "2026-11-21", "2027-01-23", "2027-02-20",
  "2027-03-27", "2027-04-24", "2027-05-22", "2027-06-12"];

const jourJ = (iso: string) => new Date(iso + "T00:00:00Z");
/** 0 = dimanche … 6 = samedi */
const jourSemaine = (iso: string) => jourJ(iso).getUTCDay();
const numeroSemaine = (iso: string) => Math.floor((jourJ(iso).getTime() - jourJ(DEBUT_SAISON).getTime()) / (7 * 86400000));
const veille = (iso: string) => {
  const d = jourJ(iso);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};
const enTreve = (d: string) => d >= TREVE.debut && d <= TREVE.fin;
const matchs = (n: number): SeanceProgrammee[] => Array.from({ length: n }, () => ({ id: "match-competition" }));

export interface Programme {
  /** séances fixes par jour de la semaine (0 = dimanche … 6 = samedi) */
  semaine?: Partial<Record<number, (string | SeanceProgrammee)[]>>;
  /** séances qui tournent d'une semaine à l'autre, un jour donné */
  rotations?: { jour: number; seances: (string | SeanceProgrammee)[] }[];
  interclubs?: boolean;
  tournois?: boolean | "chaque-week-end";
}

const enSeance = (s: string | SeanceProgrammee): SeanceProgrammee => typeof s === "string" ? { id: s } : s;

export function programmeDe(o: Programme) {
  return (d: string): SeanceProgrammee[] => {
    if (enTreve(d)) return [];
    const js = jourSemaine(d);
    const seances = (o.semaine?.[js] ?? []).map(enSeance);
    for (const r of o.rotations ?? [])
      if (r.jour === js) seances.push(enSeance(r.seances[numeroSemaine(d) % r.seances.length]));
    if (o.interclubs && INTERCLUBS.includes(d)) seances.push(...matchs(2));
    if (o.tournois === "chaque-week-end") {
      if (js === 6) seances.push(...matchs(4));
      if (js === 0) seances.push(...matchs(3));
    } else if (o.tournois) {
      if (TOURNOIS.includes(d)) seances.push(...matchs(4));
      if (TOURNOIS.includes(veille(d))) seances.push(...matchs(3));
    }
    return seances;
  };
}

export interface Scenario {
  nom: string;
  description: string;
  programme: Programme;
}

// ---------------------------------------------------------------- forme seule

const CLUB = "club-dirige";

export const SCENARIOS: Scenario[] = [
  { nom: "1 séance", description: "1 entraînement du club par semaine (mardi), aucune compétition", programme: { semaine: { 2: [CLUB] } } },
  { nom: "2 séances", description: "2 entraînements par semaine (mardi, jeudi)", programme: { semaine: { 2: [CLUB], 4: [CLUB] } } },
  { nom: "3 séances", description: "3 entraînements par semaine (lundi, mercredi, vendredi)", programme: { semaine: { 1: [CLUB], 3: [CLUB], 5: [CLUB] } } },
  { nom: "1 séance + compét", description: "1 entraînement + interclubs + 1 tournoi par mois", programme: { semaine: { 2: [CLUB] }, interclubs: true, tournois: true } },
  { nom: "2 séances + compét", description: "2 entraînements + interclubs + 1 tournoi par mois", programme: { semaine: { 2: [CLUB], 4: [CLUB] }, interclubs: true, tournois: true } },
  { nom: "3 séances + compét", description: "3 entraînements + interclubs + 1 tournoi par mois", programme: { semaine: { 1: [CLUB], 3: [CLUB], 5: [CLUB] }, interclubs: true, tournois: true } },
  { nom: "Surcharge", description: "5 entraînements + un tournoi chaque week-end", programme: { semaine: { 1: [CLUB], 2: [CLUB], 3: [CLUB], 4: [CLUB], 5: [CLUB] }, tournois: "chaque-week-end" } },
];

export const simulerScenario = (s: Scenario): JourSimule[] => {
  const prog = programmeDe(s.programme);
  return simulerPeriode(DEBUT_SAISON, FIN_SAISON, d => prog(d).map(chargeDe));
};

// ---------------------------------------------------------------- progression

/** un D7 générique (milieu de D7 dans les trois tableaux) : technique 54, physique 52, mental 50 */
export const PROFIL_D7: Attributs = {
  ...attributsUniformes(54),
  explosivite: 52, endurance: 52, recuperation: 52, deplacement: 52,
  lectureJeu: 50, sangFroid: 50,
};

const ARRIVANT: ProfilAcces = { meilleurClassement: "D7", genre: "homme", equipe: null };
const R5: ProfilAcces = { meilleurClassement: "R5", genre: "homme", equipe: 3 };
const N3_EQUIPE_2: ProfilAcces = { meilleurClassement: "N3", genre: "homme", equipe: 2 };

/**
 * Les entraînements du club accessibles à un profil, plus les midis choisis
 * (jours de la semaine). Le midi passe avant le soir : une double séance
 * se fait avec la forme entamée par le jeu du midi.
 */
export function semaineDuClub(profil: ProfilAcces, midis: number[] = []): Programme["semaine"] {
  const semaine: Record<number, SeanceProgrammee[]> = {};
  const accessibles = creneauxAccessibles(profil);
  for (const c of [...accessibles].sort((a, b) => a.debut.localeCompare(b.debut))) {
    if (c.seance === "jeu-libre" && !midis.includes(c.jour)) continue;
    // le Collectif progression, tous niveaux, est pour ceux qu'aucun entraînement de niveau n'accueille
    if (c.alterne) continue;
    (semaine[c.jour] ??= []).push(seanceDuCreneau(c));
  }
  return semaine;
}

const COMPET = { interclubs: true, tournois: true } as const;
const mardi = semaineDuClub(ARRIVANT);

export const SCENARIOS_PROGRESSION: Scenario[] = [
  { nom: "Mardi seul", description: "l'entraînement du mardi (entraîneur débutant), sans compétition", programme: { semaine: mardi } },
  { nom: "Mardi + compét", description: "le mardi + interclubs + 1 tournoi par mois", programme: { semaine: mardi, ...COMPET } },
  { nom: "Mardi + 2 midis", description: "le mardi + jeu libre lundi et jeudi midi + compét", programme: { semaine: semaineDuClub(ARRIVANT, [1, 4]), ...COMPET } },
  { nom: "Mardi + 5 midis", description: "le mardi + jeu libre tous les midis (double séance le mardi) + compét", programme: { semaine: semaineDuClub(ARRIVANT, [1, 2, 3, 4, 5]), ...COMPET } },
  {
    nom: "Mardi + perso", description: "le mardi + 2 midis + compét + multivolants ou routine en rotation le vendredi + physique en rotation le dimanche",
    programme: {
      semaine: semaineDuClub(ARRIVANT, [1, 4]), ...COMPET,
      rotations: [
        { jour: 5, seances: ["mv-revers", "mv-filet", "mv-defense", "routine-ouverte"] },
        { jour: 0, seances: ["pma-30-30", "split-step-reactivite", "muscu-bas"] },
      ],
    },
  },
  { nom: "Palier R5", description: "mardi + mercredi (diplômé d'État) + compét, comme si le joueur était R5", programme: { semaine: semaineDuClub(R5), ...COMPET } },
  { nom: "Palier N3 + éq. 2", description: "lundi + mercredi + jeudi (diplômé d'État) + compét", programme: { semaine: semaineDuClub(N3_EQUIPE_2), ...COMPET } },
  { nom: "Revers à outrance", description: "multivolants de revers du lundi au vendredi, rien d'autre", programme: { semaine: { 1: ["mv-revers"], 2: ["mv-revers"], 3: ["mv-revers"], 4: ["mv-revers"], 5: ["mv-revers"] } } },
];

export const simulerScenarioProgression = (s: Scenario, depart: Attributs = PROFIL_D7) =>
  // le joueur place ses points là où il travaille
  simulerProgression(DEBUT_SAISON, FIN_SAISON, programmeDe(s.programme), nouveauJoueur(depart), undefined, true);
