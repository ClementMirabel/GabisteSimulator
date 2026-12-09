import { MINIMUM_PAR_GENRE } from "./selection";
import { describe, expect, it } from "vitest";
import { TYPES_BLESSURE, risqueDuJour, tirerBlessure } from "./blessures";
import { plusJours } from "./calendrier";
import {
  avancerJourAuto, blessureDuMembre, nouvellePartie, partenairesPossibles, repondre, seancesDuJour, terminerJourneeIC, tournoisAVenir, type Partie,
} from "./partie";
import { PROFIL_D7 } from "./scenarios";

const partie = (graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine);
const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJourAuto(p); return p; };
const lecture = (fatigue: number, condition: number) => ({ forme: 60, fatigue, condition, ratioCharge: 1 });

describe("blessures", () => {
  it("pas de risque sans jeu ; un risque faible en temps normal, bien plus fort en surcharge", () => {
    expect(risqueDuJour(0, lecture(10, 40))).toBe(0);
    const normal = risqueDuJour(500, lecture(20, 40)), surcharge = risqueDuJour(500, lecture(70, 30));
    expect(normal).toBeLessThan(0.01);
    expect(surcharge).toBeGreaterThan(normal * 3);
  });

  it("une blessure a une durée dans sa fourchette, et une fourchette de retour annoncée", () => {
    for (const [i, t] of TYPES_BLESSURE.entries()) {
      const b = tirerBlessure((i + 0.5) / TYPES_BLESSURE.length, 0.5, "2026-10-01");
      expect(b.fin >= b.estimation[0] && b.fin <= b.estimation[1]).toBe(true);
      expect(TYPES_BLESSURE.map(x => x.id)).toContain(b.type);
      expect(t.duree[0]).toBeLessThanOrEqual(t.duree[1]);
    }
  });

  it("blessé : ni entraînement, ni tournoi (forfait) ; retour annoncé à la date de fin", () => {
    let p = partie();
    const t = tournoisAVenir(p).find(x => x.date > "2026-09-20" && x.disciplines.includes("simple") && x.series.includes("D7"))!;
    p = { ...p, inscriptions: [{ tournoiId: t.id, disciplines: ["simple"], statuts: { simple: "validee" } }] } as Partie;
    const b = tirerBlessure(0.5, 0.5, plusJours(t.date, -3));
    p = { ...p, blessure: { ...b, fin: plusJours(t.date, 2) } };
    expect(seancesDuJour(p, plusJours(t.date, -1))).toHaveLength(0);
    p = jusquA(p, plusJours(t.date, 4));
    expect(p.journal.some(e => /forfait/.test(e.texte))).toBe(true);
    expect(p.resultats).toHaveLength(0);
    expect(p.blessure).toBeNull();
    expect(p.journal.some(e => e.type === "blessure" && /Retour de blessure/.test(e.texte))).toBe(true);
  });

  it("un membre blessé n'est pas proposé comme partenaire", () => {
    const p = partie();
    const t = tournoisAVenir(p).find(x => x.date > "2026-09-25" && x.disciplines.includes("double") && x.series.includes("D7"))!;
    const ami = partenairesPossibles(p, t, "double")[0];
    if (!ami) return;
    const blesse = { ...p, blessuresMembres: [{ id: ami.id, ...tirerBlessure(0.9, 0.9, plusJours(t.date, -5)) }] };
    expect(blessureDuMembre(blesse, ami.id, t.date)).toBeTruthy();
    expect(partenairesPossibles(blesse, t, "double").map(m => m.id)).not.toContain(ami.id);
  });

  it("il manque du monde dans l'équipe du dessus : le capitaine demande un dépannage ; accepté, le joueur y joue la rencontre", () => {
    let p = jusquA(partie(), "2026-09-03");
    expect(p.equipe).toBe(6);
    // une rencontre de l'équipe 5 un jour où l'équipe 6 ne joue pas
    // l'équipe 6 joue le même dimanche : le règlement autorise le dépannage (dans la limite du brûlage), le capitaine prévient
    const dates6 = new Set(p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres.map(r => r.date));
    const jour = p.interclubs.poules.find(x => x.equipeGab === 5)!.rencontres.map(r => r.date).find(d => dates6.has(d) && d > "2026-09-10")!;
    // un seul blessé ne suffit pas : il reste assez d'hommes pour couvrir les matchs
    const hommes5 = p.effectif.filter(m => m.equipe === 5 && m.genre === "homme");
    const blesser = (n: number) => hommes5.slice(0, n).map(m => ({ id: m.id, ...tirerBlessure(0.95, 0.9, plusJours(jour, -10)) }));
    expect(jusquA({ ...p, blessuresMembres: blesser(1) }, plusJours(jour, -1)).messages!.some(m => m.action?.type === "depannage" && (m.action as { date: string }).date === jour)).toBe(false);
    p = { ...p, blessuresMembres: blesser(hommes5.length - MINIMUM_PAR_GENRE + 1) };
    p = jusquA(p, plusJours(jour, -1));
    const demande = p.messages!.find(m => m.action?.type === "depannage")!;
    expect(demande).toBeDefined();
    expect(demande.texte).toMatch(/équipe 6 joue aussi ce jour-là/);
    p = repondre(p, demande.id, "oui");
    expect(p.depannage).toEqual({ date: jour, equipe: 5 });
    p = jusquA(p, jour);
    p = avancerJourAuto(p);
    if (p.journeeIC) { expect(p.journeeIC.equipe).toBe(5); p = terminerJourneeIC(p); }
    expect(p.depannage).toBeNull();
    expect(p.journal.some(e => /Dépannage en équipe 5/.test(e.texte))).toBe(true);
  });
});
