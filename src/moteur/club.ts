/**
 * Les créneaux du club (GAB38) et leurs conditions d'accès, d'après les
 * créneaux publiés sur myffbad (club 604) et la pratique du club : chaque
 * entraînement encadré vise une plage de niveau (meilleur classement du
 * joueur, bornes comprises). L'accès aux meilleurs créneaux se débloque
 * avec le classement et la sélection en équipe : ce sont les premiers
 * objectifs de carrière.
 *
 * Adultes :
 *  - mardi 19h30-21h30, Elwenn, D7 à N3 ;
 *  - mercredi 18h30-20h (hommes) et 20h-21h30 (femmes), Jordan, R5 à N1 ;
 *  - jeudi 19h30-21h30, Jordan, N3 à N1 ;
 *  - lundi 19h30-21h30, Jordan, équipes 1 et 2 d'interclubs ;
 *  - jeu libre à la halle Clemenceau le midi, du lundi au vendredi, sans encadrant.
 * Jeunes (moins de 19 ans) :
 *  - lundi 17h-19h30, Jordan, D7 à N2 ;
 *  - mardi 18h-19h30, Jordan, R5 à N3 ;
 *  - mercredi 17h-18h30, Jordan, R5 à N2, et 17h30-19h30, Elwenn, D7 à R5 ;
 *  - jeudi 18h-19h30, Elwenn, D7 à R5.
 */
import type { Attribut } from "./attributs.ts";
import { rangClassement, type Classement } from "./classements.ts";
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

/** les entraîneurs du club (encadrants publiés sur myffbad) */
export type Entraineur = "Jordan THIRIET" | "Elwenn HOUHA" | "Maud WICHER";

/**
 * Multiplicateur de progression d'une séance encadrée selon le groupe : un
 * groupe nombreux et de niveaux très mélangés (le mardi adultes, D7 à N3,
 * jusqu'à 28 joueurs) profite moins qu'un groupe resserré et homogène.
 * Réglage de jeu, qui tient au groupe et pas à l'entraîneur.
 */
export const QUALITE_GROUPE = { large: 0.75, intermediaire: 1.05, resserre: 1.3 } as const;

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
  /** multiplicateur de progression de la séance encadrée (voir QUALITE_GROUPE) */
  qualite?: number;
  salle?: string;
  capacite?: number;
  /** créneau réservé à un genre */
  genre?: Genre;
  /** créneau réservé aux jeunes */
  jeunes?: boolean;
  /** plage de niveau visée (meilleur classement, bornes comprises) */
  niveau?: { min: Classement; max: Classement };
  /** encadré une semaine sur deux (selon le groupe choisi par l'entraîneur), en jeu libre l'autre semaine */
  alterne?: boolean;
  /** conditions d'accès lisibles, affichées au joueur */
  conditions: string;
  accessible: (p: ProfilAcces) => boolean;
}

const minutes = (debut: string, fin: string) => {
  const m = (h: string) => { const [hh, mm] = h.split(":").map(Number); return hh * 60 + mm; };
  return m(fin) - m(debut);
};

const dansLaPlage = (c: Classement, min: Classement, max: Classement) =>
  rangClassement(c) >= rangClassement(min) && rangClassement(c) <= rangClassement(max);

/** un entraînement encadré visant une plage de niveau */
function entrainement(
  id: string, nom: string, jour: number, debut: string, fin: string, entraineur: Entraineur, min: Classement, max: Classement,
  qualite: number, options: { jeunes?: boolean; genre?: Genre; capacite?: number; salle?: string } = {},
): Creneau {
  const plage = `${min} à ${max}`;
  return {
    id, nom, jour, debut, fin, seance: "club-dirige", entraineur, qualite, niveau: { min, max }, ...options,
    conditions: options.jeunes ? `jeunes (moins de 19 ans), ${plage}` : plage,
    accessible: p => (!options.jeunes || !!p.jeune) && (!options.genre || p.genre === options.genre) && dansLaPlage(p.meilleurClassement, min, max),
  };
}

const CLEMENCEAU = "Halle Clemenceau";
const { large, intermediaire, resserre } = QUALITE_GROUPE;

