import { describe, expect, it } from "vitest";
import { jourSemaine, plusJours } from "./calendrier";
import { SEUIL_PLAN, SUIVI_INITIAL, effetConfiance, eroder, gainRetour, noterSeance, proposerPlan, tauxPresence } from "./entraineur";
import { ATTRIBUTS, attributsUniformes } from "./attributs";
import {
  avancerJourAuto, avancerSemaine, definirJour, demanderPlan, nouvellePartie, peutProposerVerre, proposerVerre, repondre, reponseExpiree, type Partie,
} from "./partie";
import { GROUPES, venusAuVerre } from "./social";
import { PROFIL_D7 } from "./scenarios";

const partie = (graine = 1) => nouvellePartie({ nom: "Camille Roux", genre: "femme", attributs: PROFIL_D7 }, graine);
const jusquA = (p: Partie, date: string) => { while (p.date < date) p = avancerJourAuto(p); return p; };
const nomsAttributs = Object.fromEntries(ATTRIBUTS.map(a => [a, a])) as Record<(typeof ATTRIBUTS)[number], string>;

describe("entraîneur", () => {
  it("la présence fait monter la confiance, une séance de la semaine type manquée la fait baisser", () => {
    expect(noterSeance(SUIVI_INITIAL, true).confiance).toBeGreaterThan(SUIVI_INITIAL.confiance);
    expect(noterSeance(SUIVI_INITIAL, false).confiance).toBeLessThan(SUIVI_INITIAL.confiance);
    expect(tauxPresence(noterSeance(noterSeance(SUIVI_INITIAL, true), false))).toBe(0.5);
    expect(effetConfiance(0)).toBeCloseTo(0.9);
    expect(effetConfiance(100)).toBeCloseTo(1.1);
  });

  it("un mois de mardis : la présence est notée ; sauter deux mardis inquiète l'entraîneur", () => {
    let p = avancerSemaine(avancerSemaine(avancerSemaine(avancerSemaine(partie()))));
    expect(p.entraineur!.presences).toBeGreaterThanOrEqual(4);
    expect(p.entraineur!.confiance).toBeGreaterThan(SUIVI_INITIAL.confiance);
    // deux mardis sans y aller
    const mardis = [0, 1, 2, 3, 4, 5, 6].map(i => plusJours(p.date, i)).filter(d => jourSemaine(d) === 2);
    const mardi = mardis[0];
    p = definirJour(definirJour(p, mardi, { creneaux: [], perso: [] }), plusJours(mardi, 7), { creneaux: [], perso: [] });
    p = jusquA(p, plusJours(mardi, 8));
    expect(p.entraineur!.absences).toBe(2);
    expect(p.messages!.some(m => m.fil === "coach-elwenn" && /deux/.test(m.texte))).toBe(true);
  });

  it("retour sur une séance : la confiance monte, un thème demandé revient plus souvent", () => {
    let p = partie(5);
    for (let i = 0; i < 70 && !p.messages!.some(m => m.action?.type === "retour-seance"); i++) p = avancerJourAuto(p);
    const demande = p.messages!.find(m => m.action?.type === "retour-seance")!;
    expect(demande).toBeDefined();
    const avant = p.entraineur!.confiance;
    const choix = demande.choix!.some(c => c.id === "theme") ? "theme" : "top";
    p = repondre(p, demande.id, choix);
    expect(p.entraineur!.confiance).toBeGreaterThan(avant);
    expect(p.messages!.some(m => m.moi && m.fil === demande.fil)).toBe(true);
    if (choix === "theme") expect(p.entraineur!.souhait?.theme).toBe((demande.action as { themeSouhaite: string }).themeSouhaite);
    expect(() => repondre(p, demande.id, "top")).toThrow();
  });

  it("le plan : refusé tant que la confiance est basse, puis proposé et appliqué au programme", () => {
    let p = partie();
    expect(() => demanderPlan(p)).toThrow();
    p = { ...p, entraineur: { ...SUIVI_INITIAL, confiance: SEUIL_PLAN + 5 } };
    p = demanderPlan(p);
    const plan = p.messages!.find(m => m.action?.type === "plan")!;
    expect(plan.choix!.map(c => c.id)).toContain("appliquer");
    p = repondre(p, plan.id, "appliquer");
    expect(p.programme.creneaux).toContain("mardi");
    expect(p.programme.creneaux.filter(c => c.startsWith("midi-")).length).toBeGreaterThanOrEqual(2);
    expect(p.programme.perso[4]?.length).toBe(1);
    expect(() => demanderPlan(p)).toThrow(/récemment/);
  });

  it("un plan aménage la semaine d'un tournoi : repos la veille, récupération après", () => {
    const plan = proposerPlan({
      date: "2026-10-01", attributs: attributsUniformes(50), creneauxEncadres: ["mardi"], creneauxActuels: ["mardi"],
      tournois: [{ date: "2026-10-17", nom: "Tournoi test" }, { date: "2026-10-18", nom: "Tournoi test" }], nomsAttributs,
    });
    expect(plan.exceptions["2026-10-16"]).toEqual({ creneaux: [], perso: [] });
    expect(plan.exceptions["2026-10-19"].perso[0].id).toBe("recup-active");
    expect(plan.lignes.some(l => l.includes("Tournoi test"))).toBe(true);
  });
});

