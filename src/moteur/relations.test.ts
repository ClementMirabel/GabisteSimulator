import { describe, expect, it } from "vitest";
import { plusJours, clotureInscriptions, dateDuTableau } from "./calendrier";
import { classementsMembre } from "./effectif";
import { DISCIPLINES } from "./niveau";
import { complementariteAvec, refusDuMembre,
  AU_CHOIX, avancerJusquAuTournoi, avancerSemaine, inscriptionA, inscrire, nouvellePartie, partenairesPossibles, tournoisAVenir, type Partie,
} from "./partie";
import { SEUIL_PARTENAIRE, SYNERGIE_AU_CHOIX, estomper, freinAffinite, journeeEnPaire, renforcer, seuilPartenaireAvec, synergie, type Relations } from "./relations";
import { PROFIL_D7 } from "./scenarios";
import { rangClassement } from "./classements";

const partie = (graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine);
const meilleur = (m: Partie["effectif"][number]) => Math.max(...DISCIPLINES.map(d => rangClassement(classementsMembre(m)[d])));
/** un tournoi à venir ouvert aux D7 avec du double */
const tournoiDouble = (p: Partie) => tournoisAVenir(p).find(t => t.date > "2026-09-25" && !t.gros && t.series.includes("D7") && t.disciplines.includes("double"))!;
/** rend un membre partant pour jouer avec le joueur */
const lier = (p: Partie, id: string, affinite = 80): Partie => ({ ...p, relations: { ...p.relations, [id]: { affinite, seances: 10, matchs: 0 } } });

describe("créneaux des membres", () => {
  const p = partie();
  it("le mardi D7 à N3, le mercredi R5, le jeudi N3, le lundi les équipes 1 et 2 ; les jeunes ne viennent pas le midi", () => {
    for (const m of p.effectif) {
      const c = m.creneaux ?? [];
      if (c.some(x => x.startsWith("mercredi"))) expect(meilleur(m)).toBeGreaterThanOrEqual(rangClassement("R5"));
      if (c.includes("mercredi-hommes")) expect(m.genre).toBe("homme");
      if (c.includes("mardi")) expect(meilleur(m)).toBeGreaterThanOrEqual(rangClassement("D7"));
      if (c.includes("mardi")) expect(meilleur(m)).toBeLessThanOrEqual(rangClassement("N3"));
      if (c.includes("jeudi")) expect(meilleur(m)).toBeGreaterThanOrEqual(rangClassement("N3"));
      if (c.includes("lundi")) expect([1, 2]).toContain(m.equipe);
      if (m.jeune) expect(c.some(x => x.startsWith("midi"))).toBe(false);
    }
    expect(p.effectif.filter(m => m.creneaux?.includes("mardi")).length).toBeGreaterThan(40);
  });
});

describe("affinité", () => {
  it("les séances du club créent de l'affinité avec les membres présents au même créneau", () => {
    const p = avancerSemaine(avancerSemaine(partie()));
    const connus = Object.keys(p.relations);
    expect(connus.length).toBeGreaterThan(2);
    for (const id of connus) expect(p.effectif.find(m => m.id === id)!.creneaux).toContain("mardi");
  });

  it("en paire : les victoires rapprochent, un titre beaucoup, une série de défaites éloigne de plus en plus", () => {
    expect(journeeEnPaire(undefined, [true, true], "demi-finale").gain).toBe(5);
    expect(journeeEnPaire(undefined, [true, true, true, true], "vainqueur").gain).toBeGreaterThan(15);
    const une = journeeEnPaire(undefined, [false], "poule");
    const serie = journeeEnPaire({ affinite: 50, seances: 0, matchs: 0, serieDefaites: 3 }, [false, false], "poule");
    expect(une.gain).toBe(0);
    expect(serie.gain).toBeLessThan(-7);
    expect(serie.serieDefaites).toBe(5);
    expect(journeeEnPaire({ affinite: 50, seances: 0, matchs: 0, serieDefaites: 3 }, [true], "poule").serieDefaites).toBe(0);
  });

  it("une relation se construit de plus en plus lentement : un gain est freiné par l'affinité acquise, une perte reste entière", () => {
    expect(freinAffinite(0)).toBe(1);
    expect(freinAffinite(50)).toBeCloseTo(0.25);
    expect(renforcer({ a: { affinite: 50, seances: 0, matchs: 0 } }, [{ id: "a", gain: 4 }], "2026-10-01").relations.a.affinite).toBe(51);
    expect(renforcer({ a: { affinite: 50, seances: 0, matchs: 0 } }, [{ id: "a", gain: -4 }], "2026-10-01").relations.a.affinite).toBe(46);
    // à séances régulières seules (3 par semaine, un gain moyen de 2 une fois sur deux), on plafonne bien avant 90
    let r: Relations = {};
    for (let s = 0; s < 80; s++) { for (let k = 0; k < 3; k++) r = renforcer(r, [{ id: "a", gain: k === 1 ? 0 : 2 }], "2026-10-01").relations; r = estomper(r); }
    expect(r.a.affinite).toBeGreaterThan(SEUIL_PARTENAIRE);
    expect(r.a.affinite).toBeLessThan(75);
  });

  it("un membre plus fort exige plus d'affinité ; bien plus fort, il préfère un partenaire de son niveau", () => {
    expect(seuilPartenaireAvec(1000, 1200)).toBe(SEUIL_PARTENAIRE);
    expect(seuilPartenaireAvec(1200, 1000)).toBe(SEUIL_PARTENAIRE + 25);
    expect(seuilPartenaireAvec(1600, 1000)).toBeGreaterThan(100);
  });

  it("synergie : neutre au seuil, bonus avec une forte affinité, malus au choix", () => {
    expect(synergie(SEUIL_PARTENAIRE)).toBe(0);
    expect(synergie(100)).toBe(60);
    expect(SYNERGIE_AU_CHOIX).toBeLessThan(synergie(0));
  });
});

