/**
 * Les créneaux du club (GAB38) et leurs conditions d'accès. L'accès aux
 * meilleurs créneaux se débloque avec le classement et la sélection en
 * équipe : ce sont les premiers objectifs de carrière.
 *
 * Paliers :
 *  1. à l'arrivée : mardi 19h30-21h30 (entraîneur débutant, jusqu'à 28 joueurs) ;
 *  2. dès R5 : + mercredi (entraîneur diplômé d'État, séance plus courte, 24 joueurs max),
 *     18h30-20h pour les hommes, 20h-21h30 pour les femmes ;
 *  3. dès N3 : le mardi est remplacé par le jeudi 19h30-21h30 (entraîneur diplômé d'État) ;
 *  4. équipes 1 et 2 : + lundi 19h30-21h30.
 * Et pour tous : jeu libre le midi, 1h30 du lundi au vendredi.
 */
import type { Attribut } from "./attributs.ts";
import { auMoins, type Classement } from "./classements.ts";
import type { SeanceProgrammee } from "./seances.ts";

export type Genre = "homme" | "femme";

/** ce qui ouvre ou ferme l'accès aux créneaux */
export interface ProfilAcces {
  /** meilleur classement du joueur, toutes disciplines confondues */
  meilleurClassement: Classement;
  genre: Genre;
  /** équipe d'interclubs (1 = la première), null si le joueur n'est dans aucune */
  equipe: number | null;
  /** lycéen ou collégien : en cours le midi */
  jeune?: boolean;
}

export type Entraineur = "debutant" | "diplome-etat";

/**
 * Multiplicateur de progression d'un créneau selon l'entraîneur et le nombre
 * de joueurs (moins de joueurs = plus de volants touchés, plus de conseils).
 * Réglages provisoires, à équilibrer.
 */
export const QUALITE_ENCADREMENT: Record<Entraineur, number> = { debutant: 0.75, "diplome-etat": 1.3 };

export interface Creneau {
  id: string;
  nom: string;
  /** 0 = dimanche … 6 = samedi */
  jour: number;
  debut: string;
  fin: string;
  /** séance du catalogue */
  seance: "club-dirige" | "jeu-libre";
  entraineur: Entraineur | null;
  capacite?: number;
  /** créneau réservé à un genre */
  genre?: Genre;
  /** conditions d'accès lisibles, affichées au joueur */
  conditions: string;
  accessible: (p: ProfilAcces) => boolean;
}

const minutes = (debut: string, fin: string) => {
  const m = (h: string) => { const [hh, mm] = h.split(":").map(Number); return hh * 60 + mm; };
  return m(fin) - m(debut);
};

const enEquipe1ou2 = (p: ProfilAcces) => p.equipe === 1 || p.equipe === 2;

export const CRENEAUX_GAB: readonly Creneau[] = [
  {
    id: "mardi", nom: "Entraînement du mardi", jour: 2, debut: "19:30", fin: "21:30", seance: "club-dirige",
    entraineur: "debutant", capacite: 28, conditions: "ouvert à tous, remplacé par le jeudi à partir de N3",
    accessible: p => !auMoins(p.meilleurClassement, "N3"),
  },
  {
    id: "mercredi-hommes", nom: "Entraînement du mercredi (hommes)", jour: 3, debut: "18:30", fin: "20:00", seance: "club-dirige",
    entraineur: "diplome-etat", genre: "homme", capacite: 24, conditions: "à partir de R5",
    accessible: p => p.genre === "homme" && auMoins(p.meilleurClassement, "R5"),
  },
  {
    id: "mercredi-femmes", nom: "Entraînement du mercredi (femmes)", jour: 3, debut: "20:00", fin: "21:30", seance: "club-dirige",
    entraineur: "diplome-etat", genre: "femme", capacite: 24, conditions: "à partir de R5",
    accessible: p => p.genre === "femme" && auMoins(p.meilleurClassement, "R5"),
  },
  {
    id: "jeudi", nom: "Entraînement du jeudi", jour: 4, debut: "19:30", fin: "21:30", seance: "club-dirige",
    entraineur: "diplome-etat", conditions: "à partir de N3",
    accessible: p => auMoins(p.meilleurClassement, "N3"),
  },
  {
    id: "lundi", nom: "Entraînement du lundi", jour: 1, debut: "19:30", fin: "21:30", seance: "club-dirige",
    entraineur: "diplome-etat", conditions: "joueurs des équipes 1 et 2",
    accessible: enEquipe1ou2,
  },
  {
    id: "jeunes", nom: "Entraînement jeunes", jour: 3, debut: "17:00", fin: "18:30", seance: "club-dirige",
    entraineur: "diplome-etat", capacite: 24, conditions: "réservé aux jeunes (moins de 19 ans)",
    accessible: p => !!p.jeune,
  },
  ...[1, 2, 3, 4, 5].map((jour): Creneau => ({
    id: `midi-${jour}`, nom: "Jeu libre du midi", jour, debut: "12:00", fin: "13:30", seance: "jeu-libre",
    entraineur: null, conditions: "ouvert à tous (sauf les jeunes, en cours)", accessible: p => !p.jeune,
  })),
];

