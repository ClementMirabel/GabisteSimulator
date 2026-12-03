/**
 * Catalogue des séances. Sources principales : BWF Coach Manual niveaux 1 et
 * 2 (coups, types de pratique, règles FITT des filières physiques), complétés
 * par le protocole de prévention de la hanche du projet fédéral FFBaD.
 *
 * Effets sur les attributs : 2 = effet principal, 1 = secondaire, 0,5 ou
 * moins = léger. La progression réelle dépend aussi du niveau du joueur, de
 * sa forme du jour et de la variété de son programme (voir progression.ts).
 */
import type { Attribut } from "./attributs.ts";
import type { Seance } from "./forme.ts";

export type FamilleSeance =
  | "cardio" | "vitesse-force" | "multivolants" | "routines" | "jeu" | "formats" | "hors-terrain" | "competition";

/**
 * Type de pratique (BWF L2, module 2) :
 * - bloquée : un seul coup répété (multivolants) ; progrès rapide quand
 *   l'attribut est bas, mais se transfère mal à haut niveau ;
 * - variée : variantes d'un même thème (routines) ;
 * - aléatoire : coups mélangés, jeu ; plus lent au début, indispensable
 *   pour progresser à haut niveau ;
 * - physique / hors-terrain : efficacité indépendante du niveau.
 */
export type Pratique = "bloquee" | "variee" | "aleatoire" | "physique" | "hors-terrain";

/**
 * Filière physique sollicitée (BWF L2, module 8), avec une fréquence
 * hebdomadaire maximale au-delà de laquelle la séance ne rapporte presque
 * plus (voir PARAMETRES_PROGRESSION.maxParFiliere).
 */
export type Filiere = "aerobie" | "lactique" | "vitesse" | "force" | "souplesse";

export type Encadrement = "seul" | "relanceur" | "binome" | "groupe" | "coach";

export interface TypeSeance {
  id: string;
  nom: string;
  famille: FamilleSeance;
  /** minutes (durée de référence, réglable pour la plupart des séances) */
  duree: number;
  /** intensité ressentie (RPE), de 0 à 10 */
  intensite: number;
  pratique: Pratique;
  filiere?: Filiere;
  encadrement: Encadrement;
  effets: Partial<Record<Attribut, number>>;
  /** l'attribut travaillé est choisi par le joueur (cours particulier, jeu ciblé) */
  cibleLibre?: boolean;
  /** le contenu change d'une fois à l'autre : pas de baisse de rendement si on la répète */
  contenuVarie?: boolean;
  /** réduit le risque de blessure (à brancher avec le modèle de blessures) */
  prevention?: boolean;
}

/** effets légers sur tout le jeu, pour les formats complets */
const TOUT_LE_JEU: Partial<Record<Attribut, number>> = {
  coupDroit: 0.5, revers: 0.5, filet: 0.5, serviceRetour: 0.5, attaque: 0.5,
  finesse: 0.5, defense: 0.5, reflexes: 0.5, deplacement: 0.5, endurance: 0.5,
};

/** jeu sans consignes : on touche à tout, mais sans corriger ni répéter */
const TOUT_LE_JEU_LEGER: Partial<Record<Attribut, number>> =
  Object.fromEntries(Object.entries(TOUT_LE_JEU).map(([a, v]) => [a, v * 0.6]));