describe("partenaires en tournoi", () => {
  it("au début, seule la connaissance de départ est partante ; un autre membre devient proposable dès le seuil d'affinité", () => {
    const p = partie();
    const t = tournoiDouble(p);
    const connus = Object.keys(p.relations);
    expect(partenairesPossibles(p, t, "double").every(m => connus.includes(m.id))).toBe(true);
    expect(partenairesPossibles(p, t, "double").length).toBeLessThanOrEqual(1);
    const ami = p.effectif.find(m => m.genre === "homme" && classementsMembre(m).double === "D7" && !connus.includes(m.id))!;
    expect(partenairesPossibles(lier(p, ami.id), t, "double").map(m => m.id)).toContain(ami.id);
    expect(() => inscrire(p, t.id, ["double"], { double: ami.id })).toThrow(/partenaire/);
  });

  it("avec un partenaire du club : son vrai niveau et la synergie de la paire jouent au tirage", () => {
    let p = partie();
    const t = tournoiDouble(p);
    // un ami de son niveau qui accepte ce tableau (le double est bien sa discipline, il est libre)
    const ami = p.effectif.find(m => m.genre === "homme" && classementsMembre(m).double === "D7" && !refusDuMembre(lier(p, m.id, 90), t, "double", m))!;
    p = inscrire(lier(p, ami.id, 90), t.id, ["double"], { double: ami.id });
    expect(inscriptionA(p, t.id)!.statuts.double).toBe("envoyee");
    p = avancerJusquAuTournoi(p);
    expect(p.date).toBe(dateDuTableau(t, "double"));
    const partenaire = p.journee!.tirage.partenaire!;
    expect(partenaire.id).toBe(ami.id);
    expect(partenaire.synergie).toBeGreaterThan(30);
  });

  it("au choix : recherche de partenaire tranchée à la clôture, malus si un partenaire est trouvé", () => {
    let p = partie(3);
    const t = tournoiDouble(p);
    p = inscrire(p, t.id, ["double"]);
    expect(inscriptionA(p, t.id)).toMatchObject({ statuts: { double: "recherche" }, partenaires: { double: AU_CHOIX } });
    while (p.date <= plusJours(clotureInscriptions(t), 1)) p = avancerSemaine(p);
    const st = inscriptionA(p, t.id)!.statuts.double;
    expect(["validee", "refusee"]).toContain(st);
    if (st === "validee") {
      p = avancerJusquAuTournoi(p);
      // le malus d'un inconnu, plus la complémentarité des styles
      if (p.journee) expect(p.journee.tirage.partenaire!.synergie).toBe(SYNERGIE_AU_CHOIX + complementariteAvec(p, p.journee.tirage.partenaire!.nom));
    }
  });
});

describe("affinité selon la génération", () => {
  it("entre jeunes ou entre adultes elle monte plus vite, entre un jeune et un adulte plus lentement ; une perte reste entière", async () => {
    const { gainSelonGeneration } = await import("./relations");
    expect(gainSelonGeneration(4, true, true)).toBe(5);
    expect(gainSelonGeneration(4, false, false)).toBe(5);
    expect(gainSelonGeneration(4, true, false)).toBe(2);
    expect(gainSelonGeneration(4, false, true)).toBe(2);
    expect(gainSelonGeneration(1, true, false)).toBe(1);
    expect(gainSelonGeneration(-3, true, false)).toBe(-3);
  });
});
