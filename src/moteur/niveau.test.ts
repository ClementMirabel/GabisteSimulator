import { describe, expect, it } from "vitest";
import { attributsUniformes } from "./attributs";
import {
  DISCIPLINES, NOTES_SEUILS, POIDS_DISCIPLINES, SEUILS_COTE, classementDeCote, coteDeNote, modificateurForme,
  niveauJoueur, noteDiscipline, probaVictoire,
} from "./niveau";
import { PROFIL_D7, SCENARIOS_PROGRESSION, simulerScenarioProgression } from "./scenarios";

describe("note de discipline", () => {
  it("les poids de chaque discipline font 1", () => {
    for (const d of DISCIPLINES) {
      const somme = Object.values(POIDS_DISCIPLINES[d]).reduce((a, b) => a + b!, 0);
      expect(somme).toBeCloseTo(1, 6);
    }
  });

  it("des attributs tous à 60 donnent une note de 60 partout", () => {
    for (const d of DISCIPLINES) expect(noteDiscipline(attributsUniformes(60), d)).toBeCloseTo(60, 6);
  });

  it("chaque discipline valorise ses attributs : le smash pèse plus en double qu'en simple", () => {
    const attaquant = { ...attributsUniformes(55), attaque: 75, reflexes: 70 };
    expect(noteDiscipline(attaquant, "double")).toBeGreaterThan(noteDiscipline(attaquant, "simple"));
    const courreur = { ...attributsUniformes(55), deplacement: 75, endurance: 75 };
    expect(noteDiscipline(courreur, "simple")).toBeGreaterThan(noteDiscipline(courreur, "double"));
  });
});

describe("note → cote → classement", () => {
  it("la note seuil d'un classement donne exactement le seuil officiel de cote", () => {
    for (const [c, note] of Object.entries(NOTES_SEUILS))
      expect(coteDeNote(note, "homme", "simple")).toBeCloseTo(SEUILS_COTE.H.simple[c as keyof typeof NOTES_SEUILS], 6);
  });

  it("cote croissante avec la note, prolongée au-delà de N1", () => {
    let precedente = -1;
    for (let n = 20; n <= 95; n += 0.5) {
      const c = coteDeNote(n, "femme", "double");
      expect(c).toBeGreaterThan(precedente);
      precedente = c;
    }
    expect(coteDeNote(85, "homme", "simple")).toBeGreaterThan(4000);
  });

  it("classements : D7 à 1352 en simple homme, NC sous 400", () => {
    expect(classementDeCote(1352, "homme", "simple")).toBe("D7");
    expect(classementDeCote(1351, "homme", "simple")).toBe("D8");
    expect(classementDeCote(399, "homme", "simple")).toBe("NC");
    expect(classementDeCote(5000, "homme", "simple")).toBe("N1");
  });

  it("le D7 générique de départ est bien D7 dans les trois tableaux", () => {
    const n = niveauJoueur(PROFIL_D7, "homme");
    for (const d of DISCIPLINES) expect(n[d].classement).toBe("D7");
  });

  it("à note égale, une joueuse a le même classement qu'un joueur (seuils par sexe)", () => {
    const a = attributsUniformes(60);
    for (const d of DISCIPLINES)
      expect(niveauJoueur(a, "femme")[d].classement).toBe(niveauJoueur(a, "homme")[d].classement);
  });
});

describe("probabilité de victoire", () => {
  it("symétrique, 50 % à cote égale", () => {
    expect(probaVictoire(1500, 1500, "simple")).toBe(0.5);
    expect(probaVictoire(1600, 1500, "double") + probaVictoire(1500, 1600, "double")).toBeCloseTo(1, 10);
  });

  it("modèle du club : 100 points d'avance en simple ≈ 61 %, moins décisif en double et en mixte", () => {
    expect(probaVictoire(1600, 1500, "simple")).toBeCloseTo(0.61, 2);
    expect(probaVictoire(1600, 1500, "double")).toBeLessThan(probaVictoire(1600, 1500, "simple"));
    expect(probaVictoire(1600, 1500, "mixte")).toBeLessThan(probaVictoire(1600, 1500, "double"));
  });

  it("la forme du jour pèse : en grande forme, on bat plus souvent le même adversaire", () => {
    expect(modificateurForme(65)).toBe(0);
    expect(modificateurForme(50)).toBeLessThan(0);
    const adversaire = coteDeNote(55, "homme", "simple");
    const enForme = niveauJoueur(PROFIL_D7, "homme", 85).simple.cote;
    const fatigue = niveauJoueur(PROFIL_D7, "homme", 30).simple.cote;
    expect(probaVictoire(enForme, adversaire, "simple")).toBeGreaterThan(probaVictoire(fatigue, adversaire, "simple") + 0.15);
  });
});

describe("rythme de carrière (D7 générique, une saison)", () => {
  const classementFinal = (nom: string) => {
    const { fin } = simulerScenarioProgression(SCENARIOS_PROGRESSION.find(s => s.nom === nom)!);
    return niveauJoueur(fin.attributs, "homme");
  };

  it("avec le seul mardi, on reste D7", () => {
    for (const d of DISCIPLINES) expect(classementFinal("Mardi seul")[d].classement).toBe("D7");
  });

  it("en ajoutant les midis et la compétition, on passe R6 en une saison", () => {
    const n = classementFinal("Mardi + 2 midis");
    expect(DISCIPLINES.some(d => n[d].classement === "R6")).toBe(true);
  });
});
