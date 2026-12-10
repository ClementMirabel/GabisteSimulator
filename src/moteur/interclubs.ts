/**
 * Interclubs simulés : les 6 équipes du GAB dans leurs divisions réelles
 * (saison 2026-2027), dans des poules d'équipes fictives, sur le calendrier
 * réel des journées. Chaque rencontre se joue en 8 matchs (SH1, SH2, SD1,
 * SD2, DH1, DD1, DX1, DX2) ; chaque joueur joue au plus 2 matchs, jamais deux
 * dans la même discipline.
 *
 * Barème (2026-2027, nationale, régionale et départementale) : un point par
 * match gagné, sans bonus. Sets en 15 points (tournoi.ts). Une rencontre à
 * enjeu (barrage, phase finale) qui finit à égalité se décide sur un « mixte
 * en or » : chaque équipe aligne la paire mixte de son choix parmi ses joueurs
 * du jour.
 *
 * Interclubs nationaux : poules de 6 en aller-retour (10 rencontres de 8
 * matchs) ; le Top 12 joue deux poules de 6 en rencontres de 6 matchs (SH,
 * SD, DH, DD, 2 DX), puis une phase finale à quatre (Clermont-Ferrand, 7-8
 * mai 2027) entre les deux premiers de chaque poule. En Top 12 (divisions
 * élites) et en N1, la moitié au moins des joueurs alignés sont issus de la
 * formation française (JIFF). L'obligation d'avoir joué un match aller pour
 * jouer les retours a été supprimée (FFBaD, juin 2026).
 *
 * Réforme des ICN (FFBaD, 2027-2028) : Élite 1 (une poule de 6), Élite 2 (deux
 * poules de 6), N1, N2, N3 (poules de 6). Le passage de 2026-2027 suit le
 * tableau de la FFBaD : en Top 12, les quatre finalistes vont en Élite 1, les
 * 3e et 4e jouent les barrages Top 12/N1 (les deux premiers en Élite 1, les
 * autres en Élite 2), les 5e et 6e vont en Élite 2 ; en N1, le premier joue
 * les barrages Top 12/N1, le 2e la phase de classement de N1 (les deux
 * premiers en Élite 2), les 3e à 6e restent ; en N2, les deux premiers
 * montent en N1, le 3e joue la phase de classement de N2 (les deux premiers
 * montent), les autres restent ; en N3, le premier monte, le 2e joue la phase
 * de classement de N3 (les deux premiers montent), les 3e et 4e restent, les
 * 5e et 6e descendent. Le format des phases de classement n'est pas publié :
 * une poule entre les équipes du même rang, les deux premiers gagnent leur
 * place. Ensuite : le premier monte, le dernier descend.
 *
 * Pré-Régionale de l'Isère (règlement particulier PR1-PR2) : deux poules de 4
 * en aller-retour sur trois dates, puis une poule de montée (les deux premiers
 * de chaque poule) et une poule de maintien (les deux derniers), en
 * aller-retour contre les équipes de l'autre poule ; les résultats contre
 * l'équipe qui accompagne restent acquis. Les deux premiers de la poule de
 * montée de PR2 montent en PR1, les deux derniers de la poule de maintien
 * descendent en D1 ; le premier de PR1 est champion d'Isère et joue les
 * barrages d'accession à la R3.
 *
 * Barrages (ICR AURA art. 2 et annexes 2 à 5), le week-end de mai : en PN, R1
 * et R2, les 2e et 3e jouent l'accession (contre le 3e ou le 2e de l'autre
 * poule, puis contre une équipe de la division du dessus), les 6e et 7e le
 * maintien ; en R3, le 2e joue l'accession, le 5e une poule de 4 avec des
 * champions départementaux pour rester en R3. Le nombre de places est pris
 * dans le cas ordinaire (autant de promus en N3 que de relégués).
 */
import { MAX_MUTES, limiterMutes, niveauDivision } from "./reglement.ts";
import { CLASSEMENTS, type Classement } from "./classements.ts";
import { CLUBS_REGIONAUX, equipesDesClubs, type EquipeDeClub, type ProfilRegional } from "./regional.ts";
import type { Genre } from "./club.ts";
import { pointsMatchDouble, pointsMatchSimple, type Cotes } from "./cote.ts";
import type { MembreClub } from "./effectif.ts";
import { choisir, entier, gaussienne, type Hasard } from "./hasard.ts";
import { plusJours } from "./calendrier.ts";
import { DISCIPLINES, classementDeCote, probaVictoire, type Discipline } from "./niveau.ts";
import { coteDansSerie, nomAleatoire, sigleClub, tirerMatch, type SetJoue } from "./tournoi.ts";
import { complementarite, styleDeNom, type StyleJeu } from "./styles.ts";
import interclubsReels from "../donnees/interclubs-reels.json" with { type: "json" };
import { classementsLigue, codeGab, equipeAuRang, equipeDuClub, type EquipeLigue, type Ligue } from "./ligue.ts";
import { aleaDeCle } from "./club.ts";

export type CodeMatchIC = "SH1" | "SH2" | "SD1" | "SD2" | "DH1" | "DD1" | "DX1" | "DX2";
export const CODES_IC: readonly CodeMatchIC[] = ["SH1", "SH2", "SD1", "SD2", "DH1", "DD1", "DX1", "DX2"];
/** les 6 matchs d'une rencontre de Top 12 */
export const CODES_TOP12: readonly CodeMatchIC[] = ["SH1", "SD1", "DH1", "DD1", "DX1", "DX2"];
/** les divisions départementales de l'Isère (D2 à D4) : 5 matchs, en semaine le soir */
export const CODES_DEPARTEMENTAL: readonly CodeMatchIC[] = ["SH1", "SD1", "DH1", "DD1", "DX1"];
/** un match d'une rencontre : les codes ordinaires, ou le « mixte en or » (MO) qui départage une égalité */
export type CodeMatch = CodeMatchIC | "MO";

const DISCIPLINE_DU_CODE: Record<CodeMatch, Discipline> = {
  SH1: "simple", SH2: "simple", SD1: "simple", SD2: "simple", DH1: "double", DD1: "double", DX1: "mixte", DX2: "mixte", MO: "mixte",
};

/** un joueur d'une équipe adverse (ceux du GAB sont des membres de l'effectif) */
export interface JoueurAdverse {
  id: string;
  nom: string;
  genre: Genre;
  cotes: Cotes;
  niveau: Cotes;
  /** joueur issu de la formation française (oui par défaut) */
  jiff?: boolean;
}

export interface EquipeIC {
  id: string;
  nom: string;
  sigle: string;
  /** numéro d'équipe du GAB, null pour une équipe adverse */
  gab: number | null;
  joueurs: JoueurAdverse[];
  /** poule de première phase (« 1A », « 1B ») d'une division en deux phases */
  groupe?: string;
  /** ce que l'équipe représente dans un barrage (« 6e de R2 A ») */
  role?: string;
  /** code réel de l'équipe (« 69-BACLY-1 »), pour la ligue régionale */
  code?: string;
}

export interface MatchIC {
  code: CodeMatch;
  /** identifiants des joueurs de chaque camp (domicile, extérieur) */
  joueurs: [string[], string[]];
  noms: [string[], string[]];
  cotes: [number[], number[]];
  sets: SetJoue[];
  /** 0 = domicile, 1 = extérieur */
  vainqueur: 0 | 1;
  /** points de cote gagnés ou perdus par les joueurs du GAB sur ce match */
  points?: Record<string, number>;
}

export interface RencontreIC {
  id: string;
  date: string;
  journee: number;
  domicile: string;
  exterieur: string;
  jouee: boolean;
  score?: [number, number];
  matchs?: MatchIC[];
  /** phase 2 d'une division en deux phases, barrage de fin de saison, phase finale du Top 12 */
  phase?: "phase2" | "barrage" | "finale";
  /** ce qui se joue (barrages) */
  libelle?: string;
  /** lieu réel de la rencontre (ICBaD), quand on le connaît */
  lieu?: { salle: string; cp?: string; ville?: string };
}

/** les barrages de fin de saison de l'équipe du GAB */
export interface BarrageIC {
  /** accession, maintien, accès à la R3 (poule de 4) ; passage aux ICN 2027-2028 : phase de classement, barrages Top 12/N1 (poules) */
  type: "accession" | "maintien" | "acces-r3" | "classement" | "top12-n1";
  /** le samedi et le dimanche du week-end des barrages */
  dates: [string, string];
  /** rencontres déjà prévues (1 ou 2 ; 3 en poule de 4) */
  etape: number;
  /** l'issue, quand le barrage est terminé */
  issue?: "monte" | "reste" | "descend";
}

export interface PouleIC {
  equipeGab: number;
  division: string;
  libelle: string;
  equipes: EquipeIC[];
  rencontres: RencontreIC[];
  /** division en deux phases : dates de la phase 2 */
  phase2?: string[];
  /** poules de la phase 2, une fois la phase 1 terminée */
  groupes?: { montee: string[]; maintien: string[] };
  /** week-end des barrages (divisions qui en ont) */
  datesBarrage?: [string, string];
  barrage?: BarrageIC;
  /** matchs d'une rencontre (8 par défaut ; 6 en Top 12) */
  codes?: CodeMatchIC[];
  /** saison (0 = 2026-2027) : le passage aux ICN 2027-2028 se joue à la fin de la saison 0 */
  saison?: number;
  /** phase finale à quatre (Top 12) : dates des demi-finales et de la finale, et parcours du club */
  finale?: { dates: [string, string]; issue?: "champion" | "finaliste" | "demi-finaliste" | "non qualifié" };
}

export interface Interclubs {
  poules: PouleIC[];
  /** la ligue régionale de la saison (vraies poules, montées et descentes), quand on la tient */
  ligue?: Ligue;
}

interface Division {
  equipe: number;
  division: string;
  libelle: string;
  nombre: number;
  dates: string[];
  /** séries des joueurs des équipes adverses, de la plus forte à la plus faible */
  series: Classement[];
  villes: string[];
  /** dates de la phase 2 (Pré-Régionale de l'Isère) */
  phase2?: string[];
  /** week-end des barrages de mai */
  barrages?: [string, string];
  /** deux poules jouées en même temps (Top 12) */
  deuxPoules?: boolean;
  codes?: CodeMatchIC[];
  /** dates des demi-finales et de la finale */
  finale?: [string, string];
}

const VILLES_REGION = ["Voiron", "Échirolles", "Meylan", "Crolles", "Vienne", "Bourgoin-Jallieu", "Villefontaine", "Chambéry",
  "Annecy", "Valence", "Romans-sur-Isère", "Lyon", "Saint-Étienne", "Aix-les-Bains", "Albertville", "Gap", "Montélimar",
  "Bourg-en-Bresse", "Villeurbanne", "Thonon-les-Bains", "Annemasse", "Roanne"];
const VILLES_NATIONALES = ["Marseille", "Toulouse", "Nice", "Montpellier", "Clermont-Ferrand", "Dijon", "Nîmes", "Avignon",
  "Lyon", "Saint-Étienne", "Aix-en-Provence", "Perpignan", "Toulon"];

