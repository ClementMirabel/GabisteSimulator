/**
 * Les profils de départ du joueur. Le potentiel (plafond de progression) et
 * la vitesse de progression sont cachés au joueur, qui n'en voit qu'une
 * appréciation. L'âge avance d'un an à chaque saison ; après 23 ans, la
 * progression ralentit un peu chaque année.
 */
import type { Attribut, Attributs } from "./attributs.ts";
import { dateDeSaison } from "./calendrier.ts";
import { PARAMETRES_PROGRESSION, type ParametresProgression } from "./progression.ts";

export type Profil = "jeune" | "etudiant" | "adulte";

export interface DefinitionProfil {
  nom: string;
  ages: [number, number];
  description: string;
  /** appréciation du potentiel montrée au joueur */
  potentielVisible: string;
  potentiel: number;
  /** multiplicateur de la vitesse de progression */
  vitesse: number;
  /** écarts d'attributs par rapport au profil de départ commun */
  ecarts: Partial<Attributs>;
}

export const PROFILS: Record<Profil, DefinitionProfil> = {
  jeune: {
    nom: "Jeune espoir", ages: [15, 18], potentielVisible: "très élevé",
    description: "Lycéen, tu pars de plus bas (D9, D8 pour une fille), mais tu progresses vite et ta marge est immense ; il te manque encore du recul en match. Pas de jeu libre le midi : tu es en cours.",
    potentiel: 92, vitesse: 1.25, ecarts: { explosivite: 3, recuperation: 3, lectureJeu: -4, sangFroid: -4 },
  },
  etudiant: {
    nom: "Étudiant", ages: [19, 22], potentielVisible: "élevé",
    description: "Du temps et de l'énergie pour progresser, mais les partiels (mi-janvier, fin mai) et la vie étudiante te détournent parfois du terrain.",
    potentiel: 86, vitesse: 1.1, ecarts: { endurance: 2, sangFroid: -2 },
  },
  adulte: {
    nom: "Adulte", ages: [25, 30], potentielVisible: "plus limité",
    description: "Ta marge de progression est plus faible, mais tu lis mieux le jeu et tu gardes la tête froide dans les moments chauds.",
    potentiel: 76, vitesse: 0.9, ecarts: { lectureJeu: 6, sangFroid: 5, explosivite: -2 },
  },
};

/** les attributs de départ d'un profil, à partir d'un profil commun */
export function attributsDuProfil(base: Attributs, profil: Profil): Attributs {
  const a = { ...base };
  for (const [k, v] of Object.entries(PROFILS[profil].ecarts) as [Attribut, number][]) a[k] = Math.max(0, Math.min(100, a[k] + v));
  return a;
}

/** paramètres de progression d'un joueur : potentiel et vitesse du profil, ralentissement avec l'âge après 23 ans */
export function parametresDuJoueur(profil: Profil | undefined, age: number | undefined): ParametresProgression {
  if (!profil) return PARAMETRES_PROGRESSION;
  const def = PROFILS[profil];
  const declin = Math.pow(0.96, Math.max(0, (age ?? 25) - 23));
  return { ...PARAMETRES_PROGRESSION, potentiel: def.potentiel, taux: PARAMETRES_PROGRESSION.taux * def.vitesse * declin };
}

/** l'âge de départ d'un profil (milieu de sa tranche, tiré de la graine) */
export const ageDeDepart = (profil: Profil, alea: number) => {
  const [a, b] = PROFILS[profil].ages;
  return a + Math.floor(alea * (b - a + 1));
};

/** les deux périodes de partiels d'une saison (étudiants) */
export function periodesPartiels(saison: number): { debut: string; fin: string }[] {
  return [
    { debut: dateDeSaison("2027-01-04", saison), fin: dateDeSaison("2027-01-17", saison) },
    { debut: dateDeSaison("2027-05-17", saison), fin: dateDeSaison("2027-05-30", saison) },
  ];
}

export const enPartiels = (profil: Profil | undefined, date: string, saison: number) =>
  profil === "etudiant" && periodesPartiels(saison).some(x => date >= x.debut && date <= x.fin);
