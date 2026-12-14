import { describe, expect, it } from "vitest";
import { retirer } from "./retirer.ts";

const donnees = () => ({
  club: {
    membres: [
      { nom: "Ana EXEMPLE", genre: "femme", classements: ["D9", "D8", "D8"], partenaire: "Bob FICTIF" },
      { nom: "Bob FICTIF", genre: "homme", classements: ["D7", "D7", "R6"], partenaire: "Ana EXEMPLE" },
    ],
    adversaires: { simple: [{ noms: ["Zoé TEST"] }], double: [{ noms: ["Zoé TEST", "Léo AUTRE"] }, { noms: ["Max AUTRE", "Léo AUTRE"] }] },
  },
  region: {
    etiquettes: ["Joue avec tout le monde", "Paire attitrée en double avec Zoé TEST", "Paire attitrée en mixte avec Léo AUTRE"],
    joueurs: [{ n: "Zoé TEST", g: "F" as const }, { n: "Léo AUTRE", g: "H" as const }, { n: "Ana EXEMPLE", g: "F" as const }],
  },
});

describe("retirer une personne des données", () => {
  it("un joueur de la région prend un nom fictif ; plus aucune trace de son nom, les autres ne bougent pas", () => {
    const { club, region } = donnees();
    expect(retirer(club, region, ["zoe test"])).toHaveLength(1); // sans accent ni majuscule : reconnu quand même
    expect(JSON.stringify([club, region])).not.toContain("TEST");
    expect(region.joueurs[0].n).toMatch(/^\S+ [A-Z]+$/);
    expect(region.joueurs[1].n).toBe("Léo AUTRE");
    expect(region.etiquettes).toEqual(["Joue avec tout le monde", "Paire attitrée en double", "Paire attitrée en mixte avec Léo AUTRE"]);
    expect(club.adversaires.double).toEqual([{ noms: ["Max AUTRE", "Léo AUTRE"] }]);
  });

  it("un membre du club devient anonyme à la même place, et n'est plus le partenaire de personne", () => {
    const { club, region } = donnees();
    retirer(club, region, ["Ana EXEMPLE"]);
    expect(club.membres[0]).toEqual({ anonyme: true, genre: "femme", classements: ["D9", "D8", "D8"] });
    expect(club.membres[1]).toEqual({ nom: "Bob FICTIF", genre: "homme", classements: ["D7", "D7", "R6"] });
    expect(JSON.stringify([club, region])).not.toContain("EXEMPLE");
  });

  it("un nom inconnu ne change rien", () => {
    const { club, region } = donnees();
    expect(retirer(club, region, ["Personne ICI"])).toEqual([]);
    expect({ club, region }).toEqual(donnees());
  });
});