/** département de chaque ville, pour le sigle des clubs */
const DEPARTEMENTS: Record<string, string> = {
  "Voiron": "38", "Échirolles": "38", "Meylan": "38", "Crolles": "38", "Vienne": "38", "Bourgoin-Jallieu": "38", "Villefontaine": "38",
  "Chambéry": "73", "Aix-les-Bains": "73", "Albertville": "73", "Annecy": "74", "Thonon-les-Bains": "74", "Annemasse": "74",
  "Valence": "26", "Romans-sur-Isère": "26", "Montélimar": "26", "Lyon": "69", "Villeurbanne": "69", "Saint-Étienne": "42",
  "Roanne": "42", "Gap": "05", "Bourg-en-Bresse": "01", "Marseille": "13", "Aix-en-Provence": "13", "Toulouse": "31",
  "Nice": "06", "Montpellier": "34", "Clermont-Ferrand": "63", "Dijon": "21", "Nîmes": "30", "Avignon": "84", "Perpignan": "66", "Toulon": "83",
};

/** week-end des barrages régionaux et départementaux (ICR AURA art. 2 ; CD38 : barrage le 8 mai 2027) */
const WEEKEND_BARRAGES: [string, string] = ["2027-05-08", "2027-05-09"];
/** phase 2 de la Pré-Régionale (calendrier du comité 2026-2027) */
const DATES_COMITE_PHASE2 = ["2027-01-31", "2027-04-04"];
/** phase finale du Top 12 à Clermont-Ferrand : demi-finales le 7 mai, finale le 8 */
const FINALE_TOP12: [string, string] = ["2027-05-07", "2027-05-08"];

const SAMEDIS_N2 = ["2026-09-19", "2026-10-03", "2026-11-07", "2026-11-28", "2026-12-19", "2027-01-16", "2027-01-30", "2027-03-20", "2027-04-03", "2027-04-17"];
const DIMANCHES_REGION = ["2026-10-04", "2026-11-08", "2026-11-29", "2026-12-20", "2027-01-31", "2027-03-21", "2027-04-04"];

/** les samedis des week-ends d'interclubs régionaux d'une saison (les rencontres se jouent le dimanche) */
export const weekendsInterclubsRegionaux = (saison: number): string[] => DIMANCHES_REGION.map(d => plusJours(d, 364 * saison - 1));

