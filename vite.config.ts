import { defineConfig } from "vite";

// chemins relatifs : le jeu fonctionne aussi bien à la racine d'un domaine
// que sous https://clementmirabel.github.io/GabisteSimulator/
export default defineConfig({
  base: "./",
});
