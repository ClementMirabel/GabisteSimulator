import { describe, expect, it } from "vitest";
import { PLAN_NEUTRE } from "./coaching";
import { creerHasard } from "./hasard";
import { jouerEtape, matchFini, type MatchEnCours } from "./match";
import { confianceDuMatch } from "./mental";
import { commentaireDuPoint, recitDuMatch } from "./recit";

describe("le mental pendant un match", () => {
  it("une série gagnée remonte la confiance, une série perdue l'entame, moins avec du sang-froid", () => {
    const c = (points: string, sangFroid = 50) => confianceDuMatch({ deroules: [points] }, sangFroid);
    expect(c("0101")).toBe(0);
    expect(c("011111")).toBeGreaterThan(0.3);
    expect(c("100000")).toBeLessThan(-0.3);
    expect(c("100000", 90)).toBeGreaterThan(c("100000", 20));
  });

  it("ne change pas les chances avec un sang-froid moyen ; le sang-froid et les points clés les font bouger", () => {
    const victoires = (sangFroid: number, pointsCles: number) => {
      let v = 0;
      for (let s = 0; s < 1500; s++) {
        const h = creerHasard(s);
        let m: MatchEnCours = { sets: [], plans: [] };
        while (!matchFini(m)) m = jouerEtape(h, m, 0.5, PLAN_NEUTRE, { d: "simple", sangFroid, pointsCles });
        if (m.sets.filter(([a, b]) => a > b).length === 2) v++;
      }
      return v / 1500;
    };
    const moyen = victoires(50, 0);
    expect(Math.abs(moyen - 0.5)).toBeLessThan(0.04);
    expect(victoires(80, 0.7)).toBeGreaterThan(moyen + 0.01);
    expect(victoires(20, -0.7)).toBeLessThan(moyen - 0.01);
  });
});

describe("le récit du match", () => {
  const serie = (n: number, c: "0" | "1") => c.repeat(n);
  it("commente les volants de set et les séries, pas les points ordinaires", () => {
    expect(commentaireDuPoint("10", undefined, "x")).toBe("");
    expect(commentaireDuPoint("01111", undefined, "x")).toBe("4 points d'affilée pour toi !");
    expect(commentaireDuPoint(`${serie(14, "0")}1`, undefined, "x")).toMatch(/^Volant de set sauvé/);
    expect(commentaireDuPoint(`${serie(14, "1")}0`, undefined, "x", { moi: true, eux: false })).toMatch(/^Volant de match manqué/);
  });

  it("retient les faits marquants du match", () => {
    const facile = serie(3, "0") + serie(15, "1"), perdu = serie(3, "1") + serie(15, "0");
    // mené 5-14 au troisième set, il sauve neuf volants de match
    const retour = serie(5, "1") + serie(14, "0") + serie(11, "1");
    expect(recitDuMatch([facile, perdu, retour], [[15, 3], [3, 15], [16, 14]])).toMatch(/^Tu sauves 9 volants de match avant de t'imposer/);
    expect(recitDuMatch([], [[15, 3], [15, 3]])).toBe("");
  });
});