export const CATALOGUE: readonly TypeSeance[] = [
  // ---- cardio (BWF : aérobie 20-60 min à 60-85 %, ou intervalles 3 min / 3 min)
  { id: "footing", nom: "Footing d'endurance fondamentale", famille: "cardio", duree: 45, intensite: 4, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 2, recuperation: 1 } },
  { id: "velo-long", nom: "Sortie vélo longue", famille: "cardio", duree: 90, intensite: 4, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 2, recuperation: 1 } },
  { id: "natation", nom: "Natation", famille: "cardio", duree: 45, intensite: 4, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 1, recuperation: 1 } },
  { id: "seuil", nom: "Course au seuil", famille: "cardio", duree: 40, intensite: 7, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 2 } },
  { id: "pma-30-30", nom: "PMA intermittente 30/30", famille: "cardio", duree: 40, intensite: 8, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 2, explosivite: 1 } },
  { id: "pma-15-15-terrain", nom: "PMA courte 15/15 sur le terrain", famille: "cardio", duree: 40, intensite: 9, pratique: "physique", filiere: "aerobie", encadrement: "seul", effets: { endurance: 2, explosivite: 1, deplacement: 1 } },
  // ---- lactique (BWF : 2-3 fois par semaine maximum, efforts de 30-90 s)
  { id: "shadow-6-points", nom: "Shadow intermittent 6 points", famille: "cardio", duree: 45, intensite: 8, pratique: "physique", filiere: "lactique", encadrement: "seul", effets: { deplacement: 2, explosivite: 1, endurance: 1 } },
  { id: "circuit-hiit", nom: "HIIT / circuit training", famille: "cardio", duree: 45, intensite: 8, pratique: "physique", filiere: "lactique", encadrement: "seul", effets: { endurance: 1, explosivite: 1, recuperation: 0.5 } },

  // ---- vitesse, agilité, réactivité (BWF : 1-4 fois par semaine, efforts ≤ 15 s, récupération ≥ 5 fois l'effort)
  { id: "echelle-appuis", nom: "Échelle de rythme, appuis rapides", famille: "vitesse-force", duree: 45, intensite: 6, pratique: "physique", filiere: "vitesse", encadrement: "seul", effets: { deplacement: 2, explosivite: 1 } },
  { id: "split-step-reactivite", nom: "Split-step et réactivité", famille: "vitesse-force", duree: 30, intensite: 7, pratique: "physique", filiere: "vitesse", encadrement: "relanceur", effets: { deplacement: 2, reflexes: 1 } },
  { id: "horloge-shadow-miroir", nom: "Exercice de l'horloge, shadow en miroir", famille: "vitesse-force", duree: 30, intensite: 8, pratique: "physique", filiere: "vitesse", encadrement: "binome", effets: { deplacement: 2, explosivite: 1 } },
  { id: "pliometrie", nom: "Pliométrie (bonds, fentes sautées)", famille: "vitesse-force", duree: 40, intensite: 8, pratique: "physique", filiere: "vitesse", encadrement: "seul", effets: { explosivite: 2, attaque: 1 } },
  { id: "sprints-directions", nom: "Sprints courts et changements de direction", famille: "vitesse-force", duree: 40, intensite: 8, pratique: "physique", filiere: "vitesse", encadrement: "seul", effets: { explosivite: 2, deplacement: 1 } },
  { id: "reactivite-signaux", nom: "Réactivité sur signaux visuels", famille: "vitesse-force", duree: 40, intensite: 6, pratique: "physique", filiere: "vitesse", encadrement: "relanceur", effets: { reflexes: 2, explosivite: 1, lectureJeu: 1 } },
  // ---- force
  { id: "muscu-bas", nom: "Musculation, bas du corps", famille: "vitesse-force", duree: 60, intensite: 7, pratique: "physique", filiere: "force", encadrement: "seul", effets: { explosivite: 2, attaque: 1 } },
  { id: "muscu-haut-gainage", nom: "Musculation, haut du corps et gainage", famille: "vitesse-force", duree: 60, intensite: 6, pratique: "physique", filiere: "force", encadrement: "seul", effets: { attaque: 1, defense: 1 } },
  { id: "force-endurance", nom: "Force-endurance (fentes répétées)", famille: "vitesse-force", duree: 45, intensite: 7, pratique: "physique", filiere: "force", encadrement: "seul", effets: { endurance: 1, deplacement: 1, explosivite: 1 } },
  { id: "renforcement-preventif", nom: "Renforcement préventif (épaule, cheville, genou)", famille: "vitesse-force", duree: 30, intensite: 4, pratique: "physique", filiere: "force", encadrement: "seul", effets: { recuperation: 1 }, prevention: true },
  // ---- souplesse, mobilité
  { id: "mobilite-hanche", nom: "Mobilité et renforcement de la hanche (protocole FFBaD)", famille: "vitesse-force", duree: 30, intensite: 3, pratique: "physique", filiere: "souplesse", encadrement: "seul", effets: { recuperation: 0.5 }, prevention: true },
  { id: "mobilite-yoga", nom: "Mobilité, souplesse, yoga", famille: "vitesse-force", duree: 45, intensite: 2, pratique: "physique", filiere: "souplesse", encadrement: "seul", effets: { recuperation: 1 }, prevention: true },

  // ---- multivolants : pratique bloquée, cadence lente (BWF : 15-30 min par coup)
  { id: "mv-gestuelle", nom: "Gestuelle lente et prises de raquette", famille: "multivolants", duree: 60, intensite: 3, pratique: "bloquee", encadrement: "coach", effets: { coupDroit: 1, revers: 1, filet: 1, serviceRetour: 0.5 } },
  { id: "mv-degagements-cd", nom: "Multivolants : dégagements de coup droit", famille: "multivolants", duree: 60, intensite: 5, pratique: "bloquee", encadrement: "relanceur", effets: { coupDroit: 2 } },
  { id: "mv-revers", nom: "Multivolants : revers (dégagement, amorti)", famille: "multivolants", duree: 60, intensite: 5, pratique: "bloquee", encadrement: "relanceur", effets: { revers: 2 } },
  { id: "mv-smash", nom: "Multivolants : smash, kill, stick", famille: "multivolants", duree: 60, intensite: 8, pratique: "bloquee", encadrement: "relanceur", effets: { attaque: 2, coupDroit: 1, explosivite: 1 } },
  { id: "mv-amortis", nom: "Multivolants : amortis et coups ralentis", famille: "multivolants", duree: 60, intensite: 5, pratique: "bloquee", encadrement: "relanceur", effets: { finesse: 2, coupDroit: 1 } },
  { id: "mv-slices", nom: "Multivolants : slices et reverse slices", famille: "multivolants", duree: 45, intensite: 5, pratique: "bloquee", encadrement: "relanceur", effets: { finesse: 2, coupDroit: 1 } },
  { id: "mv-filet", nom: "Multivolants : filet (contre-amorti, rush, lift)", famille: "multivolants", duree: 60, intensite: 6, pratique: "bloquee", encadrement: "relanceur", effets: { filet: 2, deplacement: 1 } },
  { id: "mv-filet-tournant", nom: "Multivolants : filet tournant et filet croisé", famille: "multivolants", duree: 45, intensite: 5, pratique: "bloquee", encadrement: "relanceur", effets: { filet: 2, finesse: 1 } },
  { id: "mv-lift-kill-filet", nom: "Multivolants : lift et kill au filet", famille: "multivolants", duree: 45, intensite: 6, pratique: "bloquee", encadrement: "relanceur", effets: { filet: 2, attaque: 1 } },
  { id: "mv-defense", nom: "Multivolants : défense (relances de smash, blocs)", famille: "multivolants", duree: 60, intensite: 6, pratique: "bloquee", encadrement: "relanceur", effets: { defense: 2, reflexes: 1 } },
  { id: "mv-drive", nom: "Multivolants : jeu à plat, drive", famille: "multivolants", duree: 60, intensite: 6, pratique: "bloquee", encadrement: "relanceur", effets: { reflexes: 2, defense: 1 } },
  { id: "mv-feintes", nom: "Multivolants : feintes et déceptions", famille: "multivolants", duree: 60, intensite: 4, pratique: "bloquee", encadrement: "relanceur", effets: { finesse: 2, lectureJeu: 1 } },
  { id: "mv-services-retours", nom: "Services et retours au panier", famille: "multivolants", duree: 45, intensite: 3, pratique: "bloquee", encadrement: "seul", effets: { serviceRetour: 2 } },
  // multivolants enchaînés ou à haute cadence : physiques autant que techniques
  { id: "mv-4-coins", nom: "Multivolants : 4 coins enchaînés", famille: "multivolants", duree: 45, intensite: 8, pratique: "variee", filiere: "lactique", encadrement: "relanceur", effets: { deplacement: 2, explosivite: 1, coupDroit: 1, revers: 1 } },
  { id: "mv-haute-cadence", nom: "Multivolants à haute cadence (lactique)", famille: "multivolants", duree: 40, intensite: 9, pratique: "physique", filiere: "lactique", encadrement: "relanceur", effets: { endurance: 2, explosivite: 1, deplacement: 1 } },

  // ---- routines à 2 ou à 4 : pratique variée
  { id: "routine-degagement-amorti-lift", nom: "Routine dégagement – amorti – lift", famille: "routines", duree: 60, intensite: 6, pratique: "variee", encadrement: "binome", effets: { coupDroit: 1, finesse: 1, filet: 1, endurance: 1 } },
  { id: "routine-smash-bloc-lift", nom: "Routine smash – bloc – lift", famille: "routines", duree: 60, intensite: 7, pratique: "variee", encadrement: "binome", effets: { attaque: 1, defense: 1, deplacement: 0.5 } },
  { id: "routine-filet-filet", nom: "Contre-amortis filet contre filet", famille: "routines", duree: 45, intensite: 4, pratique: "variee", encadrement: "binome", effets: { filet: 2, finesse: 1 } },
  { id: "routine-revers", nom: "Routine orientée côté revers", famille: "routines", duree: 60, intensite: 6, pratique: "variee", encadrement: "binome", effets: { revers: 2, deplacement: 0.5 } },
  { id: "routine-drive", nom: "Drive et jeu à plat", famille: "routines", duree: 45, intensite: 6, pratique: "variee", encadrement: "binome", effets: { reflexes: 2, defense: 1 } },
  { id: "routine-2c1-defense", nom: "2 contre 1 en défense", famille: "routines", duree: 45, intensite: 8, pratique: "variee", filiere: "lactique", encadrement: "groupe", effets: { defense: 2, reflexes: 1, endurance: 1 } },
  { id: "routine-2c1-attaque", nom: "2 contre 1 en attaque", famille: "routines", duree: 45, intensite: 8, pratique: "variee", filiere: "lactique", encadrement: "groupe", effets: { attaque: 2, explosivite: 1, deplacement: 0.5 } },
  { id: "routine-rotations-double", nom: "Rotations de double (attaque / défense)", famille: "routines", duree: 60, intensite: 6, pratique: "variee", encadrement: "groupe", effets: { lectureJeu: 2, attaque: 1, defense: 1 } },
  { id: "routine-service-3e-volant", nom: "Service, retour et 3e volant", famille: "routines", duree: 45, intensite: 4, pratique: "variee", encadrement: "groupe", effets: { serviceRetour: 2, filet: 1 } },
  { id: "routine-mixte", nom: "Routines de mixte", famille: "routines", duree: 60, intensite: 6, pratique: "variee", encadrement: "groupe", effets: { filet: 1, serviceRetour: 1, lectureJeu: 1 } },
  { id: "routine-ouverte", nom: "Routine ouverte (situations semi-dirigées)", famille: "routines", duree: 60, intensite: 6, pratique: "aleatoire", encadrement: "binome", effets: { coupDroit: 0.5, revers: 0.5, filet: 0.5, finesse: 0.5, deplacement: 1, lectureJeu: 1 } },

  // ---- jeu : pratique aléatoire
  { id: "jeu-libre", nom: "Jeu libre au club", famille: "jeu", duree: 90, intensite: 5, pratique: "aleatoire", encadrement: "groupe", contenuVarie: true, effets: { ...TOUT_LE_JEU_LEGER, lectureJeu: 0.6 } },
  { id: "matchs-theme", nom: "Matchs à thème (sans lift, en couloir…)", famille: "jeu", duree: 60, intensite: 6, pratique: "aleatoire", encadrement: "binome", effets: { lectureJeu: 1, finesse: 0.5, filet: 0.5, defense: 0.5 } },
  { id: "demi-terrain-simple", nom: "Simple en demi-terrain (amorti et filet)", famille: "jeu", duree: 45, intensite: 6, pratique: "aleatoire", encadrement: "binome", effets: { filet: 1, finesse: 1, deplacement: 1 } },
  { id: "montante-descendante", nom: "Montante-descendante", famille: "jeu", duree: 90, intensite: 7, pratique: "aleatoire", encadrement: "groupe", contenuVarie: true, effets: { sangFroid: 1, lectureJeu: 1, endurance: 0.5 } },
  { id: "fins-de-sets", nom: "Fins de sets serrées (départ à 18-18)", famille: "jeu", duree: 60, intensite: 6, pratique: "aleatoire", encadrement: "binome", effets: { sangFroid: 2, lectureJeu: 0.5 } },
  { id: "simulation-match", nom: "Simulation de match complet en 3 sets", famille: "jeu", duree: 75, intensite: 8, pratique: "aleatoire", encadrement: "binome", effets: { endurance: 2, sangFroid: 1, lectureJeu: 1, deplacement: 0.5 } },
  { id: "sparring-plus-fort", nom: "Matchs contre plus fort (sparring)", famille: "jeu", duree: 60, intensite: 7, pratique: "aleatoire", encadrement: "binome", effets: { lectureJeu: 2, defense: 1, deplacement: 0.5 } },
  { id: "jeu-cible", nom: "Matchs contre plus faible, en ciblant un point faible", famille: "jeu", duree: 60, intensite: 5, pratique: "aleatoire", encadrement: "binome", cibleLibre: true, effets: { lectureJeu: 0.5 } },

  // ---- formats complets
  { id: "club-dirige", nom: "Entraînement dirigé du club", famille: "formats", duree: 120, intensite: 5, pratique: "variee", encadrement: "groupe", contenuVarie: true, effets: { ...TOUT_LE_JEU, lectureJeu: 0.5 } },
  { id: "cours-particulier", nom: "Cours particulier avec un coach", famille: "formats", duree: 60, intensite: 6, pratique: "variee", encadrement: "coach", cibleLibre: true, effets: {} },
  { id: "stage-intensif", nom: "Stage (journée, 2 séances de 2 h avec pauses)", famille: "formats", duree: 240, intensite: 4, pratique: "variee", encadrement: "coach", contenuVarie: true, effets: { ...TOUT_LE_JEU, lectureJeu: 1, sangFroid: 0.5 } },

  // ---- hors terrain : tactique, mental, récupération
  { id: "video-ses-matchs", nom: "Analyse vidéo de ses propres matchs", famille: "hors-terrain", duree: 60, intensite: 1, pratique: "hors-terrain", encadrement: "seul", effets: { lectureJeu: 2 } },
  { id: "video-haut-niveau", nom: "Regarder des matchs de haut niveau", famille: "hors-terrain", duree: 90, intensite: 1, pratique: "hors-terrain", encadrement: "seul", effets: { lectureJeu: 1 } },
  { id: "plan-de-match", nom: "Observation de l'adversaire et plan de match", famille: "hors-terrain", duree: 45, intensite: 1, pratique: "hors-terrain", encadrement: "seul", effets: { lectureJeu: 2 } },
  { id: "debrief", nom: "Débrief d'après-match", famille: "hors-terrain", duree: 30, intensite: 1, pratique: "hors-terrain", encadrement: "seul", effets: { lectureJeu: 1, sangFroid: 1 } },
  { id: "prepa-mentale", nom: "Préparation mentale (routines entre les points, visualisation)", famille: "hors-terrain", duree: 30, intensite: 2, pratique: "hors-terrain", encadrement: "seul", effets: { sangFroid: 2 } },
  { id: "relaxation", nom: "Relaxation, méditation", famille: "hors-terrain", duree: 30, intensite: 1, pratique: "hors-terrain", encadrement: "seul", effets: { recuperation: 0.5 } },
  { id: "recup-active", nom: "Récupération active (vélo léger, piscine)", famille: "hors-terrain", duree: 30, intensite: 2, pratique: "hors-terrain", encadrement: "seul", effets: { recuperation: 1 } },

  // ---- compétition : un match (tournoi ou interclubs)
  { id: "match-competition", nom: "Match de compétition", famille: "competition", duree: 35, intensite: 8, pratique: "aleatoire", encadrement: "binome", contenuVarie: true, effets: { lectureJeu: 1, sangFroid: 1, deplacement: 0.3, endurance: 0.3 } },
];

