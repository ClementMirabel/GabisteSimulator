import { describe, expect, it } from "vitest";
import { SUCCES } from "../moteur/succes";
import { badgeTrophee } from "./badges";

describe("les trophées", () => {
  it("chacun a son icône ; un trophée secret ne montre pas la sienne", () => {
    const icone = (svg: string) => svg.split('class="icone"')[1];
    const trophees = SUCCES.filter(s => s.theme === "trophee");
    const vues = trophees.map(s => icone(badgeTrophee(s.id, true, false)));
    expect(new Set(vues).size).toBe(trophees.length);
    for (const v of vues) expect(v).toMatch(/<path|<text/);
    expect(icone(badgeTrophee("phenix", false, true, true))).toBe(icone(badgeTrophee("marathon", false, true, true)));
  });
});
