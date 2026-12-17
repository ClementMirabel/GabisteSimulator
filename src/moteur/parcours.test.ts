import { describe, expect, it } from "vitest";
import { MATIERES, POINTS_PALIERS, THEMES, nouveauxPaliers, type Carriere } from "./parcours";
import { attributsDeDepart, avancerParcours, carriereDe, nouvellePartie, type Partie } from "./partie";
import { SUCCES, succesDebloques } from "./succes";

const partie = () => nouvellePartie({ nom: "Test P", genre: "homme", attributs: attributsDeDepart("homme") }, 4);
const zero = carriereDe(partie());
const tableau = (x: object) => ({ date: "2026-10-03", tournoi: "T", tableau: "S1", discipline: "simple", teteDeSerie: 1, inscrits: 8, numeroTableau: 1, nombreTableaux: 1, stade: "poule", victoires: 0, defaites: 0, points: 0, matchs: [], ...x });
const match = (score: string, victoire: boolean, chances?: number) => ({ tour: "", adversaires: "", cotesAdverses: [1000], victoire, score, forme: 50, points: 0, ...(chances != null ? { chances } : {}) });

describe("le parcours", () => {
  it("chaque thème a un palier par matière, et chaque succès a sa place", () => {
    for (const t of THEMES) expect(t.paliers).toHaveLength(MATIERES.length);
    expect(POINTS_PALIERS).toHaveLength(MATIERES.length);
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

  it("les paliers se gagnent dans l'ordre, rapportent des points, et ne se perdent pas", () => {
    const c: Carriere = { ...zero, tableaux: 12, tableauxGagnes: 50 };
    // sans quatre finales, pas d'or malgré les tableaux gagnés
    expect(nouveauxPaliers(c, {}).map(x => [x.theme.id, x.rang])).toEqual([["competiteur", 0], ["competiteur", 1]]);
    expect(nouveauxPaliers(zero, { competiteur: ["2026-10-01", "2026-11-01"] })).toEqual([]);
    const p = { ...partie(), resultats: [1, 2, 3].map(() => tableau({})) } as unknown as Partie;
    const q = avancerParcours(p, "2026-10-04");
    expect(q.paliers).toEqual({ competiteur: ["2026-10-04"] });
    expect((q.etat.points ?? 0) - (p.etat.points ?? 0)).toBe(POINTS_PALIERS[0]);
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
});
