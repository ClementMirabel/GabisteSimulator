import { describe, expect, it } from "vitest";
import { effetStress, pressionDuTour, pressionInterclubs, ressentiPression } from "./stress";

describe("stress en compétition", () => {
  it("plus le match compte, plus la pression monte", () => {
    expect(pressionDuTour("poule A")).toBeLessThan(pressionDuTour("quart de finale"));
    expect(pressionDuTour("demi-finale")).toBeLessThan(pressionDuTour("finale"));
    expect(pressionInterclubs("PR")).toBeLessThan(pressionInterclubs("R2"));
    expect(pressionInterclubs("R2")).toBeLessThan(pressionInterclubs("N2"));
  });

  it("l'expérience et le sang-froid réduisent le malus", () => {
    const finale = pressionDuTour("finale");
    const debutant = effetStress({ sangFroid: 45, experience: 0 }, finale);
    expect(debutant).toBeLessThan(-50);
    expect(effetStress({ sangFroid: 45, experience: 150 }, finale)).toBeGreaterThan(debutant + 40);
    expect(effetStress({ sangFroid: 85, experience: 0 }, finale)).toBeGreaterThan(debutant + 40);
  });

  it("à domicile : le joueur serein est porté par le public, le débutant nerveux peut le subir", () => {
    expect(effetStress({ sangFroid: 70, experience: 200, domicile: true }, pressionDuTour("poule A"))).toBeGreaterThan(15);
    expect(ressentiPression(effetStress({ sangFroid: 70, experience: 200, domicile: true }, pressionDuTour("poule A"))).niveau).toBe("porte");
    expect(effetStress({ sangFroid: 35, experience: 0, domicile: true }, pressionDuTour("finale"))).toBeLessThan(-40);
  });

  it("en interclubs, l'inexpérience s'efface en une trentaine de matchs", () => {
    const p = pressionInterclubs("R3");
    expect(effetStress({ sangFroid: 50, experience: 0 }, p, "interclubs")).toBeLessThan(-30);
    expect(effetStress({ sangFroid: 50, experience: 30 }, p, "interclubs")).toBeGreaterThan(-15);
  });

  it("dans un tableau, le stress du joueur est noté sur ses matchs", async () => {
    const { nouvellePartie, inscrire, avancerJusquAuTournoi, tournoisAVenir, modifiable } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p = nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "jeune" }, 3);
    const t = tournoisAVenir(p).find(x => x.disciplines.includes("simple") && x.series.includes(p.classements.simple) && modifiable(p, x) && x.date > "2026-09-20" && x.date < "2026-11-30" && !x.soiree)!;
    p = avancerJusquAuTournoi(inscrire(p, t.id, ["simple"]));
    expect(p.journee).toBeTruthy();
    const mesMatchs = p.journee!.resultat.matchs.filter(m => m.a.joueur || m.b.joueur);
    expect(mesMatchs.every(m => (m.stress ?? 0) < 0)).toBe(true);
  });

  it("les tournois du GAB (Trophée des Alpes, Bonnes Résolutions) se jouent à Grenoble, à domicile", async () => {
    const { genererCalendrier } = await import("./calendrier");
    const { creerHasard } = await import("./hasard");
    const { DONNEES_CLUB } = await import("./donnees");
    const gab = genererCalendrier(creerHasard(2), [], 0, DONNEES_CLUB.tournoisRecurrents).filter(t => t.gab);
    expect(gab.some(t => /Trophée des Alpes/.test(t.nom))).toBe(true);
    expect(gab.every(t => t.ville === "Grenoble")).toBe(true);
  });
});
