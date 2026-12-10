import { describe, expect, it } from "vitest";
import { annulationsDeLaSaison, evenementsDeLaSaison, stagesDeLaSaison } from "./agenda";
import { attributsUniformes } from "./attributs";
import { jourSemaine, plusJours, vacancesScolaires } from "./calendrier";
import { CRENEAUX_GAB } from "./club";
import {
  accesJeunes, avancerJourAuto, categorieJeune, creneauTenuLe, nouvellePartie, repondre, seancesDuJour, tournoisAVenir, type Partie,
} from "./partie";

const partie = (profil: "adulte" | "jeune" = "adulte", genre: "homme" | "femme" = "homme", graine = 1) =>
  nouvellePartie({ nom: "Camille Roux", genre, attributs: attributsUniformes(54), profil }, graine);

describe("vacances scolaires", () => {
  it("pas d'entraînement encadré : du jeu libre sur le même créneau", () => {
    const p = partie();
    const toussaint = vacancesScolaires(0)[0];
    const mardi = [0, 1, 2, 3, 4, 5, 6].map(i => plusJours(toussaint.debut, i)).find(d => jourSemaine(d) === 2)!;
    const seances = seancesDuJour(p, mardi);
    expect(seances.some(s => s.id === "club-dirige")).toBe(false);
    if (creneauTenuLe(p, CRENEAUX_GAB.find(c => c.id === "mardi")!, mardi)) expect(seances).toContainEqual({ id: "jeu-libre", duree: 120 });
  });
});

describe("créneaux annulés", () => {
  it("une douzaine par saison, surtout à Clemenceau, annoncés 2 à 9 jours avant", () => {
    const a = annulationsDeLaSaison(1, 0);
    expect(a.length).toBeGreaterThanOrEqual(6);
    expect(a.length).toBeLessThanOrEqual(25);
    expect(a.filter(x => x.salle === "Halle Clemenceau").length).toBeGreaterThan(a.length / 2);
    for (const x of a) expect((Date.parse(x.date) - Date.parse(x.annonce)) / 86400000).toBeGreaterThanOrEqual(2);
  });

  it("le club l'annonce sur son groupe, et le créneau n'a pas lieu", () => {
    let p: Partie = partie();
    const a = annulationsDeLaSaison(p.graine, 0).find(x => x.salle === "Halle Clemenceau" && x.annonce > p.date)!;
    while (p.date <= a.annonce) p = avancerJourAuto(p);
    expect(p.messages!.some(m => m.fil === "groupe-club" && m.texte.includes("Créneaux annulés"))).toBe(true);
    const midi = CRENEAUX_GAB.find(c => c.id === `midi-${jourSemaine(a.date)}`);
    if (midi && a.plage === "journee") expect(creneauTenuLe(p, midi, a.date)).toBe(false);
  });
});

describe("événements du club", () => {
  it("le calendrier des soirées du club, Invite ta copine réservée aux femmes", () => {
    const ev = evenementsDeLaSaison(0);
    expect(ev.map(e => e.id)).toEqual(["integration", "badloween", "badnoel", "blackminton", "copine", "deplacement", "ag"]);
    expect(ev.find(e => e.id === "copine")!.femmes).toBe(true);
  });

  it("s'inscrire à Badloween : le joueur y croise des membres d'autres créneaux, et en rencontre de nouveaux", () => {
    let p: Partie = partie();
    const bad = evenementsDeLaSaison(0).find(e => e.id === "badloween")!;
    while (p.date <= plusJours(bad.date, -10)) p = avancerJourAuto(p);
    const invitation = p.messages!.find(m => m.action?.type === "evenement" && (m.action as { id: string }).id === "badloween")!;
    expect(invitation).toBeDefined();
    p = repondre(p, invitation.id, "oui");
    const connus = Object.keys(p.relations).length;
    while (p.date <= bad.date) p = avancerJourAuto(p);
    expect(p.journal.some(e => e.texte.startsWith("Badloween : tu as passé la soirée avec"))).toBe(true);
    expect(Object.keys(p.relations).length).toBeGreaterThan(connus);
  });
});

