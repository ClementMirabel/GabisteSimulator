/**
 * Le style de jeu, choisi à la création : il fixe les points forts (plafond
 * plus haut) et le point faible (plafond plus bas) du joueur.
 */
import { ATTRIBUTS, type Attribut, type Attributs } from "./attributs.ts";
import { aleaDeCle } from "./club.ts";
import { ECART_TALENT } from "./progression.ts";
import { profilRegional } from "./regional.ts";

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

/** le style de jeu d'un autre joueur (membre du club, adversaire) : toujours le même pour un même nom */
const STYLES_PAR_NOM = new Map<string, StyleJeu>();
export function styleDeNom(nom: string): StyleJeu {
  let s = STYLES_PAR_NOM.get(nom);
  if (!s) {
    // un joueur de la région : le style qui ressemble le plus à ses vrais points forts et faibles
    const profil = profilRegional(nom);
    const ecarts = profil ? ATTRIBUTS.map(a => profil.ecarts[a] ?? 0) : [];
    s = profil && ecarts.some(v => v !== 0)
      ? styleProche(Object.fromEntries(ATTRIBUTS.map((a, i) => [a, 50 + ecarts[i]])) as Attributs)
      : STYLES_JEU[Math.floor(aleaDeCle(`style-jeu|${nom}`) * STYLES_JEU.length)];
    STYLES_PAR_NOM.set(nom, s);
  }
  return s;
}

/**
 * complémentarité de deux styles dans une paire, en points de cote : un
 * attaquant et un joueur de filet se complètent (l'un au fond, l'autre
 * devant), deux défenseurs se marchent dessus
 */
const COMPLEMENTS: [StyleJeu, StyleJeu, number][] = [
  ["attaquant", "filet", 40], ["attaquant", "defenseur", 25], ["attaquant", "technicien", 20], ["attaquant", "stratege", 20], ["attaquant", "athlete", 15], ["attaquant", "attaquant", -10],
  ["defenseur", "filet", 20], ["defenseur", "technicien", 10], ["defenseur", "stratege", 10], ["defenseur", "athlete", 0], ["defenseur", "defenseur", -20],
  ["filet", "athlete", 25], ["filet", "stratege", 15], ["filet", "technicien", 0], ["filet", "filet", -15],
  ["technicien", "athlete", 20], ["technicien", "stratege", 0], ["technicien", "technicien", -5],
  ["stratege", "athlete", 20], ["stratege", "stratege", -10], ["athlete", "athlete", 0],
];
// une matrice indexée par style : la complémentarité est évaluée très souvent (compositions d'interclubs)
const INDEX_STYLE = Object.fromEntries(STYLES_JEU.map((s, i) => [s, i])) as Record<StyleJeu, number>;
const MATRICE = STYLES_JEU.map(() => STYLES_JEU.map(() => 0));
for (const [x, y, v] of COMPLEMENTS) MATRICE[INDEX_STYLE[x]][INDEX_STYLE[y]] = MATRICE[INDEX_STYLE[y]][INDEX_STYLE[x]] = v;
export const complementarite = (a: StyleJeu, b: StyleJeu): number => MATRICE[INDEX_STYLE[a]][INDEX_STYLE[b]];

/** le style qui ressemble le plus à un jeu (membre incarné) : ses points forts au-dessus de sa moyenne, son point faible en dessous */
export function styleProche(attributs: Attributs): StyleJeu {
  const moyenne = ATTRIBUTS.reduce((s, a) => s + attributs[a], 0) / ATTRIBUTS.length;
  const score = (st: StyleJeu) => {
    const s = STYLES[st];
    return attributs[s.forts[0]] + attributs[s.forts[1]] - 2 * moyenne + (moyenne - attributs[s.faible]);
  };
  return STYLES_JEU.reduce((meilleur, st) => (score(st) > score(meilleur) ? st : meilleur));
}
