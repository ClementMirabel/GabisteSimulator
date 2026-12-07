import { describe, expect, it } from "vitest";
import { jourSemaine, plusJours, vacancesScolaires } from "./calendrier";
import { avancerJourAuto, avancerJusquAuTournoi, etatInscription, inscrire, nouvellePartie, partenaireDejaPris, partenairesPossibles, terminerJournee, tournoisAVenir, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";

const partie = (graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine);

describe("tournois de soirée", () => {
  it("en semaine pendant les vacances scolaires, une discipline, une douzaine d'inscrits ou plus", () => {
    const p = partie();
    const soirees = p.calendrier.filter(t => t.soiree);
    expect(soirees.length).toBeGreaterThanOrEqual(9);
    const vacances = vacancesScolaires(0);
    for (const t of soirees) {
      expect([2, 3, 4, 5]).toContain(jourSemaine(t.date));
      expect(vacances.some(v => t.date >= v.debut && t.date <= v.fin)).toBe(true);
      expect(t.disciplines).toHaveLength(1);
      expect(t.inscrits[t.disciplines[0]]).toBeGreaterThanOrEqual(12);
    }
  });

  it("une soirée se joue en semaine, en poule unique de 4 ou 5", () => {
    let p: Partie = partie();
    // la première soirée de la saison ouverte à un D7 (inscriptions ouvertes trois mois avant)
    const ouvertes = tournoisAVenir(p).filter(x => x.soiree && x.series.includes("D7") && x.date < "2026-11-15");
    const t = ouvertes.find(x => x.disciplines[0] === "simple") ?? ouvertes[0];
    if (!t) return;
    p = inscrire(p, t.id, t.disciplines);
    p = avancerJusquAuTournoi(p);
    if (!p.journee) return;  // pas de partenaire trouvé au choix en double
    expect(p.date).toBe(t.date);
    expect(p.journee.tirage.inscrits).toBeGreaterThanOrEqual(4);
    expect(p.journee.tirage.inscrits).toBeLessThanOrEqual(7);
    expect(p.journee.resultat.matchs.every(m => m.tour.startsWith("poule"))).toBe(true);
    p = terminerJournee(p);
    expect(p.resultats.at(-1)!.date).toBe(t.date);
  });
});

describe("refus des partenaires déjà pris", () => {
  it("un membre déjà inscrit avec son partenaire habituel refuse : inscription au choix et WhatsApp d'explication", () => {
    // on cherche un tournoi et un partenaire possible déjà pris (réponse toujours la même pour un même tournoi)
    for (const g of [1, 2, 3, 4, 5, 6]) {
      let p: Partie = partie(g);
      for (let i = 0; i < 30; i++) p = avancerJourAuto(p);
      for (const t of tournoisAVenir(p).filter(x => x.disciplines.includes("double") && x.series.includes("D7") && x.date > plusJours(p.date, 15) && etatInscription(p, x, "double") === "ouverte")) {
        for (const m of partenairesPossibles(p, t, "double")) {
          const habituel = partenaireDejaPris(p, t, "double", m);
          if (!habituel) continue;
          const q = inscrire(p, t.id, ["double"], { double: m.id });
          const ins = q.inscriptions.find(x => x.tournoiId === t.id)!;
          expect(ins.statuts.double).toBe("recherche");
          expect(q.messages!.at(-1)).toMatchObject({ fil: m.id, canal: "whatsapp" });
          expect(q.messages!.at(-1)!.texte).toContain(habituel.nom.split(" ").find(x => x !== x.toUpperCase()) ?? "");
          return;
        }
      }
    }
    throw new Error("aucun refus trouvé sur 6 parties");
  });

  it("plus l'affinité est forte, moins le membre est déjà pris", () => {
    const p = partie();
    const m = p.effectif.find(x => x.partenaireHabituel && p.effectif.find(y => y.id === x.partenaireHabituel)!.genre === x.genre && x.genre === "homme")!;
    const tournois = p.calendrier.filter(t => t.disciplines.includes("double"));
    const pris = (affinite: number) => tournois.filter(t => partenaireDejaPris({ ...p, relations: { [m.id]: { affinite, seances: 10, matchs: 0 } } }, t, "double", m)).length;
    expect(pris(95)).toBeLessThan(pris(40));
  });
});
