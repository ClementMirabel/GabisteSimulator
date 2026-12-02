import { describe, expect, it } from "vitest";
import { samedisDeLaSaison } from "./calendrier";
import {
  avancerSemaine, definirProgramme, inscriptionConseillee, inscrire, lectureForme, nouvellePartie, tournoisDuWeekEnd, type Partie,
} from "./partie";
import { PROFIL_D7 } from "./scenarios";

const partie = (graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine);

const inscrireAuMieux = (p: Partie) => inscriptionConseillee(p);

describe("nouvelle partie", () => {
  it("le D7 générique arrive classé D7 partout, le 1er septembre, avec le seul mardi au programme", () => {
    const p = partie();
    expect(p.classements).toEqual({ simple: "D7", double: "D7", mixte: "D7" });
    expect(p.date).toBe("2026-09-01");
    expect(p.programme.creneaux).toEqual(["mardi"]);
    expect(p.calendrier.length).toBeGreaterThan(20);
  });

  it("même graine, même partie ; la partie se sauvegarde et se recharge en JSON", () => {
    expect(partie(5)).toEqual(partie(5));
    const p = avancerSemaine(partie(5));
    const recharge = JSON.parse(JSON.stringify(p)) as Partie;
    expect(avancerSemaine(recharge)).toEqual(avancerSemaine(p));
  });
});

describe("une semaine", () => {
  it("avance jusqu'au lundi suivant, l'entraînement du mardi fait progresser", () => {
    const p = avancerSemaine(partie());
    expect(p.date).toBe("2026-09-07");
    expect(p.etat.attributs.revers).toBeGreaterThan(PROFIL_D7.revers);
  });

  it("les créneaux non accessibles sont ignorés : le mercredi demande R5", () => {
    const sans = avancerSemaine(partie());
    const avec = avancerSemaine(definirProgramme(partie(), { creneaux: ["mardi", "mercredi-hommes"], perso: {} }));
    expect(avec.etat.attributs).toEqual(sans.etat.attributs);
  });

  it("les séances perso et le jeu du midi s'ajoutent au programme", () => {
    const p = definirProgramme(partie(), { creneaux: ["mardi", "midi-1", "midi-4"], perso: { 5: [{ id: "mv-revers" }] } });
    const apres = avancerSemaine(p);
    expect(apres.etat.attributs.revers).toBeGreaterThan(avancerSemaine(partie()).etat.attributs.revers);
  });
});

describe("tournois", () => {
  /** avance jusqu'à une semaine qui a au moins un tournoi */
  const semaineAvecTournoi = (p: Partie) => { while (tournoisDuWeekEnd(p).length === 0) p = avancerSemaine(p); return p; };

  it("inscription : 2 tableaux au plus, un par discipline, pas en dessous de son classement", () => {
    const p = semaineAvecTournoi(partie());
    const t = tournoisDuWeekEnd(p)[0];
    const trop = t.tableaux.map((_, i) => i);
    expect(() => inscrire(p, t.id, trop)).toThrow();
    const iBas = t.tableaux.findIndex(tab => tab.series.includes("P10"));
    if (iBas >= 0) expect(() => inscrire(p, t.id, [iBas])).toThrow();
    expect(() => inscrire(p, "inconnu", [0])).toThrow();
  });

  it("le tournoi se joue le week-end ; la cote ne bouge qu'à la mise à jour du mercredi soir", () => {
    let p = inscrireAuMieux(semaineAvecTournoi(partie()));
    expect(p.inscriptions).toHaveLength(1);
    const cotesAvant = p.cotes;
    p = avancerSemaine(p);
    expect(p.resultats.length).toBeGreaterThan(0);
    expect(p.cotes).toEqual(cotesAvant);  // lundi : pas encore de mise à jour
    const points = p.pointsEnAttente;
    p = avancerSemaine(p);  // passe le mercredi soir
    expect(p.cotes.simple).toBe(cotesAvant.simple + points.simple);
    expect(p.matchsSaison.simple + p.matchsSaison.double).toBeGreaterThan(0);
  });

  it("le week-end de tournoi pèse sur la forme", () => {
    const base = semaineAvecTournoi(partie());
    const sans = avancerSemaine(base);
    const avec = avancerSemaine(inscrireAuMieux(base));
    expect(lectureForme(avec).fatigue).toBeGreaterThan(lectureForme(sans).fatigue);
  });
});

describe("inscription conseillée", () => {
  it("vise le tableau accessible le plus proche de son niveau : un D7 joue en D7/R6", () => {
    let p = partie();
    while (tournoisDuWeekEnd(p).length === 0) p = avancerSemaine(p);
    // cherche une semaine dont un tournoi propose D7/R6
    while (!tournoisDuWeekEnd(p).some(t => t.tableaux.some(tab => tab.series.includes("D7")))) p = avancerSemaine(p);
    const q = inscriptionConseillee(p);
    const ins = q.inscriptions[0];
    const t = q.calendrier.find(x => x.id === ins.tournoiId)!;
    for (const i of ins.tableaux) expect(t.tableaux[i].series).toContain("D7");
  });
});

describe("une saison complète", () => {
  it("se joue jusqu'au 30 juin, avec un journal et un bilan", () => {
    let p = definirProgramme(partie(3), { creneaux: ["mardi", "midi-1", "midi-4"], perso: {} });
    let semaines = 0;
    while (!p.terminee && semaines < 60) { p = avancerSemaine(inscrireAuMieux(p)); semaines++; }
    expect(p.terminee).toBe(true);
    expect(semaines).toBeLessThanOrEqual(44);
    expect(p.resultats.length).toBeGreaterThan(10);
    expect(p.journal.at(-1)!.texte).toMatch(/Fin de saison/);
  });

  it("la saison compte 40 week-ends de tournois possibles environ (hors trêve)", () => {
    expect(samedisDeLaSaison().length).toBeGreaterThan(38);
  });
});
