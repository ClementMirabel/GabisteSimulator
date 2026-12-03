/**
 * Données publiques du club (myffbad, via scriptsGAB), importées par
 * scripts/importer-club.ts : l'effectif réel, les adversaires rencontrés
 * en tournoi par les joueurs du club et les tournois réels de la saison.
 */
import club from "../donnees/club.json" with { type: "json" };
import type { Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import type { Discipline } from "./niveau.ts";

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
}

export interface DonneesClub {
  source: string;
  membres: MembreReel[];
  adversaires: Record<Discipline, AdversaireConnu[]>;
  tournois: TournoiReel[];
  /** tournois récurrents, si l'historique a été importé */
  tournoisRecurrents?: TournoiRecurrent[];
}

export const DONNEES_CLUB = club as unknown as DonneesClub;