describe("stages", () => {
  it("Toussaint et hiver, du lundi au jeudi ; s'inscrire remplace la journée par le stage", () => {
    const st = stagesDeLaSaison(0);
    expect(st).toHaveLength(4);
    for (const s of st) { expect(jourSemaine(s.debut)).toBe(1); expect(jourSemaine(s.fin)).toBe(4); }
    let p: Partie = partie();
    const perf = st.find(s => s.niveau === "performance")!;
    while (p.date <= plusJours(perf.debut, -18)) p = avancerJourAuto(p);
    const mail = p.messages!.find(m => m.action?.type === "stage")!;
    expect(mail).toBeDefined();
    p = repondre(p, mail.id, "oui");
    expect(seancesDuJour(p, perf.debut)).toEqual([{ id: "stage-intensif", duree: 240 }]);
  });
});

describe("filière jeunes", () => {
  it("les tournois jeunes n'apparaissent qu'aux jeunes ; TRJ fermé aux cadets sous R6, national sur sélection", () => {
    const adulte = partie();
    expect(tournoisAVenir(adulte).some(t => t.jeunes)).toBe(false);
    const jeune = { ...partie("jeune"), joueur: { ...partie("jeune").joueur, age: 15 } };
    expect(categorieJeune(jeune)).toBe("cadet");
    const jeunes = tournoisAVenir(jeune).filter(t => t.jeunes);
    expect(jeunes.length).toBeGreaterThan(0);
    const trj = jeunes.find(t => t.jeunes === "TRJ");
    if (trj) expect(accesJeunes(jeune, trj)).toBe("hors-serie");
    const tdj = jeunes.find(t => t.jeunes === "TDJ");
    if (tdj) expect(accesJeunes(jeune, tdj)).toBeNull();
    const cej = jeunes.find(t => t.jeunes === "CEJ" || t.jeunes === "France");
    if (cej) expect(accesJeunes(jeune, cej)).toBe("selection");
    expect(categorieJeune({ ...jeune, joueur: { ...jeune.joueur, age: 18 } })).toBe("junior");
  });

  it("un jeune bien classé : Jordan lui propose un planning de gros tournois, l'y inscrit et vient le coacher", () => {
    let p: Partie = partie("jeune");
    p = { ...p, joueur: { ...p.joueur, age: 15 }, classements: { simple: "R5", double: "R5", mixte: "R5" } };
    let planning;
    for (let i = 0; i < 200 && !planning; i++) {
      p = avancerJourAuto(p);
      p = { ...p, classements: { simple: "R5", double: "R5", mixte: "R5" } };
      planning = p.messages!.find(m => m.action?.type === "planning-jeunes");
    }
    expect(planning).toBeDefined();
    p = repondre(p, planning!.id, "oui");
    const ids = (planning!.action as { tournois: string[] }).tournois;
    expect(ids.every(id => p.inscriptions.find(x => x.tournoiId === id)?.coach)).toBe(true);
  });
});

