/**
 * Données publiques du club (myffbad, via scriptsGAB), importées par
 * scripts/importer-club.ts : l'effectif réel, les adversaires rencontrés
 * en tournoi par les joueurs du club et les tournois réels de la saison.
 */
import club from "../donnees/club.json" with { type: "json" };
import regional from "../donnees/calendrier-regional.json" with { type: "json" };
import circuitsJeunes from "../donnees/circuits-jeunes-isere.json" with { type: "json" };
import championnats from "../donnees/championnats.json" with { type: "json" };
import type { Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import type { Discipline } from "./niveau.ts";
import { estRetire } from "./retraits.ts";

/** un membre du club ; un profil privé (RGPD) n'a que son genre et son classement public */
export type MembreReel =
  | { anonyme: true; genre: Genre; classements: Classement[] }
  | { anonyme?: undefined; nom: string; genre: Genre; categorie: string; jeune: boolean; classements: Classement[]; cotes: number[]; equipe: number | null; capitaine?: boolean; partenaire?: string;
      /** muté (a changé de club) : au plus deux par rencontre d'interclubs */
      mute?: boolean;
      /** habitudes tirées de l'historique : tournois par saison, part des tournois hors région */
      habitudes?: { tournoisParSaison: number; horsRegion: number } };

/** un adversaire (simple) ou une paire (double, mixte, l'homme d'abord) déjà rencontré par des joueurs du club */
export interface AdversaireConnu {
  noms: string[];
  genres: Genre[];
  /** cotes estimées (en paire, la cote observée est celle de la paire) */
  cotes: number[];
  /** nombre de matchs contre des joueurs du club cette saison */
  rencontres: number;
  /** sigle du club de chaque joueur, quand l'historique le donne */
  clubs?: string[];
}

/** un tournoi qui revient chaque saison (historique du club) */
export interface TournoiRecurrent {
  /** nom sans l'édition ni l'année */
  nom: string;
  dernierNom: string;
  /** numéro de la dernière édition connue, et sa saison (année de début) */
  edition: number | null;
  saison: number;
  /** jour habituel, compté depuis le 1er septembre */
  jourDeSaison: number;
  soiree: boolean;
  saisons: number;
  joueursClub: number;
  disciplines: Discipline[];
  ville?: string;
  lat?: number;
  lon?: number;
}

export interface TournoiReel {
  nom: string;
  /** samedi du week-end */
  date: string;
  ville: string;
  lat: number;
  lon: number;
  /** joueurs du club suivis qui y ont joué */
  joueursClub: number;
  disciplines: Discipline[];
  /** séries admises (sinon tirées au hasard) */
  series?: Classement[];
  /** tournoi d'une journée : tous les tableaux le samedi (0) ou le dimanche (1) */
  unJour?: 0 | 1;
  /** réservé aux vétérans (35 ans et plus) */
  veterans?: boolean;
}

/** un vrai tournoi de la région (base régionale) : il revient chaque saison à sa semaine */
export interface TournoiRegional {
  nom: string;
  ville: string;
  lat: number;
  lon: number;
  club: string | null;
  /** distance de Grenoble, en km */
  distance: number;
  /** semaine ISO habituelle */
  semaine: number;
  jours: 1 | 2;
  /** tournoi d'une journée joué le dimanche */
  dimanche: boolean;
  disciplines: Discipline[];
  /** niveaux des joueurs qu'on y croise (premier et dernier décile) */
  niveaux: [Classement, Classement];
  /** séries annoncées par l'organisateur (page de détail du tournoi), du plus faible au plus fort */
  series?: Classement[];
  /** jours entre la clôture des inscriptions et le premier jour du tournoi (page de détail) */
  cloture?: number;
  veterans: boolean;
  saisons: number;
}

/** un vrai tournoi par équipes de la région */
export interface TournoiEquipesRegional {
  nom: string;
  ville: string;
  lat: number;
  lon: number;
  club: string | null;
  distance: number;
  semaine: number;
  format: "duo" | "duo-mixte" | "trio-mixte" | "quatuor-doubles" | "quatuor-simples";
  niveaux: [Classement, Classement];
}

/** une étape d'un circuit jeunes de l'Isère (livret du comité) : date réelle de la saison 2026-2027 */
export interface EtapeJeunes { date: string; ville: string; lat: number; lon: number; club: string; disciplines: Discipline[] }
/** les circuits jeunes de l'Isère : TDJ38 (jeunes classés), Promo 38 (jusqu'à D9), Coupe départementale jeunes */
export const CIRCUITS_JEUNES_ISERE = circuitsJeunes as unknown as { source: string; tdj: EtapeJeunes[]; promo: EtapeJeunes[]; cdj: EtapeJeunes[] };

/** un championnat départemental ou régional à date connue (pages du comité et de la ligue), saison 2026-2027 */
export interface Championnat {
  nom: string; date: string; ville: string; lat: number; lon: number;
  competition: "championnat-departemental" | "championnat-regional";
  disciplines: Discipline[]; veterans?: boolean;
  /** championnat jeunes : les jeunes de la catégorie du joueur */
  jeunes?: boolean;
  /** noms des tournois de l'historique du club qu'il remplace (même compétition, sans lieu connu) */
  remplace?: string[];
  /** jour de chaque discipline après le samedi (0 samedi, 1 dimanche, 2 lundi) */
  jours?: Partial<Record<Discipline, number>>;
  note?: string;
}
export const CHAMPIONNATS = (championnats as unknown as { championnats: Championnat[] }).championnats;

/** le calendrier réel de la région (export de la base régionale) */
export const CALENDRIER_REGIONAL = regional as unknown as { tournois: TournoiRegional[]; equipes: TournoiEquipesRegional[] };

export interface DonneesClub {
  source: string;
  membres: MembreReel[];
  adversaires: Record<Discipline, AdversaireConnu[]>;
  tournois: TournoiReel[];
  /** tournois récurrents, si l'historique a été importé */
  tournoisRecurrents?: TournoiRecurrent[];
}

/** les données du club, sans les personnes qui ont demandé leur retrait (membres anonymes, adversaires écartés) */
const BRUT_CLUB = club as unknown as DonneesClub;
export const DONNEES_CLUB: DonneesClub = {
  ...BRUT_CLUB,
  membres: BRUT_CLUB.membres.map(m => (!m.anonyme && estRetire(m.nom) ? { anonyme: true, genre: m.genre, classements: m.classements } : m)),
  adversaires: Object.fromEntries(Object.entries(BRUT_CLUB.adversaires).map(([d, xs]) => [d, xs.filter(a => !a.noms.some(estRetire))])) as DonneesClub["adversaires"],
};
