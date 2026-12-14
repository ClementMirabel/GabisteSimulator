# Gabiste Simulateur

Un jeu de carrière de badminton, dans le navigateur : tu arrives au Grenoble Alpes Badminton (GAB), tu t'entraînes, tu joues des tournois et des interclubs, et tu te fais une place dans la vie du club.

**Jouer : https://clementmirabel.github.io/GabisteSimulator/**

Le jeu est en bêta. Il fonctionne sur ordinateur et sur téléphone, sans compte ; la partie reste dans ton navigateur. Les nouveautés sont listées dans le jeu, dans « À propos et données ».

## Un projet non officiel

Ce projet est indépendant : ce n'est pas un produit de la FFBaD, de la ligue Auvergne-Rhône-Alpes ni du comité de l'Isère.

Le jeu s'appuie sur des données publiques (myffbad, ICBaD, comité de l'Isère, ligue AURA) : classements, calendriers et poules d'interclubs. Les profils privés n'apparaissent jamais sous leur nom. Tout le reste est inventé : styles de jeu, amitiés, messages et résultats simulés ne décrivent pas les personnes réelles.

**Tu figures dans le jeu et tu ne le souhaites pas ?** [Ouvre une demande](https://github.com/ClementMirabel/GabisteSimulator/issues) et ton nom sera retiré à la mise à jour suivante. Les demandes sont publiques : indique seulement le nom à retirer.

## Signaler un bug

[Ouvre une demande](https://github.com/ClementMirabel/GabisteSimulator/issues) en précisant la date dans le jeu et ce que tu faisais. Si tu peux, joins ta partie (« Exporter la partie », dans le menu).

## Développer

Il faut une version récente de [Node.js](https://nodejs.org/).

```sh
npm install
npm run dev      # le jeu en local, rechargé à chaque modification
npm test         # les tests
npm run build    # la version de production, dans dist/
```

Le jeu est écrit en TypeScript, sans bibliothèque d'interface.

| Dossier | Contenu |
|---|---|
| `src/moteur/` | Les règles du jeu, indépendantes de l'affichage, et leurs tests |
| `src/ui/` | L'affichage, les clics et la sauvegarde |
| `src/donnees/` | Les données réelles, en JSON |
| `scripts/` | Les simulations qui servent à régler l'équilibre du jeu |

Chaque push sur `main` lance les tests, puis met le jeu en ligne s'ils passent.

Pour retirer une personne, ajoute son nom dans `src/donnees/retraits.json`, tel qu'il figure sur myffbad : il est remplacé partout par un nom fictif. Comme ce fichier est public, mieux vaut aussi effacer le nom des fichiers de données d'origine.
