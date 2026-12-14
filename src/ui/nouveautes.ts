/** Version du jeu et journal des nouveautés, affichés dans « À propos et données » (la plus récente d'abord). */
import { version } from "../../package.json";

export const VERSION = version;

export const NOUVEAUTES: readonly { version: string; date: string; points: readonly string[] }[] = [
  {
    version: "0.9.0", date: "décembre 2026",
    points: [
      "Dix équipes d'interclubs, de la N2 à la D4, avec leurs vraies poules ; une joueuse trouve sa place dès la rentrée.",
      "Le vrai calendrier des circuits jeunes de l'Isère et des championnats départementaux et régionaux, avec un titre de champion à gagner.",
      "Des adversaires réels, venus surtout des clubs proches du tournoi.",
      "Le Collectif progression, ouvert à tous les niveaux.",
      "Les groupes d'amis proposent des soirées, et les membres du club vieillissent, partent et arrivent d'une saison à l'autre.",
      "Une page Entraînement qui montre l'effet de chaque changement sur ta forme.",
      "Le jeu se joue sur téléphone, avec une visite guidée pour débuter.",
      "Des sauvegardes protégées : copie de secours et écran de récupération.",
    ],
  },
];
