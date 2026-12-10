import { describe, expect, it } from "vitest";
import { attributsDeDepart, creneauxDisponibles, incarnerMembre, membresIncarnables, nouvellePartie, semaineEncadree } from "./partie";
import { CRENEAUX_GAB, creneauxAccessibles } from "./club";
import { nomDuSucces } from "./succes";
import { plusJours } from "./calendrier";

describe("jouabilité : départ, créneaux pour tous, rentrée", () => {
  it("un nouveau joueur commence D7, une nouvelle joueuse R6", () => {
    const h = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme"), profil: "etudiant" }, 3);
    const f = nouvellePartie({ nom: "Test F", genre: "femme", attributs: attributsDeDepart("femme"), profil: "etudiant" }, 3);
    expect(Object.values(h.classements)).toEqual(["D7", "D7", "D7"]);
    expect(Object.values(f.classements)).toEqual(["R6", "R6", "R6"]);
    expect(f.journal[0].texte).toMatch(/classée R6/);
  });

  it("le Collectif progression accueille tous les niveaux adultes, encadré une semaine sur deux", () => {
    const collectifs = CRENEAUX_GAB.filter(c => c.alterne);
    expect(collectifs.map(c => [c.jour, c.debut, c.entraineur])).toEqual([[1, "19:45", "Elwenn HOUHA"], [4, "19:30", "Maud WICHER"]]);
    expect(creneauxAccessibles({ meilleurClassement: "P12", genre: "homme", equipe: null }).some(c => c.alterne)).toBe(true);
    expect(creneauxAccessibles({ meilleurClassement: "P12", genre: "homme", equipe: null, jeune: true }).some(c => c.alterne)).toBe(false);
    const p = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme") }, 5);
    const semaines = Array.from({ length: 6 }, (_, k) => semaineEncadree(p, plusJours("2026-09-07", 7 * k)));
    expect(semaines).toEqual(semaines.map((_, k) => (k % 2 === 0) === semaines[0]));
  });

  it("un membre incarné sous D7 a ses soirées au Collectif, et reçoit les dates de la saison", () => {
    const bas = membresIncarnables().find(m => !m.jeune && m.classements.every(c => /^(P|NC)/.test(c)))!;
    const p = incarnerMembre(bas.nom, 7);
    expect(creneauxDisponibles(p).some(c => c.alterne)).toBe(true);
    const mail = (p.messages ?? []).find(m => m.objet?.includes("dates à retenir"));
    expect(mail?.texte).toMatch(/Trophée des Alpes|Soirée d'intégration/);
  });

  it("les succès s'accordent au féminin", () => {
    expect(nomDuSucces("Classé R6", "femme")).toBe("Classée R6");
    expect(nomDuSucces("Champion régional", "femme")).toBe("Championne régionale");
    expect(nomDuSucces("Champion régional", "homme")).toBe("Champion régional");
  });
});