export const creneauxAccessibles = (p: ProfilAcces, creneaux: readonly Creneau[] = CRENEAUX_GAB): Creneau[] =>
  creneaux.filter(c => c.accessible(p));

/** la séance programmée correspondant à un créneau (durée et qualité d'encadrement comprises) */
export const seanceDuCreneau = (c: Creneau): SeanceProgrammee => ({
  id: c.seance,
  duree: minutes(c.debut, c.fin),
  ...(c.entraineur ? { qualiteEncadrement: QUALITE_ENCADREMENT[c.entraineur] } : {}),
});

/** premiers objectifs de carrière liés au club (conditions évaluées plus tard par le moteur de saison) */
export const OBJECTIFS_CLUB = [
  { id: "r5", nom: "Passer R5", debloque: "l'entraînement du mercredi" },
  { id: "equipe-2", nom: "Être pris en équipe 2", debloque: "l'entraînement du lundi" },
  { id: "n3", nom: "Passer N3", debloque: "l'entraînement du jeudi, à la place du mardi" },
  { id: "equipe-1", nom: "Être pris en équipe 1", debloque: "" },
  { id: "top-12", nom: "Faire monter l'équipe 1 en Top 12", debloque: "" },
] as const;

/** thèmes des séances dirigées : l'entraîneur ne travaille pas la même chose chaque semaine */
export const THEMES_SEANCE: readonly { nom: string; accent: Attribut[] }[] = [
  { nom: "Jeu au filet", accent: ["filet", "finesse"] },
  { nom: "Défense", accent: ["defense", "reflexes"] },
  { nom: "Attaque", accent: ["attaque", "explosivite"] },
  { nom: "Revers", accent: ["revers", "deplacement"] },
  { nom: "Fond de court", accent: ["coupDroit", "endurance"] },
  { nom: "Déplacements", accent: ["deplacement", "explosivite"] },
  { nom: "Service et retour", accent: ["serviceRetour", "filet"] },
  { nom: "Jeu à plat et tactique du double", accent: ["reflexes", "lectureJeu"] },
  { nom: "Matchs à thème", accent: ["lectureJeu", "sangFroid"] },
  { nom: "Amortis et feintes", accent: ["finesse", "coupDroit"] },
];

/** nombre pseudo-aléatoire dans [0, 1[ tiré d'une clé (même clé, même nombre) */
export function aleaDeCle(cle: string): number {
  let h = 2166136261;
  for (let i = 0; i < cle.length; i++) h = Math.imul(h ^ cle.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
}

/**
 * la séance d'un créneau à une date donnée : thème du jour pour une séance
 * dirigée, et qualité variable d'une fois à l'autre (de 0,7 à 1,3). Tirés de
 * la graine de la partie et de la date : connus à l'avance, identiques si on
 * rejoue.
 */
export function seanceDuCreneauLe(
  c: Creneau, date: string, graine: number, souhait?: { theme: string; jusquau: string; chance: number },
): SeanceProgrammee {
  const base = seanceDuCreneau(c);
  const variation = Math.round((0.7 + 0.6 * aleaDeCle(`${graine}|${date}|${c.id}|qualite`)) * 100) / 100;
  if (c.seance !== "club-dirige") return { ...base, variation };
  // un thème demandé par le joueur revient plus souvent pendant quelques semaines
  const demande = souhait && date <= souhait.jusquau && aleaDeCle(`${graine}|${date}|${c.id}|souhait`) < souhait.chance
    ? THEMES_SEANCE.find(t => t.nom === souhait.theme) : undefined;
  const theme = demande ?? THEMES_SEANCE[Math.floor(aleaDeCle(`${graine}|${date}|${c.id}|theme`) * THEMES_SEANCE.length)];
  return { ...base, variation, theme: { nom: theme.nom, accent: [...theme.accent] } };
}
