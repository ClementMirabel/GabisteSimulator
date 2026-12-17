import { describe, expect, it } from "vitest";
import { attributsDeDepart, nouvellePartie, type Partie } from "../moteur/partie";
import { momentsForts } from "./animations";

const partie = (): Partie => nouvellePartie({ nom: "Test A", genre: "homme", attributs: attributsDeDepart("homme") }, 7);

describe("les moments forts à animer", () => {
  it("un changement de classement, à la hausse ou à la baisse", () => {
    const p = partie(), q = { ...p, classements: { ...p.classements, simple: "R6", double: "D9" } } as Partie;
    expect(momentsForts(p, q).classements.map(x => [x.discipline, x.a, x.monte])).toEqual([["simple", "R6", true], ["double", "D9", false]]);
  });

  it("une victoire se fête, pas une défaite ; un tableau remporté bien plus", () => {
    const p = partie();
    const apres = (sets: [number, number][]) => ({ ...p, journee: { dernierMatch: { sets, plans: [] } } }) as unknown as Partie;
    const gagne = momentsForts(p, apres([[15, 8], [15, 10]])).volants;
    expect(gagne).toBeGreaterThan(0);
    expect(momentsForts(p, apres([[8, 15], [10, 15]])).volants).toBe(0);
    const titre = { ...p, resultats: [{ stade: "vainqueur" }] } as unknown as Partie;
    expect(momentsForts(p, titre).volants).toBeGreaterThan(gagne);
  });

  it("rien pour une partie qui commence, ou une autre partie chargée", () => {
    const p = partie(), autre = { ...p, graine: 99, classements: { ...p.classements, simple: "N3" } } as Partie;
    expect(momentsForts(null, p)).toEqual({ volants: 0, classements: [], paliers: [] });
    expect(momentsForts(p, autre)).toEqual({ volants: 0, classements: [], paliers: [] });
    // un palier du parcours
    expect(momentsForts(p, { ...p, paliers: { club: ["2026-10-01"] } }).paliers.map(x => [x.theme.id, x.rang, x.avant])).toEqual([["club", 0, 0]]);
  });
});
