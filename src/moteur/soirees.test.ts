import { describe, expect, it } from "vitest";
import { jourSemaine, plusJours, vacancesScolaires } from "./calendrier";
import { dateDuTableau } from "./calendrier";
import { activiteTournois, avancerJourAuto, avancerJusquAuTournoi, etatInscription, gout, inscrire, nouvellePartie, partenaireDejaPris, partenairesPossibles, refusDuMembre, repondre, tableauFort, terminerJournee, tournoisAVenir, type Partie } from "./partie";
import { profilRegional } from "./regional";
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
          const non = refusDuMembre(p, t, "double", m);
          if (non?.motif !== "pris") continue;
          const habituel = { nom: non.avec };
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

describe("ce qu'un membre accepte vraiment de jouer", () => {
  const p = partie();
  const tournois = p.calendrier.filter(t => !t.jeunes && !t.parEquipes);
  const avec = (q: Partie, id: string, affinite: number, matchs = 0): Partie => ({ ...q, relations: { ...q.relations, [id]: { affinite, seances: 10, matchs } } });
  const taux = (q: Partie, m: Partie["effectif"][number], d: "double" | "mixte", motif: string, ts = tournois.filter(t => t.disciplines.includes(d))) =>
    ts.filter(t => refusDuMembre(q, t, d, m)?.motif === motif).length / Math.max(1, ts.length);

  it("un pur joueur de simple refuse le plus souvent le double, même s'il t'apprécie ; les matchs ensemble l'adoucissent", () => {
    const m = p.effectif.find(x => profilRegional(x.nom)?.etiquettes.includes("Simpleur pur") && activiteTournois(x) >= 5);
    if (!m) return;
    expect(gout(m, "double")).toBeLessThan(0.2);
    const d = m.genre === p.joueur.genre ? "double" : "mixte";
    expect(taux(avec(p, m.id, 50), m, d, "discipline")).toBeGreaterThan(0.5);
    expect(taux(avec(p, m.id, 100, 20), m, d, "discipline")).toBeLessThan(taux(avec(p, m.id, 50), m, d, "discipline"));
  });

  it("quand le mixte tombe le même jour que son tableau fort, un membre joue son tableau", () => {
    const m = p.effectif.find(x => x.genre === "femme" && tableauFort(x) === "simple" && activiteTournois(x) >= 5);
    if (!m) return;
    const memeJour = tournois.filter(t => t.disciplines.includes("simple") && t.disciplines.includes("mixte") && dateDuTableau(t, "simple") === dateDuTableau(t, "mixte"));
    if (!memeJour.length) return;
    expect(taux(avec(p, m.id, 50), m, "mixte", "tableau-fort", memeJour)).toBeGreaterThan(0.5);
  });

  it("un membre qui ne fait presque que les interclubs refuse la plupart des tournois", () => {
    const m = p.effectif.find(x => !x.jeune && activiteTournois(x) < 1);
    if (!m) return;
    const d = m.genre === p.joueur.genre ? "double" : "mixte";
    expect(taux(avec(p, m.id, 50), m, d, "pas-tournoi")).toBeGreaterThan(0.6);
  });
});

describe("sorties de groupe et interclubs", () => {
  it("un dimanche d'interclubs de son équipe, le joueur décline d'office la sortie running", () => {
    let verifiees = 0;
    for (const g of [1, 2, 3, 4, 5, 6]) {
      let p: Partie = partie(g);
      p = { ...p, social: { groupes: ["groupe-running"], sorties: [] } };
      while (p.date < "2026-12-21") p = avancerJourAuto(p);
      const dimanchesIC = new Set(p.interclubs.poules.filter(po => po.equipeGab === p.equipe).flatMap(po => po.rencontres.filter(r => [r.domicile, r.exterieur].includes(`gab-${p.equipe}`)).map(r => r.date)));
      for (const m of (p.messages ?? []).filter(x => x.action?.type === "sortie" && dimanchesIC.has((x.action as { date: string }).date))) {
        expect(m.reponse).toBe("non");
        verifiees++;
      }
      if (verifiees >= 2) break;
    }
    expect(verifiees).toBeGreaterThan(0);
  }, 600000);

  it("une sortie proposée avant de s'inscrire à un tournoi par équipes le même jour ne peut plus être acceptée", () => {
    let p: Partie = partie();
    const t = p.calendrier.find(x => x.parEquipes && x.date > "2026-10-01")!;
    p = { ...p, equipesTournoi: [{ tournoiId: t.id, capitaine: "joueur", coequipiers: [], envoyee: p.date }] };
    const m = { id: "test-sortie", date: p.date, canal: "whatsapp" as const, fil: "groupe-running", titreFil: "Running", de: "Quelqu'un", texte: "Sortie ?", heure: "18:00",
      choix: [{ id: "oui", libelle: "Oui" }, { id: "non", libelle: "Non" }], action: { type: "sortie" as const, groupe: "groupe-running", date: t.date } };
    p = { ...p, messages: [...(p.messages ?? []), m] };
    expect(() => repondre(p, "test-sortie", "oui")).toThrow(/par équipes/);
  });
});
