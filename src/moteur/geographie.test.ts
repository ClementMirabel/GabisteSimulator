import { describe, expect, it } from "vitest";
import { attraitDistance, attraitDuClub, departementsAutourDe } from "./geographie";
import { composerTableau } from "./tournoi";
import { creerHasard } from "./hasard";
import { reservoirRegional } from "./regional";

const CLERMONT = { lat: 45.778, lon: 3.087 };
const GRENOBLE = { lat: 45.188, lon: 5.724 };

describe("géographie des tournois", () => {
  it("on vient surtout de près, et de plus loin pour un gros tournoi", () => {
    expect(attraitDistance(10)).toBeGreaterThan(0.9);
    expect(attraitDistance(100)).toBeLessThan(0.15);
    expect(attraitDistance(100, true)).toBeGreaterThan(3 * attraitDistance(100));
    expect(attraitDuClub("XYZ63", CLERMONT)).toBeGreaterThan(attraitDuClub("XYZ38", CLERMONT));
  });

  it("les joueurs générés viennent des départements proches du lieu", () => {
    const deps = departementsAutourDe(CLERMONT);
    expect(deps.filter(d => d === "63").length).toBeGreaterThan(deps.filter(d => d === "38").length);
  });

  it("à Clermont, les inscrits viennent surtout du Puy-de-Dôme ; à Grenoble, de l'Isère", () => {
    const origines = (lieu: { lat: number; lon: number }) => {
      const h = creerHasard(3), compte: Record<string, number> = {};
      for (let k = 0; k < 15; k++) {
        const c = composerTableau(h, "simple", "homme", ["D9", "D8", "D7", "R6"], 30, [1300], reservoirRegional(), [], undefined, 0, departementsAutourDe(lieu), [], { attrait: club => attraitDuClub(club, lieu), horsRegion: false });
        for (const a of c.adversaires) for (const club of a.clubs) { const d = club.slice(-2); compte[d] = (compte[d] ?? 0) + 1; }
      }
      return compte;
    };
    const clermont = origines(CLERMONT), grenoble = origines(GRENOBLE);
    expect(clermont["63"] ?? 0).toBeGreaterThan(clermont["38"] ?? 0);
    expect(grenoble["38"] ?? 0).toBeGreaterThan(grenoble["63"] ?? 0);
  });

  it("dans la région, les inscrits sont de vrais joueurs de la base ; hors région, surtout des inconnus", () => {
    const connus = new Set(Object.values(reservoirRegional()).flat().flatMap(a => a.noms));
    const inventes = (horsRegion: boolean) => {
      const h = creerHasard(5); let n = 0, inv = 0;
      for (let k = 0; k < 10; k++) {
        const c = composerTableau(h, "double", "homme", ["D9", "D8", "D7", "R6"], 30, [1300, 1300], reservoirRegional(), [], undefined, 0, departementsAutourDe(GRENOBLE), [], { attrait: club => attraitDuClub(club, GRENOBLE), horsRegion });
        for (const a of c.adversaires) { n++; if (!a.noms.every(x => connus.has(x))) inv++; }
      }
      return inv / n;
    };
    expect(inventes(false)).toBeLessThan(0.02);
    expect(inventes(true)).toBeGreaterThan(0.5);
  });
});