describe("entraîneur moins mécanique", () => {
  it("la confiance s'érode chaque semaine et chaque gain rapporte moins quand elle est haute", () => {
    expect(eroder({ ...SUIVI_INITIAL, confiance: 50 }).confiance).toBeLessThan(50);
    const gainBas = noterSeance({ ...SUIVI_INITIAL, confiance: 20 }, true).confiance - 20;
    const gainHaut = noterSeance({ ...SUIVI_INITIAL, confiance: 80 }, true).confiance - 80;
    expect(gainHaut).toBeLessThan(gainBas);
  });

  it("un retour sincère compte plus que la flatterie après une séance ratée", () => {
    expect(gainRetour("top", 1.2)).toBeGreaterThan(gainRetour("facile", 1.2));
    expect(gainRetour("dur", 0.8)).toBeGreaterThan(gainRetour("top", 0.8));
    expect(gainRetour("theme", 0.8)).toBe(gainRetour("theme", 1.2));
  });

  it("présent à chaque mardi sans jamais répondre, on plafonne sous la recommandation", () => {
    let p = partie();
    while (!p.terminee) p = avancerSemaine(p);
    expect(p.entraineur!.confiance).toBeGreaterThan(SEUIL_PLAN);
    expect(p.entraineur!.confiance).toBeLessThan(65);
  });
});

describe("partenaires dès le départ", () => {
  it("deux connaissances du mardi, une pour le double et une pour le mixte, écrivent à l'arrivée", () => {
    const p = partie();
    const connus = Object.keys(p.relations).map(id => p.effectif.find(m => m.id === id)!);
    expect(connus).toHaveLength(2);
    expect(connus.map(m => m.genre).sort()).toEqual(["femme", "homme"]);
    for (const m of connus) {
      expect(m.creneaux).toContain("mardi");
      expect(p.relations[m.id].affinite).toBeGreaterThanOrEqual(40);
      expect(p.messages!.some(x => x.fil === m.id && x.canal === "whatsapp")).toBe(true);
    }
  });
});