export const CRENEAUX_GAB: readonly Creneau[] = [
  entrainement("mardi", "Entraînement adultes du mardi", 2, "19:30", "21:30", "Elwenn HOUHA", "D7", "N3", large, { capacite: 28 }),
  entrainement("mercredi-hommes", "Entraînement du mercredi (hommes)", 3, "18:30", "20:00", "Jordan THIRIET", "R5", "N1", resserre,
    { genre: "homme", capacite: 24, salle: CLEMENCEAU }),
  entrainement("mercredi-femmes", "Entraînement du mercredi (femmes)", 3, "20:00", "21:30", "Jordan THIRIET", "R5", "N1", resserre,
    { genre: "femme", capacite: 24, salle: CLEMENCEAU }),
  entrainement("jeudi", "Entraînement adultes du jeudi", 4, "19:30", "21:30", "Jordan THIRIET", "N3", "N1", resserre, { salle: CLEMENCEAU }),
  {
    id: "lundi", nom: "Entraînement des équipes 1 et 2", jour: 1, debut: "19:30", fin: "21:30", seance: "club-dirige",
    entraineur: "Jordan THIRIET", qualite: resserre, salle: CLEMENCEAU, conditions: "joueurs des équipes 1 et 2 d'interclubs",
    accessible: p => p.equipe === 1 || p.equipe === 2,
  },
  entrainement("jeunes-lundi", "Entraînement jeunes du lundi", 1, "17:00", "19:30", "Jordan THIRIET", "D7", "N2", intermediaire,
    { jeunes: true, capacite: 24, salle: CLEMENCEAU }),
  entrainement("jeunes-mardi", "Entraînement jeunes du mardi", 2, "18:00", "19:30", "Jordan THIRIET", "R5", "N3", resserre, { jeunes: true, capacite: 20 }),
  entrainement("jeunes-mercredi-elite", "Entraînement jeunes du mercredi (R5 et plus)", 3, "17:00", "18:30", "Jordan THIRIET", "R5", "N2", resserre,
    { jeunes: true, capacite: 20, salle: CLEMENCEAU }),
  // le groupe d'Elwenn accueille les jeunes jusqu'à D7 ; au-dessus, celui de Jordan à la même heure (on ne peut pas suivre les deux)
  entrainement("jeunes-mercredi", "Entraînement jeunes du mercredi", 3, "17:30", "19:30", "Elwenn HOUHA", "NC", "D7", intermediaire,
    { jeunes: true, capacite: 24, salle: CLEMENCEAU }),
  entrainement("jeunes-jeudi", "Entraînement jeunes du jeudi", 4, "18:00", "19:30", "Elwenn HOUHA", "D7", "R5", intermediaire,
    { jeunes: true, capacite: 24, salle: CLEMENCEAU }),
  // le Collectif progression : tous niveaux, encadré une semaine sur deux, en jeu libre l'autre semaine
  ...([[1, "19:45", "Elwenn HOUHA"], [4, "19:30", "Maud WICHER"]] as const).map(([jour, debut, entraineur]): Creneau => ({
    id: `collectif-${jour === 1 ? "lundi" : "jeudi"}`, nom: "Collectif progression", jour, debut, fin: "21:30", seance: "club-dirige", entraineur, qualite: large,
    niveau: { min: "NC", max: "N1" }, alterne: true, capacite: 28,
    conditions: "tous niveaux · encadré une semaine sur deux, jeu libre l'autre semaine", accessible: () => true,
  })),
  ...[1, 2, 3, 4, 5].map((jour): Creneau => ({
    id: `midi-${jour}`, nom: "Jeu libre du midi", jour, debut: "12:00", fin: "13:30", seance: "jeu-libre", salle: CLEMENCEAU,
    entraineur: null, conditions: "ouvert à tous les adultes (les jeunes sont en cours)", accessible: p => !p.jeune,
  })),
];

/**
 * séances encadrées suivies au plus par semaine : le joueur s'en voit
 * attribuer par les entraîneurs (invitation quand un créneau s'ouvre à son
 * niveau, ou demande de changement), le jeu libre du midi reste libre
 */
export const MAX_CRENEAUX_ENCADRES = 3;

const JOURS_CRENEAU = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/** « le mercredi 18h30 », pour les messages */
export const libelleCourtCreneau = (c: Creneau) => `le ${JOURS_CRENEAU[c.jour]} ${c.debut.replace(":", "h").replace("h00", "h")}${c.jeunes ? " (jeunes)" : ""}`;
/** « entraînement du mercredi (hommes), 18h30-20h » */
export const libelleLongCreneau = (c: Creneau) =>
  `${c.nom[0].toLowerCase()}${c.nom.slice(1)}, ${c.debut.replace(":", "h").replace("h00", "h")}-${c.fin.replace(":", "h").replace("h00", "h")}`;

/** identifiants de créneaux d'anciennes versions, pour relire les sauvegardes */
export const ANCIENS_CRENEAUX: Record<string, string> = { jeunes: "jeunes-mercredi" };

/** deux créneaux qui se chevauchent : impossible de suivre les deux le même soir */
export const chevauchent = (a: Pick<Creneau, "jour" | "debut" | "fin">, b: Pick<Creneau, "jour" | "debut" | "fin">) =>
  a.jour === b.jour && a.debut < b.fin && b.debut < a.fin;

export const creneauxAccessibles = (p: ProfilAcces, creneaux: readonly Creneau[] = CRENEAUX_GAB): Creneau[] =>
  creneaux.filter(c => c.accessible(p));

/** la séance programmée correspondant à un créneau (durée et qualité d'encadrement comprises) */
export const seanceDuCreneau = (c: Creneau): SeanceProgrammee => ({
  id: c.seance,
  duree: minutes(c.debut, c.fin),
  ...(c.entraineur && c.qualite ? { qualiteEncadrement: c.qualite } : {}),
});

/** premiers objectifs de carrière liés au club (conditions évaluées plus tard par le moteur de saison) */
export const OBJECTIFS_CLUB = [
  { id: "r5", nom: "Passer R5", debloque: "l'entraînement du mercredi" },
  { id: "equipe-2", nom: "Être pris en équipe 2", debloque: "l'entraînement du lundi" },
  { id: "n3", nom: "Passer N3", debloque: "l'entraînement du jeudi (le mardi s'arrête à N3)" },
  { id: "equipe-1", nom: "Être pris en équipe 1", debloque: "" },
  { id: "top-12", nom: "Faire monter l'équipe 1 en Top 12 (l'Élite à partir de 2027-2028)", debloque: "" },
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
