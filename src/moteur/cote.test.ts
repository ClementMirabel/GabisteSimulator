import { describe, expect, it } from "vitest";
import {
  ajusterCotes, arrondi, COEFFICIENTS_COMPETITION, penaliteInsuffisance, pointsMatchDouble, pointsMatchSimple, pointsPaire,
} from "./cote";
import { probaVictoire } from "./niveau";

// Les exemples chiffrés viennent de l'annexe 03.06.A01 (édition 2026/1).

describe("échange de points (A01 § 2)", () => {
  it("simple : A (1000) contre B (1250)", () => {
    expect(pointsMatchSimple(1000, 1250, true)).toBe(29);
    expect(pointsMatchSimple(1250, 1000, false)).toBe(-18);
    expect(pointsMatchSimple(1000, 1250, false)).toBe(-11);
    expect(pointsMatchSimple(1250, 1000, true)).toBe(12);
  });

  it("à niveau égal : +20 / -14 ; battu par un joueur 1000 points au-dessus, on ne perd rien ; favori battu : -28", () => {
    expect(pointsMatchSimple(1400, 1420, true)).toBe(20);
    expect(pointsMatchSimple(1400, 1420, false)).toBe(-14);
    expect(pointsMatchSimple(1400, 2500, false)).toBe(0);
    expect(pointsMatchSimple(2500, 1400, false)).toBe(-28);
  });

  it("double : paire A (1000) contre paire B (1250)", () => {
    expect(pointsPaire([1000, 1000], [1250, 1250], true)).toBe(58);
    expect(pointsPaire([1250, 1250], [1000, 1000], false)).toBe(-36);
    expect(pointsPaire([1000, 1000], [1250, 1250], false)).toBe(-22);
    expect(pointsPaire([1250, 1250], [1000, 1000], true)).toBe(24);
  });

  it("répartition dans la paire J1 (1000) / J2 (1650) : 61 % / 39 % en victoire, l'inverse en défaite", () => {
    // paire à 1325 contre une paire à 1325 : +40 en victoire, -28 en défaite
    expect(pointsMatchDouble([1000, 1650], [1325, 1325], true)).toEqual([24, 16]);
    expect(pointsMatchDouble([1650, 1000], [1325, 1325], true)).toEqual([16, 24]);
    expect(pointsMatchDouble([1000, 1650], [1325, 1325], false)).toEqual([-11, -17]);
  });

  it("coefficient d'enjeu : 20 × 1,4 = 28 en championnat régional", () => {
    expect(pointsMatchSimple(1400, 1400, true, COEFFICIENTS_COMPETITION["championnat-regional"])).toBe(28);
  });

  it("arrondi du règlement : 10,5 → 11 et -5,5 → -5", () => {
    expect(arrondi(10.5)).toBe(11);
    expect(arrondi(-5.5)).toBe(-5);
  });

  it("la cote officielle court après le niveau réel : on gagne des points si on est sous-coté, on en perd si on est sur-coté", () => {
    const esperance = (niveauReel: number, cote: number) => {
      const p = probaVictoire(niveauReel, cote, "simple");
      return p * pointsMatchSimple(cote, cote, true) + (1 - p) * pointsMatchSimple(cote, cote, false);
    };
    expect(esperance(1400, 1400)).toBeCloseTo(3, 0);  // « en moyenne, chaque joueur gagne 3 points par match »
    expect(esperance(1600, 1400)).toBeGreaterThan(8);
    expect(esperance(1200, 1400)).toBeLessThan(-3);
  });
});

describe("ajustements (A01 § 3)", () => {
  it("cote minimale inter-disciplines, exemple 1 : 1050 / 700 / 500 (homme) → 1050 / 700 / 550", () => {
    expect(ajusterCotes({ simple: 1050, double: 700, mixte: 500 }, "homme")).toEqual({ simple: 1050, double: 700, mixte: 550 });
  });

  it("cote minimale inter-disciplines, exemple 2 : 700 / 1000 / 500 (femme) → 700 / 1000 / 533", () => {
    expect(ajusterCotes({ simple: 700, double: 1000, mixte: 500 }, "femme")).toEqual({ simple: 700, double: 1000, mixte: 533 });
  });

  it("plancher de 400 et plafond de 3400 en simple dame", () => {
    expect(ajusterCotes({ simple: 386, double: 400, mixte: 400 }, "homme").simple).toBe(400);
    expect(ajusterCotes({ simple: 3410, double: 3000, mixte: 3000 }, "femme").simple).toBe(3400);
  });

  it("insuffisance de matchs : 2000 / 1736 / 1970 avec 3 / 2 / 0 matchs → 1972 / 1700 / 1900", () => {
    expect(2000 - penaliteInsuffisance(2000, 3)).toBe(1972);
    expect(1736 - penaliteInsuffisance(1736, 2)).toBe(1700);
    expect(1970 - penaliteInsuffisance(1970, 0)).toBe(1900);
    expect(penaliteInsuffisance(1970, 5)).toBe(0);
  });
});
