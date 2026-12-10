import { describe, expect, it } from "vitest";
import {
  DEBUT_SAISON, FIN_SAISON, GRENOBLE, VILLES, clotureInscriptions, dateDuTableau, distanceKm, enTreve, genererCalendrier, jourSemaine, libelleTournoi,
  memeTournoi, ouvertureInscriptions, plusJours, remplissage, samediDeLaSemaine, seriesDesNiveaux, type Tournoi,
} from "./calendrier";
import { CALENDRIER_REGIONAL, CIRCUITS_JEUNES_ISERE } from "./donnees";
import { weekendsInterclubsRegionaux } from "./interclubs";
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
    const gros = calendrier.find(t => t.gros && t.complet[t.disciplines[0]])!;
    const d = gros.disciplines[0];
    expect(remplissage(gros, d, plusJours(ouvertureInscriptions(gros), -1))).toBe(0);
    expect(remplissage(gros, d, gros.complet[d]!)).toBe(gros.capacite[d]);
  });

  it("à la rentrée, on peut s'inscrire : aucun tableau n'affiche complet avant dix jours après le début de la saison", () => {
    for (const t of calendrier) for (const date of Object.values(t.complet)) expect(date! >= plusJours(DEBUT_SAISON, 10)).toBe(true);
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

describe("règles d'organisation du calendrier réel", () => {
  const ic = weekendsInterclubsRegionaux(0);
  const cal = genererCalendrier(creerHasard(5), [], 0, [], CALENDRIER_REGIONAL, ic).filter(t => t.id.startsWith("reg-"));
  const regional = (t: Tournoi) => CALENDRIER_REGIONAL.tournois.find(r => r.nom === t.nom && r.ville === t.ville)!;

  it("un week-end d'interclubs régionaux, seulement des tournois jusqu'à D7", () => {
    const pendantIC = cal.filter(t => ic.includes(t.date));
    expect(pendantIC.every(t => t.series.every(c => ["NC", "P12", "P11", "P10", "D9", "D8", "D7"].includes(c)))).toBe(true);
    // les autres ont glissé au week-end libre le plus proche, ils ne disparaissent pas
    expect(cal.length).toBeGreaterThan(200);
  });

  it("jamais deux tournois du même public à moins de 30 km le même week-end, hors métropole lyonnaise", () => {
    const lyon = { lat: 45.764, lon: 4.836 };
    for (const a of cal) for (const b of cal) {
      if (a === b || a.date !== b.date || distanceKm(a as { lat: number; lon: number }, b as { lat: number; lon: number }) >= 30) continue;
      if (distanceKm(lyon, a as { lat: number; lon: number }) < 25 && distanceKm(lyon, b as { lat: number; lon: number }) < 25) continue;
      const ra = regional(a), rb = regional(b);
      const communes = a.series.filter(c => b.series.includes(c)).length;
      const meme = ra.veterans === rb.veterans && ra.disciplines.some(d => rb.disciplines.includes(d)) && communes >= Math.min(a.series.length, b.series.length) / 2;
      expect(meme, `${a.nom} / ${b.nom} le ${a.date}`).toBe(false);
    }
  });
});

describe("circuits jeunes de l'Isère", () => {
  it("le vrai calendrier du comité : 18 TDJ38, 12 Promo 38, 2 journées de coupe, à leur date ; au même jour de la semaine l'année suivante", () => {
    const cal = genererCalendrier(creerHasard(1), [], 0, [{ nom: "Circuit Jeune Départemental 38 - TDJ38 Voiron", jourDeSaison: 60, saison: 2024, joueursClub: 3, disciplines: [] } as never], undefined, [], CIRCUITS_JEUNES_ISERE);
    const de = (j: string) => cal.filter(t => t.jeunes === j);
    expect(de("TDJ").length).toBe(18);
    expect(de("Promo").length).toBe(12);
    expect(de("CDJ").length).toBe(2);
    // l'ancien TDJ reconstitué d'après l'historique a disparu
    expect(cal.filter(t => /Circuit Jeune Départemental/.test(t.nom))).toHaveLength(0);
    const meylan = de("TDJ").find(t => t.ville === "Meylan")!;
    expect(meylan.date).toBe("2026-09-26");
    expect(meylan.unJour).toBe(0);
    const isle = de("TDJ").find(t => t.date === "2026-11-07" && t.ville === "L'Isle-d'Abeau")!;
    expect(isle.unJour).toBe(1);
    expect(isle.disciplines).toEqual(["simple", "double"]);
    expect(de("Promo").every(t => t.series.at(-1) === "D9")).toBe(true);
    expect(de("TDJ").find(t => t.ville === "Grenoble")?.gab).toBe(true);
    const suivante = genererCalendrier(creerHasard(1), [], 1, [], undefined, [], CIRCUITS_JEUNES_ISERE);
    expect(suivante.filter(t => t.jeunes === "TDJ").some(t => t.ville === "Meylan" && t.date === "2027-09-25")).toBe(true);
  });
});

describe("championnats", () => {
  it("départemental et régional vétérans, départemental adultes : à leur date, mixte du départemental le lundi de Pentecôte", async () => {
    const { CHAMPIONNATS } = await import("./donnees");
    const { dateDuTableau } = await import("./calendrier");
    const cal = genererCalendrier(creerHasard(2), [], 0, [], undefined, [], undefined, CHAMPIONNATS);
    const veterans = cal.find(t => /départemental vétérans/.test(t.nom))!;
    expect(veterans.date).toBe("2026-10-17");
    expect(veterans.veterans).toBe(true);
    expect(veterans.competition).toBe("championnat-departemental");
    expect(cal.find(t => /régional vétérans/.test(t.nom))!.competition).toBe("championnat-regional");
    const adultes = cal.find(t => /départemental adultes/.test(t.nom))!;
    expect(dateDuTableau(adultes, "simple")).toBe("2027-05-15");
    expect(dateDuTableau(adultes, "double")).toBe("2027-05-16");
    expect(dateDuTableau(adultes, "mixte")).toBe("2027-05-17");
    expect(adultes.series[0]).toBe("NC");
    const doubles = cal.find(t => /régional double et mixte/.test(t.nom))!;
    expect([doubles.date, doubles.ville, doubles.disciplines.join("/")]).toEqual(["2026-10-03", "Voiron", "double/mixte"]);
    const crj = cal.find(t => /régional jeunes/.test(t.nom))!;
    expect([crj.date, crj.ville, crj.jeunes]).toEqual(["2027-03-06", "Voiron", "autre"]);
  });

  it("ils remplacent les entrées sans lieu de l'historique du club", async () => {
    const { CHAMPIONNATS } = await import("./donnees");
    const recurrents = ["Championnat Régional AURA - CRJ AURA", "Championnat Régional AURA - Championnat régional AURA double et mixte", "Championnat Départemental 38 - Adulte"]
      .map(nom => ({ nom, jourDeSaison: 100, saison: 2024, joueursClub: 3, disciplines: [], ville: "Voiron", lat: 45.364, lon: 5.589 }) as never);
    const cal = genererCalendrier(creerHasard(2), [], 0, recurrents, undefined, [], undefined, CHAMPIONNATS);
    expect(cal.filter(t => /CRJ AURA|Championnat Départemental 38|AURA double et mixte/.test(t.nom))).toHaveLength(0);
  });
});