/** divisions et calendriers réels des équipes du GAB (saison 2026-2027) */
export const DIVISIONS: readonly Division[] = [
  { equipe: 1, division: "N2", libelle: "Interclubs nationaux N2 · poule 4", nombre: 6, dates: SAMEDIS_N2, series: ["N2", "N3", "N3", "R4"], villes: VILLES_NATIONALES, barrages: WEEKEND_BARRAGES },
  { equipe: 2, division: "PN", libelle: "Interclubs régionaux AURA · Pré-Nationale B", nombre: 8, dates: DIMANCHES_REGION, series: ["N3", "R4", "R4", "R5"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  { equipe: 3, division: "R1", libelle: "Interclubs régionaux AURA · Régionale 1 A", nombre: 8, dates: DIMANCHES_REGION, series: ["R4", "R5", "R5", "R6"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  { equipe: 4, division: "R2", libelle: "Interclubs régionaux AURA · Régionale 2 B", nombre: 8, dates: DIMANCHES_REGION, series: ["R5", "R6", "R6", "D7"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  { equipe: 5, division: "R3", libelle: "Interclubs régionaux AURA · Régionale 3 D", nombre: 6, dates: ["2026-10-04", "2026-11-08", "2026-12-20", "2027-01-31", "2027-04-04"], series: ["R6", "D7", "D7", "D8"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  { equipe: 6, division: "PR2", libelle: "Interclubs Comité 38 · Pré-Régionale PR2", nombre: 4, dates: ["2026-10-04", "2026-11-08", "2026-12-20"], series: ["D7", "D8", "D8", "D9"], villes: VILLES_REGION.slice(0, 11), phase2: DATES_COMITE_PHASE2 },
  // le départemental (ICBaD) : rencontres de 5 matchs en semaine, le soir, chez l'équipe qui reçoit
  { equipe: 7, division: "D2", libelle: "Interclubs Comité 38 · Départementale 2, groupe D", nombre: 5, series: ["D8", "D9", "P10", "P11"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL],
    dates: ["2026-10-12", "2026-10-15", "2026-11-09", "2026-11-26", "2026-11-30", "2026-12-14", "2027-01-04", "2027-01-06", "2027-01-18", "2027-02-01", "2027-03-01", "2027-03-15", "2027-03-30"] },
  { equipe: 8, division: "D3", libelle: "Interclubs Comité 38 · Départementale 3, groupe H", nombre: 6, series: ["D9", "P10", "P11", "P12"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL],
    dates: ["2026-10-12", "2026-10-28", "2026-11-05", "2026-11-16", "2026-11-19", "2026-11-23", "2026-11-27", "2026-11-30", "2026-12-01", "2026-12-07", "2026-12-09", "2026-12-14", "2027-01-04", "2027-01-18", "2027-02-01", "2027-03-01", "2027-03-15", "2027-03-29"] },
  { equipe: 9, division: "D4", libelle: "Interclubs Comité 38 · Départementale 4, groupe B", nombre: 5, series: ["P10", "P11", "P12", "NC"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL],
    dates: ["2026-10-29", "2026-11-10", "2026-11-17", "2026-11-19", "2026-11-24", "2026-12-01", "2026-12-15", "2026-12-16", "2027-01-04", "2027-01-18", "2027-02-01", "2027-03-01", "2027-03-15", "2027-03-30"] },
  { equipe: 10, division: "D4", libelle: "Interclubs Comité 38 · Départementale 4, groupe C", nombre: 5, series: ["P10", "P11", "P12", "NC"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL],
    dates: ["2026-10-16", "2026-10-30", "2026-11-10", "2026-11-19", "2026-11-27", "2026-12-03", "2026-12-07", "2026-12-11", "2027-01-04", "2027-01-18", "2027-02-01", "2027-03-01", "2027-03-15", "2027-03-30"] },
];

/** l'échelle des divisions, de la plus haute à la plus basse */
export const ECHELLE = ["Élite 1", "Élite 2", "N1", "N2", "N3", "PN", "R1", "R2", "R3", "PR1", "PR2", "D1", "D2", "D3", "D4"] as const;
/** une division : l'échelle à partir de 2027-2028, et le Top 12 de 2026-2027 (au niveau de l'Élite 1) */
export type NiveauIC = (typeof ECHELLE)[number] | "Top 12";
/** « Top 12 » (2026-2027) : au niveau de l'Élite 1 ; « PR » (anciennes sauvegardes) : la PR2 */
export const rangDivision = (d: string) => ECHELLE.indexOf((d === "PR" ? "PR2" : d === "Top 12" ? "Élite 1" : d) as (typeof ECHELLE)[number]);
/** divisions où la moitié des joueurs alignés doivent être JIFF (réforme des ICN) */
export const DIVISIONS_JIFF = ["Top 12", "Élite 1", "Élite 2", "N1"];

const SAMEDIS_NATIONAUX = SAMEDIS_N2;
const DATES_R3 = ["2026-10-04", "2026-11-08", "2026-12-20", "2027-01-31", "2027-04-04"];
const DATES_COMITE = ["2026-10-04", "2026-11-08", "2026-12-20"];
/** les soirs de rencontre du départemental, quand on ne connaît pas le vrai calendrier (des lundis, d'octobre à mars) */
const SOIRS_DEPARTEMENTAL = ["2026-10-12", "2026-11-02", "2026-11-16", "2026-11-30", "2026-12-14", "2027-01-11", "2027-01-25", "2027-02-08", "2027-03-01", "2027-03-15", "2027-03-29"];

/** format de chaque division (saison 2026-2027 ; décalé pour les saisons suivantes) */
const FORMATS: Record<NiveauIC, Omit<Division, "equipe" | "division">> = {
  "Top 12": { libelle: "Interclubs nationaux Top 12", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N1", "N1", "N2"], villes: VILLES_NATIONALES, deuxPoules: true, codes: [...CODES_TOP12], finale: FINALE_TOP12 },
  // à partir de 2027-2028 ; les divisions élites gardent les rencontres de 6 matchs du Top 12
  "Élite 1": { libelle: "Interclubs nationaux Élite 1", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N1", "N1", "N2"], villes: VILLES_NATIONALES, codes: [...CODES_TOP12] },
  "Élite 2": { libelle: "Interclubs nationaux Élite 2", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N1", "N2", "N2"], villes: VILLES_NATIONALES, codes: [...CODES_TOP12] },
  N1: { libelle: "Interclubs nationaux N1", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N2", "N2", "N3"], villes: VILLES_NATIONALES },
  N2: { libelle: "Interclubs nationaux N2", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N2", "N3", "N3", "R4"], villes: VILLES_NATIONALES },
  N3: { libelle: "Interclubs nationaux N3", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N3", "N3", "R4", "R4"], villes: VILLES_NATIONALES },
  PN: { libelle: "Interclubs régionaux AURA · Pré-Nationale", nombre: 8, dates: DIMANCHES_REGION, series: ["N3", "R4", "R4", "R5"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  R1: { libelle: "Interclubs régionaux AURA · Régionale 1", nombre: 8, dates: DIMANCHES_REGION, series: ["R4", "R5", "R5", "R6"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  R2: { libelle: "Interclubs régionaux AURA · Régionale 2", nombre: 8, dates: DIMANCHES_REGION, series: ["R5", "R6", "R6", "D7"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  R3: { libelle: "Interclubs régionaux AURA · Régionale 3", nombre: 6, dates: DATES_R3, series: ["R6", "D7", "D7", "D8"], villes: VILLES_REGION, barrages: WEEKEND_BARRAGES },
  PR1: { libelle: "Interclubs Comité 38 · Pré-Régionale PR1", nombre: 4, dates: DATES_COMITE, series: ["R6", "D7", "D7", "D8"], villes: VILLES_REGION.slice(0, 11), phase2: DATES_COMITE_PHASE2, barrages: WEEKEND_BARRAGES },
  PR2: { libelle: "Interclubs Comité 38 · Pré-Régionale PR2", nombre: 4, dates: DATES_COMITE, series: ["D7", "D8", "D8", "D9"], villes: VILLES_REGION.slice(0, 11), phase2: DATES_COMITE_PHASE2 },
  D1: { libelle: "Interclubs Comité 38 · Départementale 1", nombre: 4, dates: DATES_COMITE, series: ["D8", "D9", "D9", "P10"], villes: VILLES_REGION.slice(0, 11) },
  D2: { libelle: "Interclubs Comité 38 · Départementale 2", nombre: 6, dates: SOIRS_DEPARTEMENTAL, series: ["D8", "D9", "P10", "P11"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL] },
  D3: { libelle: "Interclubs Comité 38 · Départementale 3", nombre: 6, dates: SOIRS_DEPARTEMENTAL, series: ["D9", "P10", "P11", "P12"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL] },
  D4: { libelle: "Interclubs Comité 38 · Départementale 4", nombre: 6, dates: SOIRS_DEPARTEMENTAL, series: ["P10", "P11", "P12", "NC"], villes: VILLES_REGION.slice(0, 11), codes: [...CODES_DEPARTEMENTAL] },
};

/** la division d'une équipe du club pour une saison : format de l'échelle, dates décalées */
export function divisionPour(equipe: number, niveau: NiveauIC, saison: number): Division {
  // le Top 12 devient l'Élite 1 en 2027-2028
  const n: NiveauIC = (niveau as string) === "PR" ? "PR2" : niveau === "Top 12" && saison >= 1 ? "Élite 1" : niveau;
  const f = FORMATS[n];
  const decaler = (d: string) => plusJours(d, 364 * saison);
  // fin 2026-2027 : phases de classement et barrages du passage aux ICN 2027-2028
  const barrages = f.barrages ?? (saison === 0 && niveauDivision(n) === "national" ? WEEKEND_BARRAGES : undefined);
  return {
    ...f, equipe, division: n, libelle: f.libelle, dates: f.dates.map(decaler),
    ...(f.phase2 ? { phase2: f.phase2.map(decaler) } : {}), ...(barrages ? { barrages: [decaler(barrages[0]), decaler(barrages[1])] as [string, string] } : {}),
    ...(f.finale ? { finale: [decaler(f.finale[0]), decaler(f.finale[1])] as [string, string] } : {}),
  };
}

export interface BilanEquipeIC {
  equipe: number;
  division: string;
  rang: number;
  nombre: number;
  evolution: "montée" | "descente" | "maintien";
  nouvelle: NiveauIC;
}

/** l'évolution « ordinaire » d'une équipe selon son rang final (sans barrage) */
function evolutionOrdinaire(poule: PouleIC, rang: number, nombre: number, enMontee: boolean | null): BilanEquipeIC["evolution"] {
  const div = poule.division === "PR" ? "PR2" : poule.division;
  if (enMontee !== null) {
    // deux phases : les deux premiers de la poule de montée de PR2 montent, les deux derniers de la poule de maintien descendent
    if (enMontee) return rang <= 2 && div === "PR2" ? "montée" : "maintien";
    return rang >= 3 ? "descente" : "maintien";
  }
  if (niveauDivision(div) === "regional") {
    // ICR : le premier monte, le dernier descend (les deux derniers en R2) ; les autres places se jouent en barrage
    if (rang === 1) return "montée";
    if (rang === nombre || (div === "R2" && rang === nombre - 1)) return "descente";
    return "maintien";
  }
  return rang === 1 ? "montée" : rang === nombre ? "descente" : "maintien";
}

/**
 * passage aux ICN 2027-2028 (tableau de la FFBaD) : la division de destination
 * selon le rang et l'issue des phases de classement ou des barrages ; null
 * hors de ce cas
 */
function passageICN(poule: PouleIC, rang: number): (typeof ECHELLE)[number] | null {
  if ((poule.saison ?? 0) !== 0 || niveauDivision(poule.division) !== "national") return null;
  const b = poule.barrage;
  switch (poule.division) {
    case "Top 12":
      if (b?.type === "top12-n1" && b.issue) return b.issue === "monte" ? "Élite 1" : "Élite 2";
      return rang <= 2 ? "Élite 1" : "Élite 2";
    case "N1":
      if (b?.type === "top12-n1" && b.issue) return b.issue === "monte" ? "Élite 1" : "Élite 2";
      if (b?.type === "classement" && b.issue) return b.issue === "monte" ? "Élite 2" : "N1";
      return "N1";
    case "N2":
      if (b?.type === "classement" && b.issue) return b.issue === "monte" ? "N1" : "N2";
      return rang <= 2 ? "N1" : "N2";
    case "N3":
      if (b?.type === "classement" && b.issue) return b.issue === "monte" ? "N2" : "N3";
      return rang === 1 ? "N2" : rang >= 5 ? "PN" : "N3";
    default:
      return null;
  }
}

/**
 * fin de saison : montées et descentes selon le règlement de chaque division
 * et les barrages ; une équipe ne peut pas jouer au-dessus de celle qui la
 * précède dans le club
 */
export function bilanInterclubs(ic: Interclubs): BilanEquipeIC[] {
  const bilan = ic.poules.map((poule): BilanEquipeIC => {
    const gab = poule.equipes.find(e => e.gab != null)!;
    const cl = classementPoule(poule);
    const rang = cl.findIndex(l => l.equipe.id === gab.id) + 1;
    const r = Math.max(0, rangDivision(poule.division));
    const passage = passageICN(poule, rang);
    if (passage) {
      const n = rangDivision(passage);
      return { equipe: poule.equipeGab, division: poule.division, rang, nombre: cl.length, evolution: n < r ? "montée" : n > r ? "descente" : "maintien", nouvelle: passage };
    }
    const issue = poule.barrage?.issue;
    let evolution: BilanEquipeIC["evolution"] = issue ? (issue === "monte" ? "montée" : issue === "descend" ? "descente" : "maintien")
      : evolutionOrdinaire(poule, rang, cl.length, poule.groupes ? poule.groupes.montee.includes(gab.id) : null);
    if ((evolution === "montée" && r === 0) || (evolution === "descente" && r === ECHELLE.length - 1)) evolution = "maintien";
    return {
      equipe: poule.equipeGab, division: poule.division, rang, nombre: cl.length, evolution,
      nouvelle: ECHELLE[evolution === "montée" ? r - 1 : evolution === "descente" ? r + 1 : r],
    };
  }).sort((a, b) => a.equipe - b.equipe);
  for (let i = 1; i < bilan.length; i++) {
    if (rangDivision(bilan[i].nouvelle) < rangDivision(bilan[i - 1].nouvelle)) bilan[i] = { ...bilan[i], nouvelle: bilan[i - 1].nouvelle, evolution: bilan[i].evolution === "montée" ? "maintien" : bilan[i].evolution };
  }
  return bilan;
}

function equipeAdverse(h: Hasard, div: Division, ville: string, n: number): EquipeIC {
  // le niveau d'une équipe varie d'une série autour de celui de la division
  const decalage = entier(h, -1, 1);
  const serie = (i: number) => {
    const base = div.series[Math.min(div.series.length - 1, i)];
    const ordre = ["N1", "N2", "N3", "R4", "R5", "R6", "D7", "D8", "D9", "P10"];
    return ordre[Math.max(0, Math.min(ordre.length - 1, ordre.indexOf(base) - decalage))] as Classement;
  };
  const joueurs: JoueurAdverse[] = [];
  for (const [genre, nombre] of [["homme", 6], ["femme", 5]] as [Genre, number][]) {
    for (let i = 0; i < nombre; i++) {
      const cotes = {} as Cotes, niveau = {} as Cotes;
      for (const d of DISCIPLINES) {
        cotes[d] = coteDansSerie(h, serie(i), genre, d);
        niveau[d] = Math.max(400, Math.round(cotes[d] + gaussienne(h, 0, 100)));
      }
      // en divisions élites et en N1, quelques joueurs étrangers (non JIFF)
      const etranger = DIVISIONS_JIFF.includes(div.division) && h.suivant() < 0.25;
      joueurs.push({ id: `a${div.equipe}-${n}-${joueurs.length}`, nom: nomAleatoire(h, genre), genre, cotes, niveau, ...(etranger ? { jiff: false } : {}) });
    }
  }
  const forme = choisir(h, ["{v} Badminton", "BC {v}", "Volant {v}", "Badminton Club {v}", "Plumes de {v}"]);
  return { id: `e${div.equipe}-${n}`, nom: forme.replace("{v}", ville), sigle: sigleClub(h, DEPARTEMENTS[ville]), gab: null, joueurs };
}

/** le meilleur classement d'un joueur de la région, en rang (0 = NC … N1) */
const rangMeilleur = (p: ProfilRegional) => Math.max(...DISCIPLINES.map(d => CLASSEMENTS.indexOf(classementDeCote(p.cotes[d], p.genre, d) as never)));

/**
 * de vraies équipes de clubs de la région : celles dont les quatre meilleurs
 * hommes ont le classement moyen de la division, un club par division au plus,
 * jamais deux fois les mêmes joueurs dans la saison (`prises`) ; en
 * départementale, des clubs de l'Isère ; en nationale, la moitié de la poule au
 * plus (les autres clubs viennent d'autres régions, hors des données)
 */
function equipesReelles(h: Hasard, div: Division, nombre: number, prises: Set<string>, exclues: ReadonlySet<string> = new Set()): EquipeIC[] {
  const niveau = niveauDivision(div.division);
  if (niveau === "national") nombre = Math.min(nombre, Math.floor(div.nombre / 2));
  const cible = div.series.reduce((s, c) => s + CLASSEMENTS.indexOf(c as never), 0) / div.series.length;
  const force = (e: EquipeDeClub) => e.hommes.slice(0, 4).reduce((s, p) => s + rangMeilleur(p), 0) / 4;
  const possibles = equipesDesClubs()
    .filter(e => !prises.has(`${e.club}|${e.numero}`) && !exclues.has(`${e.club}|${e.numero}`) && (niveau !== "departemental" || e.club.endsWith("38")))
    .map(e => ({ e, ecart: Math.abs(force(e) - cible) + h.suivant() * 0.3 }))
    .filter(x => x.ecart <= 1)
    .sort((a, b) => a.ecart - b.ecart);
  const choisies: EquipeDeClub[] = [];
  for (const { e } of possibles) {
    if (choisies.length >= nombre) break;
    if (choisies.some(c => c.club === e.club)) continue;
    choisies.push(e);
  }
  return choisies.map((e, n): EquipeIC => {
    prises.add(`${e.club}|${e.numero}`);
    const joueurs = [...e.hommes, ...e.femmes].map((p, i): JoueurAdverse => {
      const niveau = {} as Cotes;
      for (const d of DISCIPLINES) niveau[d] = Math.max(400, Math.round(p.cotes[d] + gaussienne(h, 0, 100)));
      return { id: `a${div.equipe}-r${n}-${i}`, nom: p.nom, genre: p.genre, cotes: { ...p.cotes }, niveau };
    });
    const nom = CLUBS_REGIONAUX[e.club]?.nom ?? e.club;
    return { id: `e${div.equipe}-${n}`, nom: e.numero > 1 ? `${nom} ${e.numero}` : nom, sigle: e.club, gab: null, joueurs };
  });
}

/** rencontres aller-retour d'une poule (méthode du cercle), regroupées par date */
function calendrierPoule(div: Division, equipes: EquipeIC[], prefixe = ""): RencontreIC[] {
  const n = equipes.length;
  const ordre = [...equipes.map(e => e.id)];
  const tours: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const tour: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ordre[i], b = ordre[n - 1 - i];
      tour.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    tours.push(tour);
    ordre.splice(1, 0, ordre.pop()!);
  }
  const allerRetour = [...tours, ...tours.map(t => t.map(([a, b]) => [b, a] as [string, string]))];
  const parDate = allerRetour.length / div.dates.length;
  return allerRetour.flatMap((tour, k) => tour.map(([domicile, exterieur], i) => ({
    id: `${div.equipe}-${prefixe}${k + 1}-${i}`, date: div.dates[Math.floor(k / parDate)], journee: k + 1, domicile, exterieur, jouee: false,
  })));
}

/** les vraies poules du club pour une saison (ICBaD), quand on les a : par numéro d'équipe du GAB */
interface PouleReelle {
  titre: string; equipesGab: string[];
  equipes: { nom: string; code: string; club?: string; numero?: number }[];
  rencontres: { id: string; journee: number; date: string | null; heure: string | null; domicile: string; exterieur: string; lieu?: { salle: string; cp?: string; ville?: string } }[];
  /** division en deux phases : les autres poules de la phase 1 */
  autresPoules?: { titre: string; equipes: PouleReelle["equipes"]; rencontres: PouleReelle["rencontres"] }[];
}
const INTERCLUBS_REELS = interclubsReels as unknown as { saison: number; poules: PouleReelle[] };
/** saison du jeu (0 = 2026-2027) dont on a les vraies rencontres */
export const SAISON_REELLE = INTERCLUBS_REELS.saison - 2026;

/**
 * la vraie poule d'une équipe du GAB : les vraies équipes adverses (leurs
 * joueurs d'après la base régionale quand le club est de la ligue, générés
 * sinon) et le vrai calendrier (dates, journées, domicile, lieu). Les
 * résultats restent à jouer.
 */
/**
 * une vraie équipe de la région : ses joueurs d'après la base régionale (même
 * club, numéro le plus proche, pas déjà engagée ailleurs), générés sinon
 */
function equipeICReelle(h: Hasard, div: Division, e: EquipeLigue, id: string, n: number, prises: Set<string>, extra: Partial<EquipeIC> = {}): EquipeIC {
  const nom = e.numero && e.numero > 1 ? `${e.nom} ${e.numero}` : e.nom;
  const duClub = equipesDesClubs().filter(x => x.club === e.club && !prises.has(`${x.club}|${x.numero}`))
    .sort((a, b) => Math.abs(a.numero - (e.numero ?? 1)) - Math.abs(b.numero - (e.numero ?? 1)))[0];
  if (duClub) {
    prises.add(`${duClub.club}|${duClub.numero}`);
    const joueurs = [...duClub.hommes, ...duClub.femmes].map((p, i): JoueurAdverse => {
      const niveau = {} as Cotes;
      for (const d of DISCIPLINES) niveau[d] = Math.max(400, Math.round(p.cotes[d] + gaussienne(h, 0, 100)));
      return { id: `a${div.equipe}-r${n}-${i}`, nom: p.nom, genre: p.genre, cotes: { ...p.cotes }, niveau };
    });
    return { id, nom, sigle: e.club ?? e.code, gab: null, joueurs, code: e.code, ...extra };
  }
  const genere = equipeAdverse(h, div, choisir(h, div.villes), n);
  return { ...genere, id, nom, sigle: e.club ?? genere.sigle, code: e.code, ...extra };
}

function pouleReelle(h: Hasard, div: Division, prises: Set<string>): { equipes: EquipeIC[]; rencontres: RencontreIC[] } | null {
  const reelle = INTERCLUBS_REELS.poules.find(p => p.equipesGab.some(c => c.endsWith(`-GAB-${div.equipe}`)));
  if (!reelle) return null;
  const code = reelle.equipesGab.find(c => c.endsWith(`-GAB-${div.equipe}`))!;
  const ids = new Map<string, string>([[code, `gab-${div.equipe}`]]);
  // en deux phases, chaque poule de la phase 1 est un groupe (« 1A », « 1B ») : la phase 2 se forme d'après leurs classements
  const groupe = (titre: string) => (div.phase2 ? { groupe: `1${titre.match(/Poule (\w)\s*$/)?.[1] ?? "A"}` } : {});
  const equipes: EquipeIC[] = [{ id: `gab-${div.equipe}`, nom: `Grenoble Alpes Badminton ${div.equipe}`, sigle: "GAB38", gab: div.equipe, joueurs: [], code, ...groupe(reelle.titre) }];
  const autres = div.phase2 ? reelle.autresPoules ?? [] : [];
  const toutes = [...reelle.equipes.filter(x => x.code !== code).map(e => ({ e, titre: reelle.titre })), ...autres.flatMap(a => a.equipes.map(e => ({ e, titre: a.titre })))];
  toutes.forEach(({ e, titre }, n) => {
    const id = `e${div.equipe}-${n}`;
    ids.set(e.code, id);
    equipes.push(equipeICReelle(h, div, e, id, n, prises, groupe(titre)));
  });
  const rencontres = [reelle, ...autres].flatMap(p => p.rencontres).filter(r => r.date && ids.has(r.domicile) && ids.has(r.exterieur)).map((r): RencontreIC => ({
    id: `${div.equipe}-${r.id}`, date: r.date!, journee: r.journee, domicile: ids.get(r.domicile)!, exterieur: ids.get(r.exterieur)!, jouee: false,
    ...(r.lieu ? { lieu: r.lieu } : {}),
  }));
  return { equipes, rencontres };
}

/**
 * une division en deux phases dans la ligue (PR1, PR2) : la poule du club
 * (« 1A ») et l'autre (« 1B »), avec leurs vraies équipes ; la phase 2 se
 * formera d'après leurs classements
 */
function deuxPoulesDeLaLigue(h: Hasard, div: Division, ligue: Ligue, prises: Set<string>): { equipes: EquipeIC[]; rencontres: RencontreIC[] } | null {
  const poules = (ligue.divisions as Record<string, EquipeLigue[][]>)[div.division];
  const nous = poules?.find(p => p.some(e => e.code === codeGab(div.equipe)));
  const autre = poules?.find(p => p !== nous);
  if (!nous || !autre) return null;
  let n = 0;
  const a: EquipeIC[] = [{ id: `gab-${div.equipe}`, nom: `Grenoble Alpes Badminton ${div.equipe}`, sigle: "GAB38", gab: div.equipe, joueurs: [], code: codeGab(div.equipe), groupe: "1A" },
    ...nous.filter(e => e.code !== codeGab(div.equipe)).map(e => equipeICReelle(h, div, e, `e${div.equipe}-${n}`, n++, prises, { groupe: "1A" }))];
  const b = autre.map(e => equipeICReelle(h, div, e, `e${div.equipe}-${n}`, n++, prises, { groupe: "1B" }));
  if (a.length !== 4 || b.length !== 4) return null;
  return { equipes: [...a, ...b], rencontres: [...calendrierPoule(div, a, "A"), ...calendrierPoule(div, b, "B")] };
}

/** la poule d'une équipe du GAB dans la ligue (saisons suivantes) : ses vraies équipes, un calendrier généré */
function pouleDeLaLigue(h: Hasard, div: Division, ligue: Ligue, prises: Set<string>): EquipeIC[] | null {
  const poules = (ligue.divisions as Record<string, EquipeLigue[][]>)[div.division];
  const poule = poules?.find(p => p.some(e => e.code === codeGab(div.equipe)));
  if (!poule) return null;
  // une poule de la ligue peut être plus grande que le format par défaut (D1 à 6) : on la prend entière
  const autres = poule.filter(e => e.code !== codeGab(div.equipe)).slice(0, Math.max(div.nombre, poule.length) - 1);
  // une poule nationale incomplète : les montants des autres régions, qu'on ne connaît pas, sont générés
  const manquent = Math.max(0, div.nombre - 1 - autres.length);
  return [
    { id: `gab-${div.equipe}`, nom: `Grenoble Alpes Badminton ${div.equipe}`, sigle: "GAB38", gab: div.equipe, joueurs: [], code: codeGab(div.equipe) },
    ...autres.map((e, n) => equipeICReelle(h, div, e, `e${div.equipe}-${n}`, n, prises)),
    ...Array.from({ length: manquent }, (_, k) => equipeAdverse(h, div, choisir(h, div.villes), autres.length + k)),
  ];
}

export function genererInterclubs(h: Hasard, niveaux?: Record<number, NiveauIC>, saison = 0, ligue?: Ligue | null): Interclubs {
  const divisions = niveaux ? DIVISIONS.map(d => divisionPour(d.equipe, niveaux[d.equipe] ?? (d.division as NiveauIC), saison)) : DIVISIONS;
  // les équipes réelles des clubs de la région déjà engagées (une équipe ne joue que dans une division)
  const prises = new Set<string>();
  const clubsDeLaLigue = new Set(ligue ? Object.values(ligue.divisions).flat(2).map(e => equipeDuClub(e)).filter((x): x is NonNullable<typeof x> => !!x).map(x => `${x.club}|${x.numero}`) : []);
  return {
    ...(ligue ? { ligue } : {}),
    poules: divisions.map(div => {
      // la saison dont on a les vraies poules : vrais adversaires, vrai calendrier
      const reelle = saison === SAISON_REELLE && !div.deuxPoules ? pouleReelle(h, div, prises) : null;
      // les saisons suivantes, en régionale : la poule de la ligue (vraies équipes, montées et descentes)
      const deLaLigue = !reelle && ligue && !div.deuxPoules && !div.phase2 ? pouleDeLaLigue(h, div, ligue, prises) : null;
      const deuxDeLaLigue = !reelle && ligue && div.phase2 ? deuxPoulesDeLaLigue(h, div, ligue, prises) : null;
      if (deuxDeLaLigue) {
        return {
          equipeGab: div.equipe, division: div.division, libelle: div.libelle, saison, ...(div.barrages ? { datesBarrage: div.barrages } : {}),
          phase2: div.phase2, equipes: deuxDeLaLigue.equipes, rencontres: deuxDeLaLigue.rencontres,
        };
      }
      if (deLaLigue && deLaLigue.length >= 4) {
        return {
          equipeGab: div.equipe, division: div.division, libelle: div.libelle, saison, ...(div.barrages ? { datesBarrage: div.barrages } : {}),
          ...(div.codes ? { codes: div.codes } : {}), equipes: deLaLigue, rencontres: calendrierPoule({ ...div, nombre: deLaLigue.length }, deLaLigue),
        };
      }
      if (reelle) {
        return {
          equipeGab: div.equipe, division: div.division, libelle: div.libelle, saison, ...(div.barrages ? { datesBarrage: div.barrages } : {}),
          ...(div.codes ? { codes: div.codes } : {}), ...(div.phase2 ? { phase2: div.phase2 } : {}), equipes: reelle.equipes, rencontres: reelle.rencontres,
        };
      }
      const gab: EquipeIC = { id: `gab-${div.equipe}`, nom: `Grenoble Alpes Badminton ${div.equipe}`, sigle: "GAB38", gab: div.equipe, joueurs: [] };
      // tirage des villes adverses (mélange de Fisher-Yates)
      const melange = [...div.villes];
      for (let i = melange.length - 1; i > 0; i--) { const j = entier(h, 0, i); [melange[i], melange[j]] = [melange[j], melange[i]]; }
      const villes = melange.slice(0, div.nombre - 1);
      // de vraies équipes de clubs de la région quand il y en a au bon niveau, des équipes générées pour compléter
      // les équipes engagées dans la ligue régionale ne jouent pas aussi ailleurs
      const reelles = equipesReelles(h, div, div.nombre - 1, prises, clubsDeLaLigue);
      const equipes = [gab, ...reelles, ...villes.slice(reelles.length).map((v, i) => equipeAdverse(h, div, v, reelles.length + i))];
      const base = {
        equipeGab: div.equipe, division: div.division, libelle: div.libelle, saison, ...(div.barrages ? { datesBarrage: div.barrages } : {}),
        ...(div.codes ? { codes: div.codes } : {}), ...(div.finale ? { finale: { dates: div.finale } } : {}),
      };
      if (!div.phase2 && !div.deuxPoules) return { ...base, equipes, rencontres: calendrierPoule(div, equipes) };
      // deux poules jouées en même temps : celle du club (1A) et l'autre (1B)
      const a = equipes.map(e => ({ ...e, groupe: "1A" }));
      const b = melange.slice(div.nombre - 1, 2 * div.nombre - 1).map((v, i) => ({ ...equipeAdverse(h, div, v, div.nombre - 1 + i), groupe: "1B" }));
      return { ...base, equipes: [...a, ...b], rencontres: [...calendrierPoule(div, a, "A"), ...calendrierPoule(div, b, "B")], ...(div.phase2 ? { phase2: div.phase2 } : {}) };
    }),
  };
}

/** un joueur tel qu'il apparaît dans une composition */
export interface Aligne {
  id: string; nom: string; genre: Genre; cotes: Cotes; niveau: Cotes; mute?: boolean;
  /** style de jeu (le joueur) ; sinon tiré de son nom */ style?: StyleJeu;
  /** issu de la formation française (oui par défaut) */ jiff?: boolean;
}

/** complémentarité des styles d'une paire, en points de cote (rien en simple) */
export const bonusPaire = (js: readonly Aligne[]) => (js.length === 2 ? complementarite(js[0].style ?? styleDeNom(js[0].nom), js[1].style ?? styleDeNom(js[1].nom)) : 0);

/** au plus deux mutés par rencontre : les meilleurs jouent, les autres restent sur le banc */
export const sansMutesEnTrop = (joueurs: readonly Aligne[]): Aligne[] =>
  limiterMutes(joueurs, j => { const [a, b] = DISCIPLINE_COTES(j.cotes); return (a + b) / 2; });
const DISCIPLINE_COTES = (c: Cotes) => [c.simple, c.double, c.mixte].sort((x, y) => y - x);

// ---------------------------------------------------------------- composition d'un capitaine (le joueur)

/** une composition d'interclubs : pour chaque match, les identifiants des joueurs alignés */
export type CompositionIC = Partial<Record<CodeMatchIC, string[]>>;

/** les places d'une rencontre : chaque match, sa discipline, les genres des joueurs */
export function placesIC(codes: readonly CodeMatchIC[] = CODES_IC): { code: CodeMatchIC; discipline: Discipline; genres: Genre[] }[] {
  const genres: Record<CodeMatchIC, Genre[]> = {
    SH1: ["homme"], SH2: ["homme"], SD1: ["femme"], SD2: ["femme"], DH1: ["homme", "homme"], DD1: ["femme", "femme"], DX1: ["homme", "femme"], DX2: ["homme", "femme"],
  };
  return codes.map(code => ({ code, discipline: DISCIPLINE_DU_CODE[code], genres: genres[code] }));
}

/**
 * pourquoi une composition d'interclubs n'est pas réglementaire (null si elle
 * l'est) : joueurs présents aux bons genres, deux matchs au plus par joueur,
 * jamais deux dans la même discipline, n°1 devant n°2 (cotes), deux mutés au
 * plus ; un match laissé vide est perdu par forfait
 */
export function erreurCompositionIC(codes: readonly CodeMatchIC[], joueurs: readonly Aligne[], compo: CompositionIC): string | null {
  const de = new Map(joueurs.map(j => [j.id, j]));
  const parJoueur = new Map<string, Discipline[]>();
  const alignes = new Set<string>();
  for (const { code, discipline, genres } of placesIC(codes)) {
    const ids = (compo[code] ?? []).filter(Boolean);
    if (!ids.length) continue;
    if (ids.length !== genres.length) return `${code} : il manque un joueur (ou laisse le match vide)`;
    if (new Set(ids).size !== ids.length) return `${code} : le même joueur deux fois`;
    for (const [i, id] of ids.entries()) {
      const j = de.get(id);
      if (!j) return `${code} : ce joueur n'est pas disponible`;
      if (j.genre !== genres[i]) return `${code} : il faut ${genres[i] === "homme" ? "un homme" : "une femme"}`;
      const ds = parJoueur.get(id) ?? [];
      if (ds.includes(discipline)) return `${j.nom} : deux matchs dans la même discipline`;
      if (ds.length >= 2) return `${j.nom} : trois matchs (deux au plus)`;
      parJoueur.set(id, [...ds, discipline]);
      alignes.add(id);
    }
  }
  // la hiérarchie : le n°1 a une cote au moins égale à celle du n°2
  const cote = (code: CodeMatchIC) => { const ids = compo[code] ?? []; const d = DISCIPLINE_DU_CODE[code]; return ids.length ? moyenne(ids.map(id => de.get(id)?.cotes[d] ?? 0)) : null; };
  for (const [un, deux] of [["SH1", "SH2"], ["SD1", "SD2"], ["DX1", "DX2"]] as [CodeMatchIC, CodeMatchIC][]) {
    const c1 = cote(un), c2 = cote(deux);
    if (c1 != null && c2 != null && c2 > c1) return `${deux} devant ${un} : le n°1 doit avoir la meilleure cote (hiérarchie)`;
  }
  if ([...alignes].filter(id => de.get(id)?.mute).length > MAX_MUTES) return `plus de ${MAX_MUTES} joueurs mutés alignés`;
  return null;
}

/** une composition d'identifiants, en joueurs (les absents sont ignorés) */
export function alignerComposition(codes: readonly CodeMatchIC[], joueurs: readonly Aligne[], compo: CompositionIC): Record<CodeMatchIC, Aligne[]> {
  const de = new Map(joueurs.map(j => [j.id, j]));
  const res = Object.fromEntries(CODES_IC.map(c => [c, [] as Aligne[]])) as Record<CodeMatchIC, Aligne[]>;
  for (const code of codes) res[code] = (compo[code] ?? []).map(id => de.get(id)).filter((j): j is Aligne => !!j);
  return res;
}

/** au plus autant de joueurs non JIFF que de JIFF (la moitié au moins des alignés sont JIFF) : les meilleurs non JIFF jouent */
export function limiterNonJiff<T extends { jiff?: boolean; cotes: Cotes }>(joueurs: readonly T[]): T[] {
  const jiff = joueurs.filter(j => j.jiff !== false).length;
  const valeur = (j: T) => Math.max(j.cotes.simple, j.cotes.double, j.cotes.mixte);
  const gardes = joueurs.filter(j => j.jiff === false).sort((a, b) => valeur(b) - valeur(a)).slice(0, jiff);
  return joueurs.filter(j => j.jiff !== false || gardes.includes(j));
}

/** identifiant du joueur dans les compositions */
export const ID_JOUEUR = "joueur";

/** composition d'une équipe pour une rencontre : 8 matchs, 2 matchs au plus par joueur, jamais deux dans la même discipline */
export function composer(joueurs: Aligne[]): Record<CodeMatchIC, Aligne[]> {
  const nb = new Map<string, number>();
  const libre = (j: Aligne, deja: Aligne[]) => (nb.get(j.id) ?? 0) < 2 && !deja.includes(j);
  const prendre = (liste: Aligne[]) => { for (const j of liste) nb.set(j.id, (nb.get(j.id) ?? 0) + 1); return liste; };
  const par = (genre: Genre, d: Discipline) => joueurs.filter(j => j.genre === genre).sort((a, b) => b.cotes[d] - a.cotes[d]);
  const hommesS = par("homme", "simple"), femmesS = par("femme", "simple");
  const c = {} as Record<CodeMatchIC, Aligne[]>;
  c.SH1 = prendre(hommesS.slice(0, 1)); c.SH2 = prendre(hommesS.slice(1, 2));
  c.SD1 = prendre(femmesS.slice(0, 1)); c.SD2 = prendre(femmesS.slice(1, 2));
  // une paire incomplète n'est pas alignée (le match sera perdu par forfait)
  const paire = (liste: Aligne[]) => (liste.length === 2 ? prendre(liste) : []);
  c.DH1 = paire(par("homme", "double").filter(j => libre(j, [])).slice(0, 2));
  c.DD1 = paire(par("femme", "double").filter(j => libre(j, [])).slice(0, 2));
  const mixtes: Aligne[] = [];
  for (const code of ["DX1", "DX2"] as const) {
    const h = par("homme", "mixte").find(j => libre(j, mixtes));
    const f = par("femme", "mixte").find(j => libre(j, mixtes));
    if (!h || !f) { c[code] = []; continue; }
    mixtes.push(h, f);
    c[code] = prendre([h, f]);
  }
  return c;
}

const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** points de cote d'un camp sur un match joué (recalculés d'après les cotes du match) */
export function pointsDuMatch(m: MatchIC, k: 0 | 1): Record<string, number> {
  const d = DISCIPLINE_DU_CODE[m.code];
  const [moi, adv] = [m.cotes[k], m.cotes[1 - k]], gagne = m.vainqueur === k;
  if (!m.sets.length || !moi.length || !adv.length) return {};
  if (d === "simple") return { [m.joueurs[k][0]]: pointsMatchSimple(moi[0], adv[0], gagne) };
  if (moi.length !== 2 || adv.length !== 2) return {};
  const pts = pointsMatchDouble([moi[0], moi[1]], [adv[0], adv[1]], gagne);
  return { [m.joueurs[k][0]]: pts[0], [m.joueurs[k][1]]: pts[1] };
}

/** bonus de temps de jeu par rencontre manquée (en matchs gagnés espérés), plafonné */
export const BONUS_TEMPS_DE_JEU = 0.12;
const PLAFOND_TEMPS_DE_JEU = 0.3;

/**
 * l'envie de faire jouer chacun : plus un joueur a manqué de rencontres de son
 * équipe cette saison, plus le capitaine pense à lui
 */
export function tempsDeJeuDansLaPoule(poule: PouleIC, equipe: EquipeIC, joueurs: readonly Aligne[]): Map<string, number> {
  const jouees = poule.rencontres.filter(r => r.jouee && (r.domicile === equipe.id || r.exterieur === equipe.id));
  const res = new Map<string, number>();
  for (const j of joueurs) {
    const presences = jouees.filter(r => (r.matchs ?? []).some(m => m.joueurs[r.domicile === equipe.id ? 0 : 1].includes(j.id))).length;
    res.set(j.id, Math.min(PLAFOND_TEMPS_DE_JEU, BONUS_TEMPS_DE_JEU * (jouees.length - presences)));
  }
  return res;
}

/** toutes les combinaisons de k éléments d'une liste */
function combinaisons<T>(xs: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (xs.length < k) return [];
  const [tete, ...reste] = xs;
  return [...combinaisons(reste, k - 1).map(c => [tete, ...c]), ...combinaisons(reste, k)];
}

/**
 * la composition du capitaine : il cherche à gagner le plus de matchs possible
 * face à la composition probable de l'adversaire, d'après les cotes. Il peut
 * donc économiser un joueur sur le simple pour le garder pour un mixte serré,
 * ou lui faire jouer les deux doubles, ce qui ouvre des places aux autres.
 * Les règles restent celles de la composition : 2 matchs au plus par joueur,
 * jamais deux dans la même discipline, n°1 devant n°2 (cotes).
 */
export function composerPourGagner(
  nous: Aligne[], eux: Record<CodeMatchIC, Aligne[]>, tempsDeJeu: ReadonlyMap<string, number> = new Map(),
): Record<CodeMatchIC, Aligne[]> {
  const hommes = nous.filter(j => j.genre === "homme"), femmes = nous.filter(j => j.genre === "femme");
  // le capitaine sait quelles paires se complètent
  const cote = (js: Aligne[], d: Discipline) => moyenne(js.map(j => j.cotes[d])) + bonusPaire(js);
  // un match qu'il n'aligne pas est perdu ; un match que l'adversaire ne peut pas présenter est gagné
  // le capitaine tient aussi au temps de jeu : celui qui a peu joué passe devant, à valeur proche
  const envie = (js: Aligne[]) => js.reduce((a, j) => a + (tempsDeJeu.get(j.id) ?? 0), 0);
  const chance = (code: CodeMatchIC, js: Aligne[]) => {
    const d = DISCIPLINE_DU_CODE[code];
    if (!js.length) return 0;
    return (eux[code].length ? probaVictoire(cote(js, d), cote(eux[code], d), d) : 1) + envie(js);
  };
  const ordre = (js: Aligne[], d: Discipline) => [...js].sort((a, b) => b.cotes[d] - a.cotes[d]);
  // les simples et le double d'un genre, pour ceux qui restent disponibles après les mixtes
  const meilleursSimplesEtDouble = (joueurs: Aligne[], codes: [CodeMatchIC, CodeMatchIC, CodeMatchIC], dejaMixte: Set<string>) => {
    let meilleur = { valeur: -1, simples: [] as Aligne[], double: [] as Aligne[] };
    const nbSimples = Math.min(2, joueurs.length);
    for (const simples of combinaisons(joueurs, nbSimples)) {
      const s = ordre(simples, "simple");
      const vSimples = chance(codes[0], s.slice(0, 1)) + chance(codes[1], s.slice(1, 2));
      // le double : jamais plus de deux matchs (un simple et un mixte déjà joués interdisent le double)
      const libres = joueurs.filter(j => !(simples.includes(j) && dejaMixte.has(j.id)));
      const paires = libres.length >= 2 ? combinaisons(libres, 2) : [[]];
      for (const paire of paires) {
        const v = vSimples + chance(codes[2], paire);
        if (v > meilleur.valeur) meilleur = { valeur: v, simples: s, double: paire };
      }
    }
    return meilleur;
  };
  let meilleure: { valeur: number; c: Record<CodeMatchIC, Aligne[]> } | null = null;
  const nbMixtes = Math.min(2, hommes.length, femmes.length);
  for (const h of combinaisons(hommes, nbMixtes)) for (const f of combinaisons(femmes, nbMixtes)) {
    const appariements = nbMixtes === 2 ? [[[h[0], f[0]], [h[1], f[1]]], [[h[0], f[1]], [h[1], f[0]]]] : nbMixtes === 1 ? [[[h[0], f[0]]]] : [[]];
    for (const paires of appariements) {
      const triees = [...paires].sort((a, b) => cote(b, "mixte") - cote(a, "mixte"));
      const vMixtes = chance("DX1", triees[0] ?? []) + chance("DX2", triees[1] ?? []);
      const enMixte = new Set(triees.flat().map(j => j.id));
      const mh = meilleursSimplesEtDouble(hommes, ["SH1", "SH2", "DH1"], enMixte);
      const mf = meilleursSimplesEtDouble(femmes, ["SD1", "SD2", "DD1"], enMixte);
      const valeur = vMixtes + mh.valeur + mf.valeur;
      if (!meilleure || valeur > meilleure.valeur + 1e-9) {
        meilleure = {
          valeur,
          c: {
            SH1: mh.simples.slice(0, 1), SH2: mh.simples.slice(1, 2), SD1: mf.simples.slice(0, 1), SD2: mf.simples.slice(1, 2),
            DH1: mh.double, DD1: mf.double, DX1: triees[0] ?? [], DX2: triees[1] ?? [],
          },
        };
      }
    }
  }
  return meilleure?.c ?? composer(nous);
}

/**
 * joue les rencontres d'interclubs d'une date ; renvoie les interclubs mis à
 * jour et les points de cote gagnés ou perdus par les joueurs du GAB
 */
export function jouerRencontres(
  h: Hasard, ic: Interclubs, effectif: MembreClub[], date: string, joueur?: { equipe: number; aligne: Aligne },
  /** compositions fixées par le joueur capitaine, par rencontre */
  compositions: Readonly<Record<string, CompositionIC>> = {},
): { interclubs: Interclubs; points: Map<string, Partial<Cotes>>; jouees: { poule: PouleIC; rencontre: RencontreIC }[] } {
  const points = new Map<string, Partial<Cotes>>();
  const jouees: { poule: PouleIC; rencontre: RencontreIC }[] = [];
  const ajouter = (id: string, d: Discipline, v: number) => {
    const p = points.get(id) ?? {};
    p[d] = (p[d] ?? 0) + v;
    points.set(id, p);
  };
  const poules = ic.poules.map(poule => {
    if (!poule.rencontres.some(r => r.date === date && !r.jouee)) return poule;
    const joueursDe = (id: string): Aligne[] => {
      const e = poule.equipes.find(x => x.id === id)!;
      if (e.gab == null) return e.joueurs;
      const membres: Aligne[] = effectif.filter(m => m.equipe === e.gab);
      return sansMutesEnTrop(joueur?.equipe === e.gab ? [...membres, joueur.aligne] : membres);
    };
    const rencontres = poule.rencontres.map(r => {
      if (r.date !== date || r.jouee) return r;
      // en divisions élites et en N1 : la moitié au moins de JIFF
      const aligner = (id: string) => (DIVISIONS_JIFF.includes(poule.division) ? limiterNonJiff(joueursDe(id)) : joueursDe(id));
      const temps = (id: string) => tempsDeJeuDansLaPoule(poule, poule.equipes.find(e => e.id === id)!, aligner(id));
      // chaque capitaine du GAB compose pour gagner face à la composition probable de l'adversaire
      const probables = [composer(aligner(r.domicile)), composer(aligner(r.exterieur))];
      const estGab = (id: string) => poule.equipes.find(e => e.id === id)!.gab != null;
      // le joueur capitaine a fixé sa composition : elle est jouée si elle reste réglementaire avec les présents
      const codesRencontre = poule.codes ?? CODES_IC;
      const duCapitaine = (id: string) => {
        const c = compositions[r.id];
        return c && !erreurCompositionIC(codesRencontre, aligner(id), c) ? alignerComposition(codesRencontre, aligner(id), c) : null;
      };
      const compo = [
        estGab(r.domicile) ? duCapitaine(r.domicile) ?? composerPourGagner(aligner(r.domicile), probables[1], temps(r.domicile)) : probables[0],
        estGab(r.exterieur) ? duCapitaine(r.exterieur) ?? composerPourGagner(aligner(r.exterieur), probables[0], temps(r.exterieur)) : probables[1],
      ];
      const gab = [poule.equipes.find(e => e.id === r.domicile)!.gab != null, poule.equipes.find(e => e.id === r.exterieur)!.gab != null];
      const matchs: MatchIC[] = [];
      for (const code of poule.codes ?? CODES_IC) {
        const [a, b] = [compo[0][code], compo[1][code]];
        if (!a.length && !b.length) continue;
        const d = DISCIPLINE_DU_CODE[code];
        // une équipe qui ne peut pas présenter le match le perd par forfait (sans points de cote)
        if (!a.length || !b.length) {
          matchs.push({
            code, joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.length ? a.map(j => j.nom) : ["forfait"], b.length ? b.map(j => j.nom) : ["forfait"]],
            cotes: [a.map(j => j.cotes[d]), b.map(j => j.cotes[d])], sets: [], vainqueur: a.length ? 0 : 1,
          });
          continue;
        }
        // en double, la complémentarité des styles de chaque paire compte
        const p = probaVictoire(moyenne(a.map(j => j.niveau[d])) + bonusPaire(a) + gaussienne(h, 0, 50), moyenne(b.map(j => j.niveau[d])) + bonusPaire(b) + gaussienne(h, 0, 50), d);
        const { vainqueur, sets } = tirerMatch(h, p);
        const v: 0 | 1 = vainqueur === "a" ? 0 : 1;
        const parMatch: Record<string, number> = {};
        // points de cote des joueurs du GAB (interclubs : coefficient 1)
        [a, b].forEach((camp, k) => {
          if (!gab[k]) return;
          const adv = k === 0 ? b : a, gagne = v === k;
          if (d === "simple") parMatch[camp[0].id] = pointsMatchSimple(camp[0].cotes[d], adv[0].cotes[d], gagne);
          else if (camp.length === 2 && adv.length === 2) {
            const pts = pointsMatchDouble([camp[0].cotes[d], camp[1].cotes[d]], [adv[0].cotes[d], adv[1].cotes[d]], gagne);
            parMatch[camp[0].id] = pts[0]; parMatch[camp[1].id] = pts[1];
          }
        });
        for (const [id, pts] of Object.entries(parMatch)) ajouter(id, d, pts);
        matchs.push({
          code, joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.map(j => j.nom), b.map(j => j.nom)],
          cotes: [a.map(j => j.cotes[d]), b.map(j => j.cotes[d])], sets, vainqueur: v, ...(Object.keys(parMatch).length ? { points: parMatch } : {}),
        });
      }
      const score: [number, number] = [matchs.filter(m => m.vainqueur === 0).length, matchs.filter(m => m.vainqueur === 1).length];
      const jouee: RencontreIC = { ...r, jouee: true, score, matchs };
      jouees.push({ poule, rencontre: jouee });
      return jouee;
    });
    return { ...poule, rencontres };
  });
  return { interclubs: { ...ic, poules }, points, jouees };
}

export interface LigneClassementIC {
  equipe: EquipeIC;
  joues: number; victoires: number; nuls: number; defaites: number;
  points: number; matchsGagnes: number; matchsPerdus: number;
  setsGagnes: number; setsPerdus: number; pointsGagnes: number; pointsPerdus: number;
}

/** les équipes dont on affiche le classement : la poule de phase en cours du club (sans les équipes de barrage) */
export function groupeCourant(poule: PouleIC): string[] {
  const gab = poule.equipes.find(e => e.gab != null);
  if (gab && poule.groupes) return poule.groupes.montee.includes(gab.id) ? poule.groupes.montee : poule.groupes.maintien;
  if (gab?.groupe) return poule.equipes.filter(e => e.groupe === gab.groupe).map(e => e.id);
  return poule.equipes.filter(e => !e.role).map(e => e.id);
}

/** points d'une rencontre au classement : un point par match gagné (ICN, ICR et CD38 2026-2027), mixte en or exclu */
export function pointsRencontre(r: Pick<RencontreIC, "matchs" | "score">, k: 0 | 1): number {
  const or = r.matchs?.find(m => m.code === "MO");
  return (r.score?.[k] ?? 0) - (or && or.vainqueur === k ? 1 : 0);
}

/**
 * classement d'un groupe d'équipes (par défaut, celui où joue le club) sur
 * les rencontres qui les opposent : points, puis écart de matchs, de sets et
 * de points (ICR art. 19, CD38 art. 14)
 */
export function classementPoule(poule: PouleIC, ids: readonly string[] = groupeCourant(poule)): LigneClassementIC[] {
  const garder = new Set(ids);
  const lignes = new Map(poule.equipes.filter(e => garder.has(e.id)).map(e => [e.id, {
    equipe: e, joues: 0, victoires: 0, nuls: 0, defaites: 0, points: 0, matchsGagnes: 0, matchsPerdus: 0, setsGagnes: 0, setsPerdus: 0, pointsGagnes: 0, pointsPerdus: 0,
  }]));
  for (const r of poule.rencontres.filter(x => x.jouee && x.score && garder.has(x.domicile) && garder.has(x.exterieur))) {
    const [sa, sb] = r.score!;
    for (const [id, k, pour, contre] of [[r.domicile, 0, sa, sb], [r.exterieur, 1, sb, sa]] as [string, 0 | 1, number, number][]) {
      const l = lignes.get(id)!;
      l.joues++; l.matchsGagnes += pour; l.matchsPerdus += contre;
      if (pour > contre) l.victoires++; else if (pour === contre) l.nuls++; else l.defaites++;
      l.points += pointsRencontre(r, k);
      for (const m of r.matchs ?? []) for (const s of m.sets) {
        const [moi, lui] = k === 0 ? [s.a, s.b] : [s.b, s.a];
        if (moi > lui) l.setsGagnes++; else l.setsPerdus++;
        l.pointsGagnes += moi; l.pointsPerdus += lui;
      }
    }
  }
  return [...lignes.values()].sort((a, b) => b.points - a.points || (b.matchsGagnes - b.matchsPerdus) - (a.matchsGagnes - a.matchsPerdus)
    || (b.setsGagnes - b.setsPerdus) - (a.setsGagnes - a.setsPerdus) || (b.pointsGagnes - b.pointsPerdus) - (a.pointsGagnes - a.pointsPerdus));
}

/** vainqueur d'une rencontre : au score (mixte en or compris), puis aux sets et aux points */
export function vainqueurRencontre(r: RencontreIC): 0 | 1 {
  const [a, b] = r.score ?? [0, 0];
  if (a !== b) return a > b ? 0 : 1;
  let sets = 0, pts = 0;
  for (const m of r.matchs ?? []) for (const s of m.sets) { sets += s.a > s.b ? 1 : -1; pts += s.a - s.b; }
  return sets !== 0 ? (sets > 0 ? 0 : 1) : pts >= 0 ? 0 : 1;
}

// ---------------------------------------------------------------- phase 2 de la Pré-Régionale

/**
 * phase 1 terminée : poule de montée (les deux premiers de chaque poule) et
 * de maintien (les deux derniers), en aller-retour contre les équipes de
 * l'autre poule ; les rencontres contre l'équipe qui accompagne restent acquises
 */
export function preparerPhase2(poule: PouleIC): PouleIC {
  if (!poule.phase2 || poule.groupes || !poule.rencontres.filter(r => !r.phase).every(r => r.jouee)) return poule;
  const ordre = (g: string) => classementPoule(poule, poule.equipes.filter(e => e.groupe === g).map(e => e.id)).map(l => l.equipe.id);
  const [a, b] = [ordre("1A"), ordre("1B")];
  const groupes = { montee: [a[0], b[0], a[1], b[1]], maintien: [a[2], b[2], a[3], b[3]] };
  const rencontres: RencontreIC[] = [];
  for (const [nom, ids] of Object.entries(groupes)) {
    const [a1, b1, a2, b2] = ids;
    const tours: [string, string][][] = [[[a1, b1], [a2, b2]], [[a1, b2], [a2, b1]]];
    poule.phase2.forEach((date, d) => tours.forEach((tour, t) => tour.forEach(([x, y], i) => rencontres.push({
      id: `${poule.equipeGab}-P2${nom}-${d}${t}${i}`, date, journee: 7 + 2 * d + t, phase: "phase2",
      domicile: d === 0 ? x : y, exterieur: d === 0 ? y : x, jouee: false,
    }))));
  }
  return { ...poule, groupes, rencontres: [...poule.rencontres, ...rencontres] };
}

// ---------------------------------------------------------------- barrages de mai

/**
 * un adversaire de barrage réel : d'après le rôle (« 3e de R1 (autre poule) »,
 * « 6e de R2 », « 2e de R3 »…), l'équipe classée à cette place dans la ligue
 * (classements simulés hors des poules du club) ; null si on ne la connaît pas
 */
function adversaireBarrageReel(h: Hasard, poule: PouleIC, niveau: NiveauIC, role: string, toutes: readonly PouleIC[], ligue: Ligue | undefined, exclus: ReadonlySet<string>, n: number): EquipeIC | null {
  if (!ligue) return null;
  const rangs = /perdant du barrage de maintien/.test(role) ? [6, 7] : /barrage d'accession|barrages des 2es/.test(role) ? [2, 3] : /^1er/.test(role) ? [1]
    : /^3e ou 4e/.test(role) ? [3, 4] : [Number(role.match(/^(\d+)e/)?.[1] ?? 0)];
  if (!rangs[0]) return null;
  const classementJoue = (n: number) => {
    const q = toutes.find(x => x.equipeGab === n);
    return q ? classementPoule(q).map(l => l.equipe.code ?? "") : null;
  };
  const classements = classementsLigue(ligue, ligue.graine ?? 0, classementJoue);
  const cle = `${ligue.graine ?? 0}|${poule.equipeGab}|${role}|barrage`;
  const rang = rangs[Math.floor(aleaDeCle(cle) * rangs.length)];
  const e = equipeAuRang(classements, niveau, rang, codeGab(poule.equipeGab), cle, exclus);
  if (!e) return null;
  const div = { ...FORMATS[niveau], equipe: poule.equipeGab, division: niveau };
  return { ...equipeICReelle(h, div, e, `e${poule.equipeGab}-b${n}`, n, new Set()), role };
}

/** une équipe adverse de barrage générée, au niveau d'une division */
function adversaireBarrageGenere(h: Hasard, poule: PouleIC, niveau: NiveauIC, role: string, n: number): EquipeIC {
  const f = FORMATS[niveau];
  const prises = poule.equipes.map(e => e.nom);
  const villes = f.villes.filter(v => !prises.some(x => x.endsWith(v)));
  return { ...equipeAdverse(h, { ...f, equipe: poule.equipeGab, division: niveau }, choisir(h, villes.length ? villes : f.villes), n), role };
}

const rangDans = (poule: PouleIC, id: string) => classementPoule(poule).findIndex(l => l.equipe.id === id) + 1;

/**
 * le week-end des barrages, une fois la saison régulière terminée : prévoit
 * le premier tour selon le rang de l'équipe, puis le second selon le
 * résultat, et note l'issue (ICR AURA art. 2 et annexes 2 à 5 ; le champion
 * de PR1 joue l'accession à la R3)
 */
export function avancerBarrages(h: Hasard, poule: PouleIC, toutes: readonly PouleIC[], ligue?: Ligue): PouleIC {
  // les adversaires de barrage : les vraies équipes de la ligue à ce rang quand on les connaît, jamais deux fois la même
  const dejaPris = new Set(poule.equipes.map(e => e.code).filter((c): c is string => !!c));
  // un numéro par adversaire créé : plusieurs adversaires d'une même poule de barrage n'ont jamais le même identifiant
  let numero = 100 + poule.equipes.filter(e => e.role).length;
  const adversaireBarrage = (h: Hasard, poule: PouleIC, niveau: NiveauIC, role: string) => {
    const n = numero++;
    const reel = adversaireBarrageReel(h, poule, niveau, role, toutes, ligue, dejaPris, n);
    if (reel?.code) dejaPris.add(reel.code);
    return reel ?? adversaireBarrageGenere(h, poule, niveau, role, n);
  };
  if (!poule.datesBarrage || poule.barrage?.issue) return poule;
  if (poule.phase2 && !poule.groupes) return poule;
  if (!poule.rencontres.filter(r => r.phase !== "barrage").every(r => r.jouee)) return poule;
  const gab = poule.equipes.find(e => e.gab != null)!;
  const div = poule.division === "PR" ? "PR2" : poule.division;
  const r = rangDivision(div);
  const dessus = ECHELLE[Math.max(0, r - 1)], dessous = ECHELLE[Math.min(ECHELLE.length - 1, r + 1)];
  const [samedi, dimanche] = poule.datesBarrage;
  const ajouter = (q: PouleIC, adv: EquipeIC[], rencontres: RencontreIC[], barrage: BarrageIC): PouleIC =>
    ({ ...q, equipes: [...q.equipes, ...adv], rencontres: [...q.rencontres, ...rencontres], barrage });
  const contre = (adv: EquipeIC, date: string, k: number, libelle: string): RencontreIC => ({
    id: `${poule.equipeGab}-B${k}`, date, journee: 0, phase: "barrage", libelle,
    domicile: k % 2 ? adv.id : gab.id, exterieur: k % 2 ? gab.id : adv.id, jouee: false,
  });
  const gagne = (rc: RencontreIC) => vainqueurRencontre(rc) === (rc.domicile === gab.id ? 0 : 1);
  const barrages = poule.rencontres.filter(x => x.phase === "barrage" && (x.domicile === gab.id || x.exterieur === gab.id));

  if (!poule.barrage) {
    const rang = rangDans(poule, gab.id);
    const base = { dates: poule.datesBarrage, etape: 1 } as const;
    // l'équipe du dessus du club dans la division visée doit pouvoir monter (art. 3-3)
    const auDessus = toutes.find(q => q.equipeGab === poule.equipeGab - 1);
    const accessionPermise = !(auDessus && rangDivision(auDessus.division) === r - 1 && rangDans(auDessus, auDessus.equipes.find(e => e.gab != null)!.id) > 3);
    if ((poule.saison ?? 0) === 0 && niveauDivision(div) === "national") {
      // passage aux ICN 2027-2028 (tableau de la FFBaD) : phases de classement entre équipes du même rang
      const classement = (rangVise: number, taille: number, vers: string) => {
        const adv = Array.from({ length: taille - 1 }, () => adversaireBarrage(h, poule, div as NiveauIC, `${rangVise}e d'une autre poule de ${div}`));
        return pouleDeBarrage(poule, gab, adv, "classement", `Phase de classement de ${div} (montée en ${vers})`);
      };
      if (div === "N2" && rang === 3) return classement(3, 6, "N1");
      if (div === "N3" && rang === 2) return classement(2, 6, "N2");
      if (div === "N1" && rang === 2) return classement(2, 4, "Élite 2");
      if ((div === "Top 12" && (rang === 3 || rang === 4)) || (div === "N1" && rang === 1)) {
        const adv = [adversaireBarrage(h, poule, "Top 12", "3e ou 4e de poule de Top 12"), adversaireBarrage(h, poule, div === "N1" ? "Top 12" : "N1", div === "N1" ? "3e ou 4e de poule de Top 12" : "1er de N1"),
          adversaireBarrage(h, poule, "N1", "1er de N1")];
        return pouleDeBarrage(poule, gab, adv, "top12-n1", "Barrages Top 12/N1 (accès à l'Élite 1)");
      }
      return poule;
    }
    if (div === "PR1" && poule.groupes?.montee.includes(gab.id) && rang === 1) {
      // champion d'Isère : poule de 4 de l'accession à la R3, avec un 5e de R3 et deux champions départementaux
      const adv = [adversaireBarrage(h, poule, "R3", "5e de R3"), adversaireBarrage(h, poule, "PR1", "champion départemental"), adversaireBarrage(h, poule, "PR1", "champion départemental")];
      return pouleDeBarrage(poule, gab, adv, "acces-r3", "Barrage d'accession en R3 (champion d'Isère)");
    }
    if (div === "R3" && rang === 5) {
      const adv = [adversaireBarrage(h, poule, "R3", "5e de R3"), adversaireBarrage(h, poule, "PR1", "champion départemental"), adversaireBarrage(h, poule, "PR1", "champion départemental")];
      return pouleDeBarrage(poule, gab, adv, "acces-r3", "Barrage de maintien en R3 (poule des champions départementaux)");
    }
    if (["R1", "R2", "R3"].includes(div) && (div === "R3" ? rang === 2 : rang === 2 || rang === 3) && accessionPermise) {
      const role = div === "R3" ? "2e de R3 (autre poule)" : `${rang === 2 ? 3 : 2}e de ${div} (autre poule)`;
      const adv = adversaireBarrage(h, poule, div as NiveauIC, role);
      return ajouter(poule, [adv], [contre(adv, samedi, 1, `Barrage d'accession en ${dessus} · 1er tour`)], { type: "accession", ...base });
    }
    if (["PN", "R1"].includes(div) && (rang === 6 || rang === 7) || (div === "R2" && rang === 6)) {
      const adv = div === "R2" ? adversaireBarrage(h, poule, "R3", "vainqueur des barrages des 2es de R3")
        : adversaireBarrage(h, poule, div as NiveauIC, `${rang === 6 ? 7 : 6}e de ${div} (autre poule)`);
      return ajouter(poule, [adv], [contre(adv, div === "R2" ? dimanche : samedi, 1, `Barrage de maintien en ${div}${div === "R2" ? "" : " · 1er tour"}`)], { type: "maintien", ...base });
    }
    return poule;
  }

  const b = poule.barrage;
  if (!barrages.every(x => x.jouee)) return poule;
  if (b.type === "acces-r3" || b.type === "classement" || b.type === "top12-n1") {
    // poule : les deux premiers ont gagné leur place
    const ids = [gab.id, ...poule.equipes.filter(e => e.role).map(e => e.id)];
    const top2 = classementPoule(poule, ids).slice(0, 2).some(l => l.equipe.id === gab.id);
    if (b.type !== "acces-r3") return { ...poule, barrage: { ...b, issue: top2 ? "monte" : "reste" } };
    const monteSiTop = poule.rencontres.some(x => x.libelle?.includes("champion d'Isère"));
    return { ...poule, barrage: { ...b, issue: top2 ? (monteSiTop ? "monte" : "reste") : monteSiTop ? "reste" : "descend" } };
  }
  const dernier = barrages[barrages.length - 1];
  const victoire = gagne(dernier);
  if (b.type === "accession") {
    if (!victoire) return { ...poule, barrage: { ...b, issue: "reste" } };
    if (b.etape === 2) return { ...poule, barrage: { ...b, issue: "monte" } };
    const role = div === "R3" ? "6e de R2" : `perdant du barrage de maintien de ${dessus}`;
    const adv = adversaireBarrage(h, poule, dessus, role);
    return ajouter(poule, [adv], [contre(adv, dimanche, 2, `Barrage d'accession en ${dessus} · 2e tour`)], { ...b, etape: 2 });
  }
  // maintien
  if (victoire) return { ...poule, barrage: { ...b, issue: "reste" } };
  if (b.etape === 2 || div === "R2") return { ...poule, barrage: { ...b, issue: "descend" } };
  const adv = adversaireBarrage(h, poule, dessous, `vainqueur du barrage d'accession de ${dessous}`);
  return ajouter(poule, [adv], [contre(adv, dimanche, 2, `Barrage de maintien en ${div} · 2e tour`)], { ...b, etape: 2 });
}

// ---------------------------------------------------------------- phase finale du Top 12

/** les deux premiers de chaque poule en demi-finales croisées, puis la finale (parcours du club noté) */
export function avancerFinale(poule: PouleIC): PouleIC {
  const f = poule.finale;
  if (!f || f.issue || !poule.rencontres.filter(r => r.phase !== "finale").every(r => r.jouee)) return poule;
  const gab = poule.equipes.find(e => e.gab != null)!;
  const finales = poule.rencontres.filter(r => r.phase === "finale");
  const vainqueur = (r: RencontreIC) => (vainqueurRencontre(r) === 0 ? r.domicile : r.exterieur);
  if (!finales.length) {
    const ordre = (g: string) => classementPoule(poule, poule.equipes.filter(e => e.groupe === g).map(e => e.id)).map(l => l.equipe.id);
    const [a, b] = [ordre("1A"), ordre("1B")];
    if (![a[0], a[1]].includes(gab.id)) return { ...poule, finale: { ...f, issue: "non qualifié" } };
    const demi = (d: string, e: string, k: number): RencontreIC => ({
      id: `${poule.equipeGab}-F${k}`, date: f.dates[0], journee: 0, phase: "finale", libelle: "Phase finale · demi-finale", domicile: d, exterieur: e, jouee: false,
    });
    return { ...poule, rencontres: [...poule.rencontres, demi(a[0], b[1], 1), demi(b[0], a[1], 2)] };
  }
  if (!finales.every(r => r.jouee)) return poule;
  const demis = finales.filter(r => r.libelle?.includes("demi"));
  const finale = finales.find(r => r.libelle?.endsWith("finale") && !r.libelle.includes("demi"));
  if (!finale) {
    const qualifies = demis.map(vainqueur);
    if (!qualifies.includes(gab.id)) return { ...poule, finale: { ...f, issue: "demi-finaliste" } };
    return {
      ...poule, rencontres: [...poule.rencontres, {
        id: `${poule.equipeGab}-F3`, date: f.dates[1], journee: 0, phase: "finale", libelle: "Phase finale · finale", domicile: qualifies[0], exterieur: qualifies[1], jouee: false,
      }],
    };
  }
  return { ...poule, finale: { ...f, issue: vainqueur(finale) === gab.id ? "champion" : "finaliste" } };
}

// ---------------------------------------------------------------- mixte en or

/**
 * une rencontre à enjeu (barrage, phase finale) à égalité se décide sur un
 * mixte en or : chaque capitaine aligne sa meilleure paire mixte parmi les
 * joueurs de la rencontre (ICR AURA art. 2)
 */
export function mixteEnOr(h: Hasard, poule: PouleIC, r: RencontreIC, joueursDuClub: readonly Aligne[]): RencontreIC {
  if (!r.jouee || !r.score || r.score[0] !== r.score[1] || !r.phase || r.phase === "phase2" || r.matchs?.some(m => m.code === "MO")) return r;
  const camp = (k: 0 | 1): Aligne[] => {
    const e = poule.equipes.find(x => x.id === (k === 0 ? r.domicile : r.exterieur))!;
    const ids = new Set((r.matchs ?? []).flatMap(m => m.joueurs[k]));
    const vivier: readonly Aligne[] = e.gab != null ? joueursDuClub : e.joueurs;
    return vivier.filter(j => ids.has(j.id));
  };
  const paire = (js: Aligne[]): Aligne[] => {
    let meilleure: Aligne[] = [], valeur = -Infinity;
    for (const hm of js.filter(j => j.genre === "homme")) for (const fm of js.filter(j => j.genre === "femme")) {
      const v = (hm.cotes.mixte + fm.cotes.mixte) / 2 + bonusPaire([hm, fm]);
      if (v > valeur) { valeur = v; meilleure = [hm, fm]; }
    }
    return meilleure;
  };
  const [a, b] = [paire(camp(0)), paire(camp(1))];
  let match: MatchIC;
  if (!a.length || !b.length) {
    match = { code: "MO", joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.length ? a.map(j => j.nom) : ["forfait"], b.length ? b.map(j => j.nom) : ["forfait"]], cotes: [a.map(j => j.cotes.mixte), b.map(j => j.cotes.mixte)], sets: [], vainqueur: a.length ? 0 : 1 };
  } else {
    const p = probaVictoire(moyenne(a.map(j => j.niveau.mixte)) + bonusPaire(a) + gaussienne(h, 0, 50), moyenne(b.map(j => j.niveau.mixte)) + bonusPaire(b) + gaussienne(h, 0, 50), "mixte");
    const { vainqueur, sets } = tirerMatch(h, p);
    match = { code: "MO", joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.map(j => j.nom), b.map(j => j.nom)], cotes: [a.map(j => j.cotes.mixte), b.map(j => j.cotes.mixte)], sets, vainqueur: vainqueur === "a" ? 0 : 1 };
  }
  const score: [number, number] = [r.score[0] + (match.vainqueur === 0 ? 1 : 0), r.score[1] + (match.vainqueur === 1 ? 1 : 0)];
  return { ...r, matchs: [...(r.matchs ?? []), match], score };
}

/**
 * la suite du calendrier, une fois les résultats d'une date définitifs :
 * mixtes en or, phase 2 de la Pré-Régionale, barrages de mai, phase finale
 * du Top 12
 */
export function suiteDuCalendrier(h: Hasard, ic: Interclubs, effectif: readonly MembreClub[], joueur?: { equipe: number; aligne: Aligne }): Interclubs {
  // les joueurs du club qui ont joué la rencontre (dépanneurs et joueur compris)
  const duClub: Aligne[] = [...effectif, ...(joueur ? [joueur.aligne] : [])];
  const avecOr = ic.poules.map(po => ({ ...po, rencontres: po.rencontres.map(r => mixteEnOr(h, po, r, duClub)) }));
  return { ...ic, poules: avecOr.map(po => avancerFinale(avancerBarrages(h, preparerPhase2(po), avecOr, ic.ligue))) };
}

/**
 * une poule de barrage ou de classement, chacun contre chacun (méthode du
 * cercle) : la moitié des rotations le samedi, le reste le dimanche (poule
 * de 4 : deux le samedi, une le dimanche)
 */
function pouleDeBarrage(poule: PouleIC, gab: EquipeIC, adv: EquipeIC[], type: BarrageIC["type"], enjeu: string): PouleIC {
  const [samedi, dimanche] = poule.datesBarrage!;
  const ids = [gab.id, ...adv.map(e => e.id)];
  const n = ids.length, rotations = n - 1, leSamedi = Math.ceil(rotations / 2);
  const ordre = [...ids];
  const rencontres: RencontreIC[] = [];
  for (let t = 0; t < rotations; t++) {
    for (let i = 0; i < n / 2; i++) {
      const [d, e] = t % 2 === 0 ? [ordre[i], ordre[n - 1 - i]] : [ordre[n - 1 - i], ordre[i]];
      rencontres.push({
        id: `${poule.equipeGab}-B${rencontres.length + 1}`, date: t < leSamedi ? samedi : dimanche, journee: 0, phase: "barrage",
        libelle: `${enjeu} · rotation ${t + 1}`, domicile: d, exterieur: e, jouee: false,
      });
    }
    ordre.splice(1, 0, ordre.pop()!);
  }
  return { ...poule, equipes: [...poule.equipes, ...adv], rencontres: [...poule.rencontres, ...rencontres], barrage: { type, dates: poule.datesBarrage!, etape: rotations } };
}

export const nomEquipe = (poule: PouleIC, id: string) => poule.equipes.find(e => e.id === id)?.nom ?? id;
