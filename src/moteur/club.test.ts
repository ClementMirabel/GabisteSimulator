import { describe, expect, it } from "vitest";
import { auMoins } from "./classements";
import { creneauxAccessibles, seanceDuCreneau, CRENEAUX_GAB, type ProfilAcces } from "./club";

const ids = (p: ProfilAcces) => creneauxAccessibles(p).map(c => c.id).filter(id => !id.startsWith("midi"));

describe("classements", () => {
  it("ordre FFBaD", () => {
    expect(auMoins("R4", "R5")).toBe(true);
    expect(auMoins("R6", "R5")).toBe(false);
    expect(auMoins("N3", "R4")).toBe(true);
  });
});

describe("créneaux du club", () => {
  it("à l'arrivée en D7 : le mardi seulement, et le jeu libre des midis", () => {
    const p: ProfilAcces = { meilleurClassement: "D7", genre: "homme", equipe: null };
    expect(ids(p)).toEqual(["mardi"]);
    expect(creneauxAccessibles(p).filter(c => c.id.startsWith("midi"))).toHaveLength(5);
  });

  it("à partir de R5 : + le mercredi, à l'horaire hommes ou femmes", () => {
    expect(ids({ meilleurClassement: "R5", genre: "homme", equipe: null })).toEqual(["mardi", "mercredi-hommes"]);
    expect(ids({ meilleurClassement: "R4", genre: "femme", equipe: null })).toEqual(["mardi", "mercredi-femmes"]);
  });

  it("à partir de N3 : le jeudi remplace le mardi ; en équipe 1 ou 2 : + le lundi", () => {
    expect(ids({ meilleurClassement: "N3", genre: "homme", equipe: 3 })).toEqual(["mercredi-hommes", "jeudi"]);
    expect(ids({ meilleurClassement: "N3", genre: "homme", equipe: 2 })).toEqual(["mercredi-hommes", "jeudi", "lundi"]);
  });

  it("durées et qualité d'encadrement : mardi 2 h débutant, mercredi 1 h 30 diplômé d'État", () => {
    const parId = (id: string) => seanceDuCreneau(CRENEAUX_GAB.find(c => c.id === id)!);
    expect(parId("mardi")).toMatchObject({ id: "club-dirige", duree: 120 });
    expect(parId("mercredi-hommes")).toMatchObject({ id: "club-dirige", duree: 90 });
    expect(parId("mercredi-hommes").qualiteEncadrement!).toBeGreaterThan(parId("mardi").qualiteEncadrement!);
    expect(parId("midi-1")).toEqual({ id: "jeu-libre", duree: 90 });
  });
});
