import { defineConfig } from "vitest/config";

// chemins relatifs : le jeu fonctionne aussi bien à la racine d'un domaine
// que sous https://clementmirabel.github.io/GabisteSimulator/
export default defineConfig({
  base: "./",
  // bien des tests jouent une saison entière : plus de 5 s (délai par défaut) sur la machine de publication de GitHub
  test: { testTimeout: 120_000 },
});
