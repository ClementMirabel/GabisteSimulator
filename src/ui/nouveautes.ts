/** Version du jeu et journal des nouveautés, affichés dans « À propos et données » (la plus récente d'abord). */
import { version } from "../../package.json";

export const VERSION = version;

export const NOUVEAUTES: readonly { version: string; date: string; points: readonly string[] }[] = [
  {
    version: "0.11.0", date: "décembre 2026",
    points: [
      "Avant un match et à chaque pause, choisis l'énergie que tu y mets : gérer, normal ou à fond. Gérer un match facile garde de la forme pour la suite du tournoi.",
      "La forme affichée avant un match tient compte des matchs déjà joués dans la journée, en interclubs aussi.",
      "Le déroulé des points d'un match terminé se replie, pour alléger la page.",
    ],
  },
  {
    version: "0.10.2", date: "décembre 2026",
    points: [
      "En match, le score ralentit à partir de 13 et annonce les volants de set et de match.",
      "Deux courbes montrent la course au score, point par point, et un volant passe du côté de celui qui gagne le point.",
    ],
  },
  {
    version: "0.10.1", date: "décembre 2026",
    points: ["En début de saison, tes adversaires reprennent aussi : ils n'ont plus leur meilleure forme dès septembre."],
  },
  {
    version: "0.10.0", date: "décembre 2026",
    points: [
      "Les matchs se jouent point par point, en tournoi comme en interclubs : le score défile, avec une pause à 8 et entre les sets pour changer de plan de jeu.",
      "À la pause, tu sens si ton plan fonctionne ; entre les sets, ton partenaire, l'entraîneur ou un coéquipier te conseille.",
      "Tes chances de victoire évoluent avec le score, et le fil des points reste affiché après le match.",
    ],
  },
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
