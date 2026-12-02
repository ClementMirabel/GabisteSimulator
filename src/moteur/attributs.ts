/**
 * Les 14 attributs d'un joueur, notés de 0 à 100 (en pratique de 35 à 90).
 * Familles inspirées des facteurs de performance de la BWF (Coach Manual
 * niveaux 1 et 2) : technique de frappe, technique de déplacement, physique,
 * tactique et mental.
 */

export const ATTRIBUTS = [
  "coupDroit", "revers", "filet", "serviceRetour",
  "attaque", "finesse", "defense", "reflexes",
  "deplacement", "explosivite", "endurance", "recuperation",
  "lectureJeu", "sangFroid",
] as const;

export type Attribut = (typeof ATTRIBUTS)[number];
export type Attributs = Record<Attribut, number>;

export type FamilleAttribut = "technique" | "frappes" | "physique" | "mental";

export const INFOS_ATTRIBUTS: Record<Attribut, { nom: string; abrege: string; famille: FamilleAttribut; description: string }> = {
  coupDroit: { nom: "Coup droit", abrege: "CD", famille: "technique", description: "qualité et variété côté coup droit" },
  revers: { nom: "Revers", abrege: "Rv", famille: "technique", description: "qualité et variété côté revers" },
  filet: { nom: "Filet", abrege: "Fi", famille: "technique", description: "contre-amorti, filet tournant, rush, lift" },
  serviceRetour: { nom: "Service / retour", abrege: "SR", famille: "technique", description: "services courts et longs, retours" },
  attaque: { nom: "Attaque", abrege: "At", famille: "frappes", description: "smash, kill, stick" },
  finesse: { nom: "Finesse", abrege: "Fn", famille: "frappes", description: "amortis, slices, feintes, placement" },
  defense: { nom: "Défense", abrege: "Df", famille: "frappes", description: "relance, bloc, contre-attaque" },
  reflexes: { nom: "Réflexes", abrege: "Rf", famille: "frappes", description: "jeu à plat, échanges rapides" },
  deplacement: { nom: "Déplacement", abrege: "Dp", famille: "physique", description: "technique de déplacement : split-step, approche, replacement" },
  explosivite: { nom: "Explosivité", abrege: "Ex", famille: "physique", description: "démarrages, vitesse, détente" },
  endurance: { nom: "Endurance", abrege: "En", famille: "physique", description: "tenir un match en 3 sets et les longs échanges" },
  recuperation: { nom: "Récupération", abrege: "Rc", famille: "physique", description: "récupérer entre les matchs et entre les séances" },
  lectureJeu: { nom: "Lecture du jeu", abrege: "Lj", famille: "mental", description: "tactique, anticipation, prise d'information" },
  sangFroid: { nom: "Sang-froid", abrege: "Sf", famille: "mental", description: "points serrés, matchs à enjeu" },
};

/** attributs qui se perdent sans entretien (désentraînement) */
export const ATTRIBUTS_PHYSIQUES: readonly Attribut[] = ["explosivite", "endurance", "recuperation"];

export const attributsUniformes = (valeur: number): Attributs =>
  Object.fromEntries(ATTRIBUTS.map(a => [a, valeur])) as Attributs;