describe("vie du club", () => {
  it("un verre proposé au début : peu de monde ; avec de l'affinité, les amis viennent", () => {
    const p = partie();
    const presents = p.effectif.filter(m => !m.jeune).slice(0, 20);
    // des inconnus ne viennent pas ; des connaissances récentes rarement ; des amis souvent
    expect(venusAuVerre(presents, {}, "test")).toHaveLength(0);
    const connus = (affinite: number) => Object.fromEntries(presents.map(m => [m.id, { affinite, seances: 2, matchs: 0 }]));
    expect(venusAuVerre(presents, connus(5), "test").length).toBeLessThan(venusAuVerre(presents, connus(80), "test").length);
  });

  it("proposer un verre un soir de séance, la réponse arrive le soir même", () => {
    let p = jusquA(partie(), "2026-09-08");  // un mardi
    expect(peutProposerVerre(p)).toBe(true);
    p = proposerVerre(p);
    expect(peutProposerVerre(p)).toBe(false);
    p = avancerJourAuto(p);
    expect(p.journal.some(e => e.type === "relation" && /verre/i.test(e.texte))).toBe(true);
    expect(p.messages!.filter(m => m.fil === "groupe-club" && m.date === "2026-09-08").length).toBeGreaterThanOrEqual(2);
  });

  it("le running se lance ; le rejoindre amène des sorties le dimanche, qui rapprochent", () => {
    const running = GROUPES[0];
    let p = jusquA(partie(), plusJours(running.lancement, 1));
    const annonce = p.messages!.find(m => m.action?.type === "rejoindre")!;
    p = repondre(p, annonce.id, "oui");
    expect(p.social!.groupes).toContain(running.fil);
    for (let i = 0; i < 42 && !p.messages!.some(m => m.action?.type === "sortie"); i++) p = avancerJourAuto(p);
    const sortie = p.messages!.find(m => m.action?.type === "sortie")!;
    expect(sortie).toBeDefined();
    const date = (sortie.action as { date: string }).date;
    p = repondre(p, sortie.id, "oui");
    expect(p.programme.exceptions[date].perso.some(s => s.id === "footing")).toBe(true);
    p = jusquA(p, plusJours(date, 1));
    expect(p.journal.some(e => e.texte.includes(running.titre))).toBe(true);
    expect(reponseExpiree(sortie, p.date)).toBe(true);
  });
});

describe("vie sociale et compétition", () => {
  it("un verre la veille d'un tournoi pèse sur le niveau du lendemain", async () => {
    const { MALUS_VERRE_VEILLE, verreLaVeille } = await import("./partie");
    const base = partie();
    const p = { ...base, social: { groupes: [], sorties: [{ date: "2026-10-02", type: "verre" as const, fil: "groupe-club", participants: ["m1"] }] } };
    expect(verreLaVeille(p, "2026-10-03")).toBe(true);
    expect(verreLaVeille(p, "2026-10-04")).toBe(false);
    expect(MALUS_VERRE_VEILLE).toBeLessThan(0);
    // un verre où personne n'est venu ne compte pas
    expect(verreLaVeille({ ...p, social: { groupes: [], sorties: [{ ...p.social.sorties[0], participants: [] }] } }, "2026-10-03")).toBe(false);
  });
});

describe("les membres proposent des tournois", () => {
  it("un partenaire possible propose un tournoi proche en double ou en mixte ; accepter inscrit le joueur avec lui", async () => {
    const { avancerJourAuto, repondre, AU_CHOIX } = await import("./partie");
    let p = partie(2);
    // quelques membres qui l'apprécient déjà
    const amis = p.effectif.filter(m => !m.jeune && m.equipe == null).slice(0, 12);
    p = { ...p, relations: Object.fromEntries(amis.map(m => [m.id, { affinite: 70, seances: 10, matchs: 0 }])) };
    let proposition;
    for (let i = 0; i < 150 && !proposition; i++) {
      p = avancerJourAuto(p);
      proposition = p.messages!.find(m => m.action?.type === "voyage" && !m.reponse && /ensemble|quelqu'un/.test(m.texte));
    }
    expect(proposition).toBeDefined();
    const action = proposition!.action as { tournoiId: string; discipline: "double" | "mixte" };
    p = repondre(p, proposition!.id, "oui");
    const ins = p.inscriptions.find(x => x.tournoiId === action.tournoiId)!;
    expect(ins.disciplines).toContain(action.discipline);
    expect(ins.partenaires?.[action.discipline]).toBe(proposition!.fil);
    expect(ins.partenaires?.[action.discipline]).not.toBe(AU_CHOIX);
  });
});
