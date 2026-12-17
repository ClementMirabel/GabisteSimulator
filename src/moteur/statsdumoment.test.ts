import { describe, expect, it } from "vitest";
import { attributsUniformes } from "./attributs";
import { PLAN_NEUTRE, bonusPlan } from "./coaching";
import { DISCIPLINES, modificateurForme, noteDiscipline } from "./niveau";
import { coupsDuJour, jeuxSelonEtat, statsDuMoment } from "./statsdumoment";

const base = attributsUniformes(55);
const etat = (forme: number, moral = 0, d: "simple" | "double" | "mixte" = "simple", cle = "jour", matin = forme) => statsDuMoment(base, { matin, forme, reference: 65, moral, d, cle });

describe("les stats du moment", () => {
  it("répartissent l'effet de la forme sans changer les chances : la note de la discipline bouge d'autant", () => {
    for (const d of DISCIPLINES) for (const forme of [30, 45, 65, 85])
      expect(noteDiscipline(etat(forme, 0, d).attributs, d) - noteDiscipline(base, d)).toBeCloseTo(modificateurForme(forme), 6);
  });

  it("la fatigue touche surtout le physique, un peu trois coups du jour, jamais le mental", () => {
    const { attributs: a } = etat(35), touches = coupsDuJour("jour");
    const perte = (x: keyof typeof a) => 55 - a[x];
    expect(Math.min(perte("endurance"), perte("explosivite"), perte("deplacement"))).toBeGreaterThan(perte(touches[0]));
    expect(touches).toHaveLength(3);
    for (const c of touches) expect(perte(c)).toBeGreaterThan(0);
    expect(perte("sangFroid") + perte("lectureJeu")).toBe(0);
    // d'un jour à l'autre, ce ne sont pas les mêmes coups
    expect(new Set(["a", "b", "c", "d", "e"].map(k => [...coupsDuJour(k)].sort().join())).size).toBeGreaterThan(1);
  });

  it("la fatigue des matchs du jour se voit toujours, même si la forme du matin la compense", () => {
    const s = etat(65, 0, "simple", "jour", 75);
    expect(s.attributs.endurance).toBeCloseTo(55, 6);
    expect(s.forme.endurance).toBeGreaterThan(1);
    expect(s.fatigue.endurance).toBeLessThan(-1);
  });

  it("le moral joue sur le mental", () => {
    const { attributs: a } = etat(65, -30);
    expect(a.sangFroid).toBeLessThan(55);
    expect(a.lectureJeu).toBeLessThan(55);
    expect(a.endurance).toBe(55);
  });

  it("fatigué, un jeu rapide rapporte moins, et c'est ce jeu-là qu'on signale", () => {
    const rapide = { ...PLAN_NEUTRE, rythme: 2 }, fatigue = etat(35).attributs;
    expect(bonusPlan(rapide, fatigue, base)).toBeLessThan(bonusPlan(rapide, base, base));
    expect(["rapide", "patient"]).toContain(jeuxSelonEtat(base, fatigue).gene);
    expect(jeuxSelonEtat(base, etat(65).attributs)).toEqual({});
  });
});
