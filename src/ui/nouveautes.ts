/** Version du jeu et journal des nouveautés, affichés dans « À propos et données » (la plus récente d'abord). */
import { version } from "../../package.json";

export const VERSION = version;

export const NOUVEAUTES: readonly { version: string; date: string; points: readonly string[] }[] = [
  {
    version: "0.17.0", date: "décembre 2026",
    points: [
      "Les talents : chaque palier du parcours renforce un talent à choisir parmi deux (Endurant ou Grands jours, Tueur ou Tête froide…). Douze talents en tout, et les paliers déjà gagnés comptent.",
      "Les paliers ne donnent donc plus de points à placer. S'il te restait 1 à 4 points, ils sont arrondis à 5.",
      "L'étagère des trophées prend le style des badges : une icône par exploit, en argent ou en or pour les plus durs.",
    ],
  },
  {
    version: "0.16.0", date: "décembre 2026",
    points: ["Le mini-terrain : pendant tes matchs, chaque point se joue vu de dessus. Le volant voyage selon ton plan de jeu, et les échanges s'allongent en fin de set."],
  },
  {
    version: "0.15.0", date: "décembre 2026",
    points: [
      "Le parcours, dans l'onglet Joueur : six thèmes (compétiteur, chasseur de têtes, mental d'acier, bosseur, esprit d'équipe, vie du club) et un badge par thème, dont l'icône passe du plastique au bronze, à l'argent, à l'or puis à la plume d'oie.",
      "Les succès y sont rangés par thème, et les plus insolites sur une étagère de trophées. Trois sont secrets.",
      "Progression calée sur les vrais joueurs de la région : plus on est fort, plus un +1 coûte cher, et les membres du club qui jouent en équipe progressent eux aussi.",
    ],
  },
  {
    version: "0.14.0", date: "décembre 2026",
    points: [
      "Plus de vie à l'écran : le score bascule à chaque point, la carte bat sur un volant de set ou de match, la jauge de chances glisse, les victoires se fêtent et un changement de classement se voit. Rien ne bouge si ton appareil demande de réduire les animations.",
      "Avant un match et aux pauses, tes stats du moment : ce que la fatigue et le moral leur retirent ou leur apportent. La fatigue touche d'abord le physique, puis quelques coups au hasard ; ton plan de jeu et les conseils en tiennent compte."],
  },
  {
    version: "0.13.0", date: "décembre 2026",
    points: [
      "Les tournois par équipes se jouent match par match : les tiens point par point, avec plan de jeu, énergie et conseils, comme en tournoi et en interclubs.",
      "En équipe, le banc est à fond derrière toi : les coéquipiers qui lisent bien le jeu te conseillent aussi à la pause, en plein set.",
      "Capitaine, le temps s'arrête la veille d'une rencontre d'interclubs ou d'un tournoi par équipes tant que ta composition n'est pas validée.",
      "Corrigé aussi dans les parties en cours : les soirées et les stages acceptés une saison ne valent plus pour la suivante.",
    ],
  },
  {
    version: "0.12.1", date: "décembre 2026",
    points: [
      "Nouveau succès, « Miraculé » : sauver au moins 3 volants de match et s'imposer, en tournoi ou en interclubs.",
      "« Rouleau compresseur » : gagner un set en laissant 3 points au plus. Et pour les plus ambitieux, « Sans partage » : le 15-0.",
      "Onze succès de la vie du club : verres, soirées, sorties, groupe d'amis, paire fidèle, brassard de capitaine…",
      "Corrigé : à la deuxième saison, on ne participe plus aux soirées du club qu'on a refusées."],
  },
  {
    version: "0.12.0", date: "décembre 2026",
    points: [
      "L'adversaire s'adapte : à force de voir le même plan de jeu, il s'y habitue et ce plan rapporte de moins en moins. Change de jeu à une pause pour le surprendre.",
      "Un plan adapté à tes points forts et aux points faibles d'en face compte davantage, même contre plus fort que toi.",
      "Ta confiance monte et descend avec les séries de points et les volants de set ; le sang-froid limite les baisses et fait la différence sur les points clés.",
      "Les moments forts du match sont commentés en direct, et résumés une fois le match terminé."],
  },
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
