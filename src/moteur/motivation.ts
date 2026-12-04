/**
 * La motivation du joueur (0-100), discrète : elle monte avec les victoires,
 * les progrès et la vie du club, elle baisse avec les séries de défaites, le
 * surentraînement et la routine (des semaines sans compétition). Elle revient
 * doucement vers son niveau habituel.
 *
 * Effets : un peu plus ou un peu moins d'expérience à l'entraînement, et de
 * concentration en match.
 */

export const MOTIVATION_DEPART = 70;
/** niveau vers lequel elle revient d'elle-même, et vitesse de ce retour (part de l'écart par jour) */
export const MOTIVATION_HABITUELLE = 65;
export const RETOUR_PAR_JOUR = 0.02;

/** effets des événements */
export const MOTIVATION = {
  victoire: 1.5,
  defaite: -2.5,
  /** chaque défaite au-delà de deux de suite dans la journée */
  serieDefaites: -2,
  finale: 4,
  titre: 8,
  niveau: 2,
  succes: 2,
  /** une sortie ou un verre avec le club, un événement */
  social: 2,
  /** par jour de forme sous 45 (surentraînement) */
  epuise: -1.5,
  /** par jour après trois semaines sans compétition */
  routine: -0.7,
  /** un troisième week-end de compétition d'affilée, et chacun des suivants : la lassitude */
  enchainement: -4,
} as const;

export const SEUIL_ROUTINE = 21;
/** motivation sans effet : celle d'un joueur au rythme habituel (un tournoi toutes les deux à quatre semaines) */
export const MOTIVATION_NEUTRE = 60;
/** seuils des messages : quand elle passe sous l'un, ou au-dessus de l'autre */
export const MOTIVATION_BASSE = 35;
export const MOTIVATION_HAUTE = 80;

export const borneMotivation = (m: number) => Math.max(0, Math.min(100, m));

/** multiplicateur d'expérience : 1 à la motivation neutre, de 0,76 (démotivé) à 1,16 (à bloc) */
export const multiplicateurXp = (m: number) => 1 + 0.4 * (m - MOTIVATION_NEUTRE) / 100;

/** concentration en match, en points de cote : 0 à la motivation neutre, de -36 à +24 */
export const effetMatch = (m: number) => Math.round((m - MOTIVATION_NEUTRE) * 0.6);

/** l'humeur en clair, pour l'interface */
export function humeur(m: number): string {
  return m >= MOTIVATION_HAUTE ? "à bloc" : m >= 60 ? "motivé" : m >= MOTIVATION_BASSE ? "un peu las" : "démotivé";
}
