import { describe, expect, it } from "vitest";
import { attributsUniformes } from "./attributs";
import { creneauxAccessibles } from "./club";
import { avancerSemaine, nouvellePartie, profilAcces, saisonSuivante, seancesDuJour, type Partie } from "./partie";
import { PROFILS, parametresDuJoueur } from "./profils";

const BASE = attributsUniformes(54);
const partie = (profil: "jeune" | "etudiant" | "adulte", graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: BASE, profil }, graine);
const moyenne = (p: Partie) => Object.values(p.etat.attributs).reduce((a, b) => a + b, 0) / 14;

describe("profils de départ", () => {
  it("âge dans la tranche du profil ; l'adulte lit mieux le jeu, le jeune a plus de marge", () => {
    for (const profil of ["jeune", "etudiant", "adulte"] as const) {
      const p = partie(profil);
      expect(p.joueur.age).toBeGreaterThanOrEqual(PROFILS[profil].ages[0]);
      expect(p.joueur.age).toBeLessThanOrEqual(PROFILS[profil].ages[1]);
    }
    expect(partie("adulte").etat.attributs.lectureJeu).toBeGreaterThan(partie("jeune").etat.attributs.lectureJeu);
    expect(parametresDuJoueur("jeune", 16).potentiel).toBeGreaterThan(parametresDuJoueur("adulte", 27).potentiel);
    expect(parametresDuJoueur("adulte", 30).taux).toBeLessThan(parametresDuJoueur("adulte", 23).taux);
  });

  it("le jeune n'a pas le midi (il est en cours) mais a son entraînement jeunes", () => {
    const ids = (p: Partie) => creneauxAccessibles(profilAcces(p)).map(c => c.id);
    expect(ids(partie("jeune"))).toContain("jeunes-mercredi");
    expect(ids(partie("jeune")).some(c => c.startsWith("midi"))).toBe(false);
    expect(ids(partie("adulte"))).not.toContain("jeunes-mercredi");
    expect(ids(partie("adulte"))).toContain("midi-1");
  });

  it("l'étudiant perd des séances pendant les partiels de janvier", () => {
    const p: Partie = { ...partie("etudiant"), programme: { creneaux: ["mardi", "midi-1", "midi-4"], perso: { 3: [{ id: "footing" }] }, exceptions: {} } };
    const seances = (debut: string) => Array.from({ length: 14 }, (_, i) => {
      const d = new Date(debut + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + i);
      return seancesDuJour(p, d.toISOString().slice(0, 10)).length;
    }).reduce((a, b) => a + b, 0);
    expect(seances("2027-01-04")).toBeLessThan(seances("2027-02-01") / 2);
  });

  it("à programme égal, un jeune progresse plus vite qu'un adulte ; l'âge avance d'un an par saison", () => {
    const saison = (p: Partie) => { while (!p.terminee) p = avancerSemaine(p); return p; };
    const jeune = saison({ ...partie("jeune"), programme: { creneaux: ["mardi", "jeunes-mercredi"], perso: {}, exceptions: {} } });
    const adulte = saison({ ...partie("adulte"), programme: { creneaux: ["mardi", "midi-1"], perso: {}, exceptions: {} } });
    expect(moyenne(jeune) - moyenne(partie("jeune"))).toBeGreaterThan(moyenne(adulte) - moyenne(partie("adulte")));
    expect(saisonSuivante(jeune).joueur.age).toBe(jeune.joueur.age! + 1);
  }, 90000);
});
