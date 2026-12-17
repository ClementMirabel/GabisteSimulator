import { describe, expect, it } from "vitest";
import { attributsUniformes } from "./attributs";
import { avancerSemaine, definirProgramme, inscriptionConseillee, nouvellePartie } from "./partie";
import { POINTS_PALIERS } from "./parcours";
import { PROFIL_D7 } from "./scenarios";
import { effetDuMatch, succesDebloques, type ContexteSucces, type MatchDuJoueur } from "./succes";

const match = (m: Partial<MatchDuJoueur>): MatchDuJoueur =>
  ({ victoire: true, chances: 0.5, sets: [[15, 10], [15, 12]], classementAdverse: "D7", ...m });
const contexte = (c: Partial<ContexteSucces>): ContexteSucces =>
  ({ tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 1, meilleurClassement: "D7", ...c });

describe("effet des résultats", () => {
  const attributs = attributsUniformes(55);

  it("un exploit renforce le sang-froid et la lecture du jeu, d'autant plus que les chances étaient faibles", () => {
    const petit = effetDuMatch(match({ chances: 0.35 }), attributs)!;
    const grand = effetDuMatch(match({ chances: 0.12 }), attributs)!;
    expect(grand.gains.sangFroid!).toBeGreaterThan(petit.gains.sangFroid!);
    expect(grand.gains.lectureJeu!).toBeGreaterThan(0);
    expect(grand.raison).toMatch(/exploit \(12 %/);
  });

  it("une victoire attendue n'apporte rien de plus ; une défaite non plus", () => {
    expect(effetDuMatch(match({ chances: 0.7 }), attributs)).toBeNull();
    expect(effetDuMatch(match({ victoire: false, chances: 0.2 }), attributs)).toBeNull();
  });

  it("gagner en trois sets ou au point décisif forge le sang-froid", () => {
    const e = effetDuMatch(match({ chances: 0.6, sets: [[12, 15], [21, 20], [15, 13]] }), attributs)!;
    expect(e.gains.sangFroid!).toBeGreaterThan(0.1);
    expect(e.gains.endurance!).toBeGreaterThan(0);
  });

  it("plus l'attribut approche du potentiel, moins le gain est grand", () => {
    const bas = effetDuMatch(match({ chances: 0.2 }), attributsUniformes(50))!;
    const haut = effetDuMatch(match({ chances: 0.2 }), attributsUniformes(75))!;
    expect(haut.gains.sangFroid!).toBeLessThan(bas.gains.sangFroid!);
  });
});

describe("succès", () => {
  it("battre mon premier R6, gagner avec moins de 25 % de chances", () => {
    const ids = succesDebloques([], contexte({ matchsDuJour: [match({ classementAdverse: "R6", chances: 0.2 })] })).map(s => s.id);
    expect(ids).toEqual(expect.arrayContaining(["premiere-victoire", "battre-R6", "exploit-25"]));
    expect(ids).not.toContain("battre-R5");
  });

  it("Intouchable : un tableau gagné en au moins 5 matchs, tous en deux sets", () => {
    const net = Array.from({ length: 5 }, () => match({}));
    const ids = (c: Partial<ContexteSucces>) => succesDebloques([], contexte(c)).map(s => s.id);
    expect(ids({ stade: "vainqueur", matchsDuJour: net })).toContain("sans-set-perdu");
    expect(ids({ stade: "vainqueur", matchsDuJour: net.slice(1) })).not.toContain("sans-set-perdu");
    expect(ids({ stade: "vainqueur", matchsDuJour: [...net.slice(1), match({ sets: [[13, 15], [15, 10], [15, 9]] })] })).not.toContain("sans-set-perdu");
    expect(ids({ stade: "finale", matchsDuJour: net })).not.toContain("sans-set-perdu");
  });

  it("un succès déjà obtenu ne revient pas", () => {
    const ids = succesDebloques(["premiere-victoire"], contexte({ matchsDuJour: [match({})] })).map(s => s.id);
    expect(ids).not.toContain("premiere-victoire");
  });

  it("au fil d'une saison, des succès se débloquent et sont annoncés dans le journal", () => {
    let p = definirProgramme(nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 5), { creneaux: ["mardi", "midi-1"], perso: {}, exceptions: {} });
    while (!p.terminee) p = avancerSemaine(inscriptionConseillee(p));
    expect((p.succes ?? []).length).toBeGreaterThan(3);
    const lignes = p.journal.filter(e => e.type === "succes");
    expect(lignes.filter(e => e.texte.startsWith("Succès débloqué")).length).toBe(p.succes!.length);
    // les paliers du parcours s'annoncent aussi
    expect(lignes.filter(e => e.texte.startsWith("Parcours ")).length).toBe(Object.values(p.paliers!).flat().length);
    expect(p.resultats.some(r => r.effets?.length)).toBe(true);
  });
});

describe("points des succès", () => {
  it("un succès donne 5 points à placer, 10 pour les plus durs ; ils s'ajoutent à ceux des niveaux", async () => {
    const { SUCCES } = await import("./succes");
    const { avancerSemaine, inscriptionConseillee, nouvellePartie } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    expect(SUCCES.find(s => s.id === "premiere-victoire")!.points).toBe(5);
    expect(SUCCES.find(s => s.id === "titre")!.points).toBe(10);
    let p = nouvellePartie({ nom: "X", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, 3);
    for (let s = 0; s < 16; s++) { if (s % 2 === 0) p = inscriptionConseillee(p); p = avancerSemaine(p); }
    expect((p.succes ?? []).length).toBeGreaterThan(0);
    const points = (p.succes ?? []).reduce((a, x) => a + SUCCES.find(s => s.id === x.id)!.points, 0);
    const paliers = Object.values(p.paliers!).flatMap(dates => dates!.map((_, i) => POINTS_PALIERS[i])).reduce((a: number, x) => a + x, 0);
    expect(p.etat.points).toBe(((p.etat.niveau ?? 1) - 1) * 5 + points + paliers);
  }, 90000);
});
