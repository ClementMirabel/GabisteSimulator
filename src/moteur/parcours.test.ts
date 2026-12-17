import { describe, expect, it } from "vitest";
import { ATOUTS, MATIERES, THEMES, atoutsDuTheme, nouveauxPaliers, type Atout, type Atouts, type Carriere } from "./parcours";
import { attributsDeDepart, avancerParcours, carriereDe, connaissanceDe, nouvellePartie, renforcerAtout, talentsAChoisir, type Partie } from "./partie";
import { SUCCES, succesDebloques } from "./succes";

const partie = () => nouvellePartie({ nom: "Test P", genre: "homme", attributs: attributsDeDepart("homme") }, 4);
const zero = carriereDe(partie());
const tableau = (x: object) => ({ date: "2026-10-03", tournoi: "T", tableau: "S1", discipline: "simple", teteDeSerie: 1, inscrits: 8, numeroTableau: 1, nombreTableaux: 1, stade: "poule", victoires: 0, defaites: 0, points: 0, matchs: [], ...x });
const match = (score: string, victoire: boolean, chances?: number) => ({ tour: "", adversaires: "", cotesAdverses: [1000], victoire, score, forme: 50, points: 0, ...(chances != null ? { chances } : {}) });

describe("le parcours", () => {
  it("chaque thème a un palier par matière, et chaque succès a sa place", () => {
    for (const t of THEMES) expect(t.paliers).toHaveLength(MATIERES.length);
    const places = new Set<string>([...THEMES.map(t => t.id), "trophee"]);
    for (const s of SUCCES) expect(places.has(s.theme)).toBe(true);
    expect(SUCCES.filter(s => s.indice).every(s => s.theme === "trophee")).toBe(true);
  });

  it("compte toute la carrière : tableaux, outsiders, trois sets, équipe, moments partagés", () => {
    const p = { ...partie(), resultats: [
      tableau({ stade: "vainqueur", matchs: [match("12-15 16-14 15-9", true, 40), match("15-10 15-12", true, 20)] }),
      tableau({ stade: "victoire 5-3", interclubs: true, matchs: [match("15-10 15-12", true)] }),
    ], journal: [
      { date: "2026-10-01", type: "relation", texte: "Verre après la séance avec A et B." }, { date: "2026-10-02", type: "relation", texte: "Running du GAB 🏃 : sortie avec A." },
      { date: "2026-10-02", type: "relation", texte: "Running du GAB 🏃 : sortie manquée, tu étais en compétition." }, { date: "2026-10-03", type: "relation", texte: "Badloween : tu as passé la soirée avec A." },
    ] } as unknown as Partie;
    expect(carriereDe(p)).toMatchObject({ tableaux: 1, finales: 1, tableauxGagnes: 1, outsider: 2, exploits: 1, troisSets: 1, retours: 1, prolongations: 1, victoiresEquipe: 1, moments: 3 });
  });

  it("les paliers se gagnent dans l'ordre, donnent un talent à choisir, et ne se perdent pas", () => {
    const c: Carriere = { ...zero, tableaux: 12, tableauxGagnes: 50 };
    // sans quatre finales, pas d'or malgré les tableaux gagnés
    expect(nouveauxPaliers(c, {}).map(x => [x.theme.id, x.rang])).toEqual([["competiteur", 0], ["competiteur", 1]]);
    expect(nouveauxPaliers(zero, { competiteur: ["2026-10-01", "2026-11-01"] })).toEqual([]);
    const p = { ...partie(), resultats: [1, 2, 3].map(() => tableau({})) } as unknown as Partie;
    const q = avancerParcours(p, "2026-10-04");
    expect(q.paliers).toEqual({ competiteur: ["2026-10-04"] });
    expect(q.etat.points).toBe(p.etat.points);
    expect(talentsAChoisir(q)).toBe(1);
    expect(avancerParcours(q, "2026-10-05")).toBe(q);
  });

  it("une partie d'avant le parcours garde ce qu'elle a mérité, sans points en plus", () => {
    const p = { ...partie(), paliers: undefined, resultats: [1, 2, 3].map(() => tableau({})) } as unknown as Partie;
    const q = avancerParcours(p);
    expect(q.paliers).toEqual({ competiteur: [""] });
    expect(q.etat.points).toBe(p.etat.points);
  });

  it("les trophées secrets", () => {
    const ids = (x: object) => succesDebloques([], { tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", ...x }).map(s => s.id);
    expect(ids({ setsDuMatch: [[5, 15], [15, 10], [15, 12]] })).toContain("phenix");
    expect(ids({ setsDuMatch: [[5, 15], [15, 10], [12, 15]] })).not.toContain("phenix");
    expect(ids({ setsDuMatch: [[18, 16], [16, 18], [17, 15]] })).toContain("marathon");
    expect(ids({ stade: "vainqueur", lendemainDeVerre: true })).toContain("fetard");
  });

  it("un palier renforce un talent de son thème, une seule fois", () => {
    for (const t of THEMES) expect(atoutsDuTheme(t.id)).toHaveLength(2);
    const p = { ...partie(), paliers: { mental: ["2026-10-01", "2026-11-01"] } } as Partie;
    expect(() => renforcerAtout(p, "endurant")).toThrow(/palier/);
    const q = renforcerAtout(renforcerAtout(p, "tueur"), "tueur");
    expect(q.atouts).toEqual({ tueur: 2 });
    expect(talentsAChoisir(q)).toBe(0);
    expect(() => renforcerAtout(q, "tete-froide")).toThrow();
    for (const a of Object.keys(ATOUTS) as Atout[]) expect(ATOUTS[a].effet(2)).not.toBe(ATOUTS[a].effet(1));
  });

  it("l'œil de lynx connaît d'avance une part des inconnus, plus grande à chaque rang", () => {
    const connus = (atouts: Atouts) => Array.from({ length: 200 }, (_, i) => connaissanceDe({ ...partie0, atouts }, `Inconnu ${i}`)).filter(x => x >= 2).length;
    const partie0 = partie();
    expect(connus({})).toBe(0);
    expect(connus({ lynx: 1 })).toBeGreaterThan(15);
    expect(connus({ lynx: 4 })).toBeGreaterThan(connus({ lynx: 1 }) * 2);
  });
});
