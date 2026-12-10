import { describe, expect, it } from "vitest";
import { creerHasard } from "./hasard";
import { joueurAuChoix } from "./partie";
import { meilleursJeunes, profilRegional, reservoirJeunes, reservoirRegional } from "./regional";
import type { Tournoi } from "./calendrier";

const tournoi = (x: Partial<Tournoi>): Tournoi => ({
  id: "t", nom: "Test", ville: "Grenoble", distance: 0, lat: 45.188, lon: 5.724, date: "2026-11-14", competition: "tournoi" as Tournoi["competition"],
  series: ["D9", "D8", "D7"], disciplines: ["double"], inscrits: {}, capacite: {}, gros: false, joueursClub: 0, complet: {}, ...x,
});

describe("adversaires tirés de la base régionale", () => {
  it("un tournoi jeunes : des jeunes de la même catégorie, du territoire du circuit", () => {
    const r = reservoirJeunes("cadet", ["38"]);
    expect(r.simple.length).toBeGreaterThan(10);
    for (const a of [...r.simple, ...r.double]) for (const n of a.noms) {
      const pr = profilRegional(n)!;
      expect(pr.categorie).toBe("cadet");
      expect(pr.departement).toBe("38");
    }
  });

  it("pas de benjamin ni plus jeune dans les tournois adultes", () => {
    const jeunes = reservoirRegional().simple.map(a => profilRegional(a.noms[0])?.categorie).filter(Boolean);
    expect(jeunes.every(c => c === "minime" || c === "cadet" || c === "junior")).toBe(true);
  });

  it("le partenaire au choix est un vrai joueur de la région, de niveau voisin, d'un club plutôt proche", () => {
    const h = creerHasard(4);
    const pris = Array.from({ length: 30 }, () => joueurAuChoix(h, tournoi({}), "double", "homme", 1300, new Set(), null));
    expect(pris.every(x => x && x.genre === "homme" && Math.abs(x.cotes.double - 1300) <= 150 && x.club !== "GAB38")).toBe(true);
    expect(pris.filter(x => x!.departement === "38").length).toBeGreaterThan(15);
    const jeune = joueurAuChoix(h, tournoi({ jeunes: "TDJ" }), "double", "femme", 900, new Set(), "minime");
    expect(jeune?.categorie).toBe("minime");
  });

  it("championnat régional jeunes : les meilleures cotes de la catégorie dans la région", () => {
    const elite = meilleursJeunes("cadet");
    const tous = reservoirJeunes("cadet");
    const moyenne = (xs: { cotes: number[] }[]) => xs.reduce((s, a) => s + a.cotes[0], 0) / xs.length;
    expect(elite.simple.length).toBeLessThan(tous.simple.length);
    expect(moyenne(elite.simple)).toBeGreaterThan(moyenne(tous.simple));
    expect(elite.simple.every(a => profilRegional(a.noms[0])?.categorie === "cadet")).toBe(true);
  });
});

describe("titres de champion", () => {
  it("le vainqueur de la première série d'un championnat est champion : titre accordé, succès débloqué", async () => {
    const { nomDuTitre } = await import("./partie");
    const { succesDebloques } = await import("./succes");
    expect(nomDuTitre(tournoi({ veterans: true, competition: "championnat-departemental" }), "simple", "homme", "departemental")).toBe("Champion départemental vétérans de simple");
    expect(nomDuTitre(tournoi({ jeunes: "autre", competition: "championnat-regional" }), "double", "femme", "regional")).toBe("Championne régionale jeunes de double");
    const base = { tousLesMatchs: [], matchsDuJour: [], stade: "vainqueur", tableauxJoues: 3, meilleurClassement: "D7" as const };
    expect(succesDebloques([], { ...base, titre: "regional" }).map(s => s.id)).toContain("champion-regional");
    expect(succesDebloques([], base).map(s => s.id)).not.toContain("champion-departemental");
  });
});
