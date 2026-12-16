import { describe, expect, it } from "vitest";
import { PLAN_NEUTRE } from "./coaching";
import { creerHasard } from "./hasard";
import { avecBonus, chancesActuelles, delaiDuPoint, jouerEtape, matchFini, resumeEtape, scoreDe, setFini, volantDeSet, type MatchEnCours } from "./match";
import { probaVictoire } from "./niveau";
import { tirerMatch } from "./tournoi";

const jouerTout = (h: ReturnType<typeof creerHasard>, p: number) => {
  let m: MatchEnCours = { sets: [], plans: [] };
  while (!matchFini(m)) m = jouerEtape(h, m, p, PLAN_NEUTRE);
  return m;
};

describe("match point par point", () => {
  it("donne les mêmes chances de victoire que le résultat tiré d'un coup, et des sets comparables", () => {
    for (const p of [0.2, 0.5, 0.73]) {
      const h = creerHasard(11), N = 4000;
      let v = 0, v2 = 0, pts = 0, pts2 = 0, sets = 0, sets2 = 0;
      for (let i = 0; i < N; i++) {
        const m = jouerTout(h, p), r = tirerMatch(h, p);
        if (m.sets.filter(([a, b]) => a > b).length === 2) v++;
        if (r.vainqueur === "a") v2++;
        sets += m.sets.length; sets2 += r.sets.length;
        pts += m.sets.reduce((s, [a, b]) => s + a + b, 0); pts2 += r.sets.reduce((s, x) => s + x.a + x.b, 0);
      }
      expect(Math.abs(v / N - p)).toBeLessThan(0.025);
      expect(Math.abs(v2 / N - p)).toBeLessThan(0.025);
      expect(Math.abs(sets - sets2) / N).toBeLessThan(0.05);
      // la durée des matchs, donc la fatigue, reste proche (un peu moins de points perdus en route)
      expect(Math.abs(pts / pts2 - 1)).toBeLessThan(0.1);
    }
  }, 60000);

  it("chaque set s'arrête à la pause de 8, puis à sa fin ; les scores sont réglementaires", () => {
    const h = creerHasard(3);
    for (let i = 0; i < 200; i++) {
      let m: MatchEnCours = { sets: [], plans: [] }, etapes = 0;
      while (!matchFini(m)) {
        const avant = m.sets.length;
        m = jouerEtape(h, m, 0.5, PLAN_NEUTRE); etapes++;
        const [a, b] = scoreDe(m.deroules![avant]);
        if (m.sets.length === avant) expect(Math.max(a, b)).toBe(8);
        else expect(setFini(a, b)).toBe(true);
      }
      expect(etapes).toBe(m.sets.length * 2);
      for (const [a, b] of m.sets) { const g = Math.max(a, b), q = Math.min(a, b); expect(g === 15 ? q <= 13 : g === 21 ? q === 19 || q === 20 : g - q === 2).toBe(true); }
    }
  });

  it("les chances suivent le score, et un plan qui rapporte les augmente", () => {
    expect(chancesActuelles(0.4, { sets: [] })).toBeCloseTo(0.4, 4);
    expect(chancesActuelles(0.4, { sets: [[15, 9]] })).toBeGreaterThan(0.6);
    expect(chancesActuelles(0.5, { sets: [[15, 9]], deroules: ["", "00000000"] })).toBeLessThan(chancesActuelles(0.5, { sets: [[15, 9]] }));
    expect(chancesActuelles(0.5, { sets: [[15, 9], [3, 15]] })).toBeCloseTo(0.5, 4);
    expect(avecBonus(probaVictoire(1500, 1450, "simple"), 40, "simple")).toBeCloseTo(probaVictoire(1540, 1450, "simple"), 6);
  });

  it("un match d'interclubs commencé avant le point par point se poursuit", () => {
    const m = jouerEtape(creerHasard(1), { sets: [[15, 12]], plans: [PLAN_NEUTRE] }, 0.5, PLAN_NEUTRE);
    expect(m.deroules).toHaveLength(2);
    expect(Math.max(...scoreDe(m.deroules![1]))).toBe(8);
  });

  it("raconte la plus longue série de l'étape", () => {
    expect(resumeEtape("", "0011111110")).toBe("Tu enchaînes 7 points d'affilée : de 0-2 à 7-2.");
    expect(resumeEtape("111", "11100000")).toBe("En face, 5 points d'affilée : de 3-0 à 3-5.");
    expect(resumeEtape("", "10101010")).toBe("Personne ne prend le large.");
  });
});

describe("le suspense en fin de set", () => {
  it("annonce le volant de set, jusqu'au point décisif", () => {
    expect([volantDeSet(13, 10), volantDeSet(14, 10), volantDeSet(10, 14), volantDeSet(14, 14), volantDeSet(15, 14), volantDeSet(20, 20)])
      .toEqual(["", "moi", "eux", "", "moi", "deux"]);
  });

  it("les points défilent plus lentement à partir de 13, et encore plus sur un volant de set", () => {
    expect(delaiDuPoint(12, 12, 100)).toBe(100);
    expect(delaiDuPoint(13, 5, 100)).toBeGreaterThan(170);
    expect(delaiDuPoint(13, 13, 100)).toBeGreaterThan(delaiDuPoint(13, 5, 100));
    expect(delaiDuPoint(14, 13, 100)).toBeGreaterThan(delaiDuPoint(13, 13, 100));
  });
});
