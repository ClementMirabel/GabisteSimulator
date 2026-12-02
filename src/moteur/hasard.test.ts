import { describe, expect, it } from "vitest";
import { creerHasard } from "./hasard";

describe("hasard à graine", () => {
  it("même graine, même suite", () => {
    const a = creerHasard(42), b = creerHasard(42);
    const suiteA = Array.from({ length: 5 }, () => a.suivant());
    const suiteB = Array.from({ length: 5 }, () => b.suivant());
    expect(suiteA).toEqual(suiteB);
  });

  it("reprend exactement là où la sauvegarde s'est arrêtée", () => {
    const a = creerHasard(7);
    a.suivant(); a.suivant();
    const reprise = creerHasard(a.etat());
    expect(reprise.suivant()).toBe(a.suivant());
  });

  it("valeurs dans [0, 1[ et réparties", () => {
    const h = creerHasard(1);
    const xs = Array.from({ length: 10000 }, () => h.suivant());
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    const moyenne = xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(moyenne).toBeGreaterThan(0.48);
    expect(moyenne).toBeLessThan(0.52);
  });
});
