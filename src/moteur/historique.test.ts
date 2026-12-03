import { describe, expect, it } from "vitest";
import { debutSaison, genererCalendrier, jourSemaine } from "./calendrier";
import type { AdversaireConnu, TournoiRecurrent } from "./donnees";
import { creerHasard } from "./hasard";
import { avancerJourAuto, nouvellePartie, repondre, type Partie } from "./partie";
import { composerTableau } from "./tournoi";
import { attributsUniformes } from "./attributs";

const RECURRENT: TournoiRecurrent = {
  nom: "tournoi régional de la Plume Crolloise", dernierNom: "13ème tournoi régional de la Plume Crolloise", edition: 13, saison: 2026,
  jourDeSaison: 81, soiree: false, saisons: 5, joueursClub: 12, disciplines: ["double", "mixte"], ville: "Crolles", lat: 45.284, lon: 5.884,
};

describe("données historiques", () => {
  it("un tournoi récurrent revient chaque saison à sa semaine habituelle, avec l'édition suivante", () => {
    const saison1 = genererCalendrier(creerHasard(1), [], 1, [RECURRENT]);
    const t = saison1.find(x => x.nom.includes("Plume Crolloise"))!;
    expect(t.nom).toBe("14e tournoi régional de la Plume Crolloise");
    expect(jourSemaine(t.date)).toBe(6);
    const ecart = (new Date(t.date).getTime() - new Date(debutSaison(1)).getTime()) / 86400000;
    expect(Math.abs(ecart - RECURRENT.jourDeSaison)).toBeLessThanOrEqual(4);
    expect(t).toMatchObject({ ville: "Crolles", joueursClub: 12, disciplines: ["double", "mixte"] });
  });

  it("de gros tournois nationaux, loin de Grenoble, pour les séries R5 à N1", () => {
    const nationaux = genererCalendrier(creerHasard(1)).filter(t => t.distance > 200);
    expect(nationaux.length).toBeGreaterThanOrEqual(8);
    for (const t of nationaux) {
      expect(t.gros).toBe(true);
      expect(t.series).toContain("N1");
      expect(t.series).not.toContain("D7");
    }
  });

  it("les adversaires connus gardent leur vrai club ; près de Grenoble, ceux des clubs voisins reviennent plus souvent", () => {
    const connus: AdversaireConnu[] = [
      ...Array.from({ length: 10 }, (_, i) => ({ noms: [`Voisin N${i}`], genres: ["homme" as const], cotes: [1450], rencontres: 4, clubs: ["BCG38"] })),
      ...Array.from({ length: 10 }, (_, i) => ({ noms: [`Lointain N${i}`], genres: ["homme" as const], cotes: [1450], rencontres: 4, clubs: ["BCL59"] })),
    ];
    let voisin = 0, lointain = 0;
    for (let g = 0; g < 60; g++) {
      const t = composerTableau(creerHasard(g), "simple", "homme", ["D7"], 8, [1450], { simple: connus }, [], undefined, 10);
      for (const a of t.adversaires) {
        if (a.noms[0].startsWith("Voisin")) { voisin++; expect(a.clubs[0]).toBe("BCG38"); }
        if (a.noms[0].startsWith("Lointain")) { lointain++; expect(a.clubs[0]).toBe("BCL59"); }
      }
    }
    expect(voisin).toBeGreaterThan(lointain);
  });

  it("approchant du niveau N, un joueur N du club propose un gros tournoi lointain ; accepter inscrit le joueur", () => {
    let p: Partie = nouvellePartie({ nom: "Moi", genre: "homme", attributs: attributsUniformes(66) }, 2);
    let invitation;
    for (let i = 0; i < 120 && !invitation; i++) {
      p = avancerJourAuto(p);
      // les gros tournois lointains (les membres proposent aussi des tournois proches)
      invitation = p.messages!.find(m => m.action?.type === "voyage" && !m.reponse && p.calendrier.find(t => t.id === (m.action as { tournoiId: string }).tournoiId)!.distance > 200);
    }
    expect(invitation).toBeDefined();
    const action = invitation!.action as { tournoiId: string };
    p = repondre(p, invitation!.id, "oui");
    expect(p.inscriptions.some(x => x.tournoiId === action.tournoiId)).toBe(true);
    expect(p.calendrier.find(t => t.id === action.tournoiId)!.distance).toBeGreaterThan(200);
  });
});
