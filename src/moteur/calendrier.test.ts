import { describe, expect, it } from "vitest";
import {
  DEBUT_SAISON, FIN_SAISON, GRENOBLE, VILLES, clotureInscriptions, dateDuTableau, distanceKm, enTreve, genererCalendrier, jourSemaine, libelleTournoi,
  memeTournoi, ouvertureInscriptions, plusJours, remplissage, samediDeLaSemaine, seriesDesNiveaux,
} from "./calendrier";
import { CALENDRIER_REGIONAL } from "./donnees";
import { creerHasard } from "./hasard";

const calendrier = genererCalendrier(creerHasard(3));

describe("lieux des tournois", () => {
  it("distances à vol d'oiseau crédibles depuis Grenoble", () => {
    const de = (nom: string) => Math.round(distanceKm(GRENOBLE, VILLES.find(v => v.nom === nom)!));
    expect(de("Voiron")).toBeGreaterThan(18);
    expect(de("Voiron")).toBeLessThan(28);
    expect(de("Lyon")).toBeGreaterThan(85);
    expect(de("Lyon")).toBeLessThan(100);
  });

  it("chaque tournoi a une ville, une distance et un libellé qui nomme la ville", () => {
    for (const t of calendrier) {
      // villes de la région, ou grandes villes des tournois nationaux (loin de Grenoble)
      expect(VILLES.some(v => v.nom === t.ville) || t.distance > 200).toBe(true);
      expect(libelleTournoi(t)).toContain(t.ville);
    }
    expect(calendrier.filter(t => t.distance < 40).length).toBeGreaterThan(calendrier.length / 3);
  });
});

describe("remplissage des tableaux", () => {
  it("vide avant l'ouverture, plein à sa date « complet » pour un gros tournoi", () => {
    const gros = calendrier.find(t => t.gros)!;
    const d = gros.disciplines[0];
    expect(remplissage(gros, d, plusJours(ouvertureInscriptions(gros), -1))).toBe(0);
    expect(remplissage(gros, d, gros.complet[d]!)).toBe(gros.capacite[d]);
  });

  it("un tournoi ordinaire garde de la place jusqu'à la clôture, et se remplit au fil du temps", () => {
    const t = calendrier.find(x => !x.gros)!;
    const d = t.disciplines[0];
    const milieu = plusJours(ouvertureInscriptions(t), 40);
    expect(remplissage(t, d, milieu)).toBeLessThan(remplissage(t, d, clotureInscriptions(t)));
    expect(remplissage(t, d, clotureInscriptions(t))).toBeLessThan(t.capacite[d]!);
  });
});

describe("calendrier réel de la région", () => {
  it("la semaine ISO donne le samedi de la saison ; les séries couvrent les niveaux qu'on y croise", () => {
    expect(samediDeLaSemaine(41, 0)).toBe("2026-10-10");
    expect(samediDeLaSemaine(2, 0)).toBe("2027-01-16");
    expect(jourSemaine(samediDeLaSemaine(20, 1))).toBe(6);
    expect(seriesDesNiveaux(["D9", "R5"])).toEqual(["D9", "D8", "D7", "R6", "R5", "R4"]);
    expect(seriesDesNiveaux(["P11", "D9"])).toEqual(["NC", "P12", "P11", "P10", "D9", "D8"]);
    expect(memeTournoi("26ème FZ FORZA INTERNATIONAL de MEYLAN", "FZ FORZA International de Meylan")).toBe(true);
    expect(memeTournoi("Tournoi de Voiron", "Tournoi de Vizille")).toBe(false);
  });

  it("les vrais tournois reviennent à leur semaine, dans leur ville ; une journée garde tous ses tableaux le même jour", () => {
    const cal = genererCalendrier(creerHasard(3), [], 0, [], CALENDRIER_REGIONAL);
    const reels = cal.filter(t => t.id.startsWith("reg-"));
    expect(reels.length).toBeGreaterThan(150);
    // aucun pendant la trêve, tous dans la saison
    expect(reels.every(t => !enTreve(t.date) && t.date >= DEBUT_SAISON && t.date <= FIN_SAISON)).toBe(true);
    // les tournois grenoblois connus sont là
    expect(reels.some(t => /Trophée des Alpes/.test(t.nom) && t.ville === "Grenoble")).toBe(true);
    const unJour = reels.find(t => t.unJour != null && t.disciplines.length > 1)!;
    expect(new Set(unJour.disciplines.map(d => dateDuTableau(unJour, d))).size).toBe(1);
    // les tournois par équipes réels, ouverts vers le bas
    const equipes = cal.filter(t => t.parEquipes);
    expect(equipes.length).toBeGreaterThan(5);
    expect(equipes.every(t => t.series[0] === "NC")).toBe(true);
  });
});