describe("week-end déplacement club", () => {
  it("annoncé plus tôt avec son tournoi ; venir ne vaut pas inscription ; inscrit, l'ambiance donne un boost", async () => {
    const { auDeplacementClub, evenementsDe, inscrire, tournoiDuDeplacement } = await import("./partie");
    let p: Partie = partie();
    const t = tournoiDuDeplacement(p)!;
    expect(t).toBeDefined();
    const e = evenementsDe(p).find(x => x.id === "deplacement")!;
    expect(e.date).toBe(t.date);
    while (p.date <= plusJours(e.date, -40)) p = avancerJourAuto(p);
    const invitation = p.messages!.find(m => m.action?.type === "evenement" && (m.action as { id: string }).id === "deplacement")!;
    expect(invitation.texte).toContain("l'inscription au tournoi, c'est à chacun");
    p = repondre(p, invitation.id, "oui");
    expect(p.inscriptions.some(x => x.tournoiId === t.id)).toBe(false);
    expect(p.messages!.at(-1)!.texte).toContain("N'oublie pas de t'inscrire");
    expect(auDeplacementClub(p, t)).toBe(true);
    const d = t.disciplines.find(x => p.classements[x] && t.series.includes(p.classements[x]));
    if (d) expect(inscrire(p, t.id, [d]).inscriptions.some(x => x.tournoiId === t.id)).toBe(true);
  });

  it("le club encourage au tournoi du déplacement (plus encore au gîte) ; des membres proposent de jouer ensemble", async () => {
    const { encouragementDuClub, ENCOURAGEMENT_CLUB, estTournoiDuDeplacement, tournoiDuDeplacement, PROPOSITIONS_DEPLACEMENT } = await import("./partie");
    const { BOOST_DEPLACEMENT } = await import("./agenda");
    let p: Partie = partie();
    const t = tournoiDuDeplacement(p)!;
    expect(estTournoiDuDeplacement(p, t)).toBe(true);
    expect(encouragementDuClub(p, t)).toBe(ENCOURAGEMENT_CLUB);
    expect(encouragementDuClub({ ...p, agenda: { evenements: ["deplacement"], stages: [] } }, t)).toBe(BOOST_DEPLACEMENT);
    // tout le club l'apprécie : à l'approche du week-end, quelqu'un propose un tableau de double ou de mixte
    p = { ...p, relations: Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 90, seances: 20, matchs: 0 }])) };
    while (p.date <= plusJours(t.date, -PROPOSITIONS_DEPLACEMENT[0])) p = avancerJourAuto(p);
    const propositions = p.messages!.filter(m => m.action?.type === "voyage" && (m.action as { tournoiId: string }).tournoiId === t.id);
    if (t.disciplines.some(x => x !== "simple")) expect(propositions.length).toBeGreaterThan(0);
  }, 120000);
});

describe("finale du circuit départemental jeunes", () => {
  it("classé au circuit face aux autres jeunes ; dans les 6 premiers après la dernière étape : convoqué à la finale de juin", async () => {
    const { classementCircuitJeunes, repondre } = await import("./partie");
    const { pointsDesConcurrents, rangAuCircuit } = await import("./circuitJeunes");
    expect(rangAuCircuit(100, [120, 90, 80]).rang).toBe(2);
    expect(pointsDesConcurrents(1, "TDJ", 0, 3)).toEqual(pointsDesConcurrents(1, "TDJ", 0, 3));
    let p: Partie = partie("jeune");
    p = { ...p, joueur: { ...p.joueur, age: 15 } };
    const derniere = p.calendrier.filter(t => t.jeunes === "TDJ").map(t => t.date).sort().at(-1)!;
    while (p.date <= plusJours(derniere, 9) && !p.messages!.some(m => m.action?.type === "finale-jeunes")) {
      // 18 étapes : de quoi être devant presque tout le monde
      p = { ...avancerJourAuto(p), circuitsJeunes: { TDJ: 600 } };
    }
    expect(classementCircuitJeunes(p)!.rang).toBeLessThanOrEqual(6);
    const convocation = p.messages!.find(m => m.action?.type === "finale-jeunes")!;
    expect(convocation).toBeDefined();
    p = repondre(p, convocation.id, "oui");
    const t = (convocation.action as { tournoi: { id: string; date: string } }).tournoi;
    expect(p.calendrier.some(x => x.id === t.id)).toBe(true);
    expect(p.inscriptions.find(x => x.tournoiId === t.id)!.statuts.simple).toBe("validee");
    expect(t.date >= derniere).toBe(true);
  });
});

describe("stage suivi d'une compétition", () => {
  it("le mail du stage prévient quand un tournoi ou une rencontre tombe le week-end qui suit ; sinon rien", async () => {
    const { messageStage } = await import("./messages");
    const st = stagesDeLaSaison(0)[0];
    expect(messageStage(st, "Camille Roux", "2026-10-01").texte).not.toMatch(/Attention/);
    const avec = messageStage(st, "Camille Roux", "2026-10-01", ["le tournoi « Tournoi d'Automne »"]).texte;
    expect(avec).toMatch(/Attention : tu as le tournoi « Tournoi d'Automne » le week-end qui suit/);
  });
});
