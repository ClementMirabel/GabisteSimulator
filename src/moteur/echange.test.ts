import { describe, expect, it } from "vitest";
import { FILET, LARGEUR, LONGUEUR, echangeDuPoint } from "./echange";
import { coupDuPoint } from "./recit";

const plans = [undefined, { zone: 2, risque: 2, rythme: 1 }, { zone: -2, risque: -2, rythme: -2 }];
const suites = Array.from({ length: 120 }, (_, i) => [...`${(i * 7919).toString(2)}1${i.toString(2)}`].join(""));

describe("l'échange montré sur le mini-terrain", () => {
  it("se termine comme le point et comme le récit, les camps frappent à tour de rôle, le gagnant précédent sert", () => {
    for (const plan of plans) for (const points of suites) for (const coups of [1, 2, 5, 7]) for (const double of [false, true]) {
      const e = echangeDuPoint(points, plan, "x", coups, double), dernier = e.frappes.at(-1)!;
      expect(e.gagne).toBe(points.at(-1) === "1");
      expect(e.fin).toEqual(coupDuPoint(points, plan, "x").fin);
      expect(dernier.camp).toBe(e.fin.par === "moi" ? 0 : 1);
      e.frappes.forEach((f, i) => { if (i) { expect(f.camp).not.toBe(e.frappes[i - 1].camp); expect(f.de).toEqual(e.frappes[i - 1].a); } });
      if (points.length > 1) expect(e.frappes[0].camp).toBe(points.at(-2) === "1" ? 0 : 1);
      expect(Math.abs(e.frappes.length - coups)).toBeLessThanOrEqual(1);
      expect(e.frappes.reduce((s, f) => s + f.duree, 0)).toBeCloseTo(1, 6);
      // une faute sort du terrain ou reste dans le filet ; un coup gagnant tombe chez l'autre, dans les limites
      const [x, y] = dernier.a, fautif = (e.fin.par === "moi") !== e.gagne;
      expect(fautif).toBe(e.fin.type === "dehors" || e.fin.type === "filet");
      if (e.fin.type === "dehors") expect(x < 0 || x > LONGUEUR).toBe(true);
      else if (e.fin.type === "filet") expect(x).toBe(FILET);
      else { expect(dernier.camp === 0 ? x > FILET && x <= LONGUEUR : x >= 0 && x < FILET).toBe(true); expect(y > 0 && y < LARGEUR).toBe(true); }
    }
  });

  it("le plan se voit : au filet, le joueur amène le volant plus près du filet qu'en fond de court", () => {
    const profondeur = (zone: number) => {
      const xs = suites.flatMap(s => echangeDuPoint(s, { zone, risque: 0, rythme: 0 }, "x", 7, false).frappes.slice(1, -1).filter(f => f.camp === 0).map(f => f.a[0] - FILET));
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(profondeur(2)).toBeLessThan(profondeur(-2) - 0.5);
  });
});
