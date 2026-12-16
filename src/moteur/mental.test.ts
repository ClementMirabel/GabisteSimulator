import { describe, expect, it } from "vitest";
import { PLAN_NEUTRE } from "./coaching";
import { creerHasard } from "./hasard";
import { jouerEtape, matchFini, type MatchEnCours } from "./match";
import { confianceDuMatch } from "./mental";
import { commentaireDuPoint, recitDuMatch, volantsDeMatchSauves } from "./recit";
import { succesDebloques } from "./succes";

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
    expect(volantsDeMatchSauves([facile, perdu, retour])).toBe(9);
    // sans set perdu avant, ce ne sont que des volants de set
    expect(volantsDeMatchSauves([retour, facile])).toBe(0);
    const ids = (volantsSauves: number) => succesDebloques([], { tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", volantsSauves }).map(s => s.id);
    expect(ids(3)).toEqual(["miracule"]);
    expect(ids(2)).toEqual([]);
    expect(recitDuMatch([], [[15, 3], [15, 3]])).toBe("");
  });
});

describe("les succès de la vie du club", () => {
  const vie = { verres: 0, tablee: 0, sorties: 0, evenements: 0, partenaires: 0, meilleureAffinite: 0, victoiresEnPaire: 0, groupeAmis: false, capitaine: false };
  const ids = (x: Partial<typeof vie>, autres = {}) => succesDebloques([], { tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", vie: { ...vie, ...x }, ...autres }).map(s => s.id);
  it("verres, tablée, soirées, amitiés et brassard", () => {
    expect(ids({})).toEqual([]);
    expect(ids({ verres: 1, tablee: 5 })).toEqual(["troisieme-mi-temps", "tournee-generale"]);
    expect(ids({ evenements: 4, sorties: 10 })).toEqual(["de-toutes-les-fetes", "bol-d-air"]);
    expect(ids({ partenaires: 3, meilleureAffinite: 80 })).toEqual(["courant-passe", "inseparables"]);
    expect(ids({ groupeAmis: true, capitaine: true })).toEqual(["de-la-bande", "brassard"]);
  });
  it("un set gagné 15-0, pas un set perdu", () => {
    expect(ids({}, { setsDuMatch: [[15, 0], [15, 12]] })).toEqual(["rouleau", "quinze-zero"]);
    expect(ids({}, { setsDuMatch: [[15, 3], [15, 12]] })).toEqual(["rouleau"]);
    expect(ids({}, { setsDuMatch: [[0, 15], [12, 15]] })).toEqual([]);
  });

  it("les soirées acceptées une saison ne valent pas pour la suivante", async () => {
    const { attributsDeDepart, nouvellePartie, saisonSuivante, vieAuClub } = await import("./partie");
    const p = { ...nouvellePartie({ nom: "Test H", genre: "homme" as const, attributs: attributsDeDepart("homme") }, 4), terminee: true, agenda: { evenements: ["integration", "badnoel"], stages: [] } };
    expect(vieAuClub(p, "2027-06-30").evenements).toBe(2);
    expect(vieAuClub(saisonSuivante(p), "2028-06-30").evenements).toBe(0);
  });
});
