/**
 * Le style de jeu, choisi à la création : il fixe les points forts (plafond
 * plus haut) et le point faible (plafond plus bas) du joueur.
 */
import { ATTRIBUTS, type Attribut, type Attributs } from "./attributs.ts";
import { ECART_TALENT } from "./progression.ts";

export type StyleJeu = "attaquant" | "defenseur" | "filet" | "technicien" | "stratege" | "athlete";

export const STYLES: Record<StyleJeu, { nom: string; description: string; forts: [Attribut, Attribut]; faible: Attribut }> = {
  attaquant: { nom: "Attaquant", description: "smashe fort et monte vite au filet pour conclure", forts: ["attaque", "explosivite"], faible: "defense" },
  defenseur: { nom: "Défenseur", description: "relance tout et use l'adversaire", forts: ["defense", "endurance"], faible: "attaque" },
  filet: { nom: "Joueur de filet", description: "à l'aise devant, rapide des mains", forts: ["filet", "reflexes"], faible: "endurance" },
  technicien: { nom: "Technicien", description: "joue juste, place et feinte", forts: ["finesse", "revers"], faible: "explosivite" },
  stratege: { nom: "Stratège", description: "lit le jeu et garde la tête froide", forts: ["lectureJeu", "sangFroid"], faible: "deplacement" },
  athlete: { nom: "Athlète", description: "couvre tout le terrain, ne lâche rien physiquement", forts: ["deplacement", "endurance"], faible: "finesse" },
};

export const STYLES_JEU = Object.keys(STYLES) as StyleJeu[];

/** les talents d'un style : écart de plafond sur ses deux points forts et son point faible */
export function talentsDuStyle(style: StyleJeu): Partial<Record<Attribut, number>> {
  const s = STYLES[style];
  return { [s.forts[0]]: ECART_TALENT, [s.forts[1]]: ECART_TALENT, [s.faible]: -ECART_TALENT };
}

/** le style qui ressemble le plus à un jeu (membre incarné) : ses points forts au-dessus de sa moyenne, son point faible en dessous */
export function styleProche(attributs: Attributs): StyleJeu {
  const moyenne = ATTRIBUTS.reduce((s, a) => s + attributs[a], 0) / ATTRIBUTS.length;
  const score = (st: StyleJeu) => {
    const s = STYLES[st];
    return attributs[s.forts[0]] + attributs[s.forts[1]] - 2 * moyenne + (moyenne - attributs[s.faible]);
  };
  return STYLES_JEU.reduce((meilleur, st) => (score(st) > score(meilleur) ? st : meilleur));
}
