import { describe, expect, it } from "vitest";
import { auMoins } from "./classements";
import { creneauxAccessibles, seanceDuCreneau, CRENEAUX_GAB, type ProfilAcces } from "./club";

// les entraînements de niveau (le Collectif progression, tous niveaux, est testé à part)
const ids = (p: ProfilAcces) => creneauxAccessibles(p).map(c => c.id).filter(id => !id.startsWith("midi") && !id.startsWith("collectif"));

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

  it("à partir de N3 : + le jeudi (le mardi s'arrête à N3) ; en équipe 1 ou 2 : + le lundi", () => {
    expect(ids({ meilleurClassement: "N3", genre: "homme", equipe: 3 })).toEqual(["mardi", "mercredi-hommes", "jeudi"]);
    expect(ids({ meilleurClassement: "N2", genre: "homme", equipe: 2 })).toEqual(["mercredi-hommes", "jeudi", "lundi"]);
  });

  it("sous D7, pas d'entraînement de niveau : le Collectif progression et le jeu libre des midis", () => {
    expect(ids({ meilleurClassement: "D8", genre: "femme", equipe: null })).toEqual([]);
    expect(creneauxAccessibles({ meilleurClassement: "D8", genre: "femme", equipe: null }).filter(c => c.alterne).map(c => c.id)).toEqual(["collectif-lundi", "collectif-jeudi"]);
  });

  it("les jeunes : leurs créneaux selon leur niveau, en plus des créneaux adultes ; pas le midi", () => {
    const jeune = (c: ProfilAcces["meilleurClassement"]) => creneauxAccessibles({ meilleurClassement: c, genre: "homme", equipe: null, jeune: true }).map(x => x.id).filter(id => !id.startsWith("collectif"));
    expect(jeune("D7")).toEqual(["mardi", "jeunes-lundi", "jeunes-mercredi", "jeunes-jeudi"]);
    // le mercredi d'Elwenn s'arrête à D7 : au-dessus, celui de Jordan à la même heure
    expect(jeune("R5")).toEqual(["mardi", "mercredi-hommes", "jeunes-lundi", "jeunes-mardi", "jeunes-mercredi-elite", "jeunes-jeudi"]);
    expect(jeune("P12")).toContain("jeunes-mercredi");
    expect(ids({ meilleurClassement: "R5", genre: "homme", equipe: null })).not.toContain("jeunes-lundi");
  });

  it("durées et qualité d'encadrement : mardi 2 h en grand groupe, mercredi 1 h 30 en groupe resserré", () => {
    const parId = (id: string) => seanceDuCreneau(CRENEAUX_GAB.find(c => c.id === id)!);
    expect(parId("mardi")).toMatchObject({ id: "club-dirige", duree: 120 });
    expect(parId("mercredi-hommes")).toMatchObject({ id: "club-dirige", duree: 90 });
    expect(parId("mercredi-hommes").qualiteEncadrement!).toBeGreaterThan(parId("mardi").qualiteEncadrement!);
    expect(parId("midi-1")).toEqual({ id: "jeu-libre", duree: 90 });
  });
});