const PAR_ID = new Map(CATALOGUE.map(s => [s.id, s]));

export function typeSeance(id: string): TypeSeance {
  const s = PAR_ID.get(id);
  if (!s) throw new Error(`séance inconnue : ${id}`);
  return s;
}

/** une séance inscrite au programme d'un jour */
export interface SeanceProgrammee {
  id: string;
  /** minutes ; durée de référence du catalogue si absente */
  duree?: number;
  /** attribut travaillé, pour les séances à cible libre */
  cible?: Attribut;
  /**
   * qualité de l'encadrement et du créneau (niveau du coach, nombre de
   * joueurs) : multiplie la progression ; 1 par défaut
   */
  qualiteEncadrement?: number;
  /** thème du jour d'une séance de club : nom et attributs travaillés en priorité */
  theme?: { nom: string; accent: Attribut[] };
  /** pour un match : la discipline jouée (on progresse dans ce qu'on joue) */
  discipline?: "simple" | "double" | "mixte";
  /** qualité du jour de la séance (contenu, partenaires, envie) : multiplie la progression ; 1 par défaut */
  variation?: number;
}

/** la charge physique d'une séance programmée, pour le modèle de forme */
export function chargeDe(sp: SeanceProgrammee): Seance {
  const t = typeSeance(sp.id);
  return { type: t.famille === "competition" ? "match" : "entrainement", duree: sp.duree ?? t.duree, intensite: t.intensite };
}

/**
 * les exercices proposés en dehors des entraînements : peu nombreux, courts,
 * faisables seul ; plus il y en a dans la semaine, plus le joueur s'use
 */
export const EXERCICES_PERSO: readonly { id: string; duree: number; groupe: "physique" | "recuperation" }[] = [
  { id: "footing", duree: 30, groupe: "physique" },
  { id: "renforcement-preventif", duree: 20, groupe: "physique" },
  { id: "muscu-haut-gainage", duree: 30, groupe: "physique" },
  { id: "echelle-appuis", duree: 20, groupe: "physique" },
  { id: "mobilite-hanche", duree: 20, groupe: "recuperation" },
  { id: "mobilite-yoga", duree: 30, groupe: "recuperation" },
  { id: "recup-active", duree: 20, groupe: "recuperation" },
  { id: "prepa-mentale", duree: 15, groupe: "recuperation" },
  { id: "video-ses-matchs", duree: 30, groupe: "recuperation" },
];

/** au-delà, le joueur est prévenu qu'il risque de s'épuiser */
export const MAX_SEANCES_PERSO_SEMAINE = 3;
