import { describe, expect, it } from "vitest";
import {
  GRENOBLE, VILLES, clotureInscriptions, distanceKm, genererCalendrier, libelleTournoi, ouvertureInscriptions, plusJours, remplissage,
} from "./calendrier";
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
