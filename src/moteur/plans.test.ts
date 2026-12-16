import { describe, expect, it } from "vitest";
import { avancerJusquAuTournoi, connaissanceDe, creneauTenuLe, inscrire, finirMatch, commencerMatch, continuerMatch, nouvellePartie, prochainMatchDuJoueur, terminerJournee, tournoisAVenir, complementariteAvec, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { complementarite } from "./styles";
import { SEUILS_REPERAGE } from "./coaching";
import { CRENEAUX_GAB } from "./club";
import { jourSemaine, plusJours, vacancesScolaires } from "./calendrier";

/** une journée de tournoi en cours, avec un match du joueur à jouer */
function journeeDeTournoi(): Partie | null {
  for (const g of [1, 2, 3, 4, 5, 6, 7, 8]) {
    let p: Partie = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, g);
    for (const t of tournoisAVenir(p).filter(x => x.disciplines.includes("simple") && !x.soiree && x.series.includes("D7")).slice(0, 4)) {
      try { p = inscrire(p, t.id, ["simple"]); } catch { continue; }
    }
    for (let k = 0; k < 4; k++) {
      p = avancerJusquAuTournoi(p);
      if (!p.journee) break;
      if (prochainMatchDuJoueur(p)) return p;
      p = terminerJournee(p);
    }
  }
  return null;
}

describe("plan de jeu en tournoi", () => {
  it("le match se joue avec un plan : ce qui précède reste identique, les curseurs reviennent au centre ensuite", () => {
    const p = journeeDeTournoi();
    expect(p).not.toBeNull();
    const j = p!.journee!;
    const scores = (ms: typeof j.resultat.matchs) => ms.map(m => [m.tour, m.a.noms, m.b.noms, m.vainqueur, m.sets]);
    const avant = scores(j.resultat.matchs.slice(0, j.revele));
    const plan = { rythme: 2, zone: 0, risque: -1, cible: 0 };
    const q = finirMatch(p!, plan);
    expect(scores(q.journee!.resultat.matchs.slice(0, j.revele))).toEqual(avant);
    expect(q.journee!.revele).toBeGreaterThan(j.revele);
    // le match joué, les curseurs reviennent au centre pour le suivant
    expect(q.planDeJeu).toBeUndefined();
    // le score du match est celui des points joués, et les mêmes choix donnent le même match
    const sets = q.journee!.resultat.matchs.filter(m => m.a.joueur || m.b.joueur).filter(m => q.journee!.resultat.matchs.indexOf(m) < q.journee!.revele).at(-1)!;
    expect(sets.sets.map(s => (sets.a.joueur ? [s.a, s.b] : [s.b, s.a]))).toEqual(q.journee!.dernierMatch!.sets);
    expect(finirMatch(p!, plan).journee).toEqual(q.journee);
  });

  it("le match s'arrête à la pause puis entre les sets : sensation, puis conseil ; les matchs suivants gardent ce score", () => {
    const p = journeeDeTournoi()!;
    const neutre = { rythme: 0, zone: 0, risque: 0, cible: 0 };
    let q = commencerMatch(p, { ...neutre, zone: 2 });
    expect(q.journee!.matchEnCours!.sets).toHaveLength(0);
    expect(q.journee!.matchEnCours!.sensation).toMatch(/filet|plan/);
    // rien n'est encore écrit dans le tableau
    expect(q.journee!.revele).toBe(p.journee!.revele);
    q = continuerMatch(q, neutre);
    expect(q.journee!.matchEnCours!.sets).toHaveLength(1);
    const c = q.journee!.matchEnCours!.coaching!;
    expect(q.reperage![c.adversaire].reveles).toContain(c.revele);
    q = finirMatch(q, neutre);
    const premier = q.journee!.dernierMatch!.sets;
    expect(q.journee!.matchEnCours).toBeUndefined();
    while (prochainMatchDuJoueur(q)) q = finirMatch(q, neutre);
    const mien = q.journee!.resultat.matchs.find(m => m.a.joueur || m.b.joueur)!;
    expect(mien.sets.map(s => (mien.a.joueur ? [s.a, s.b] : [s.b, s.a]))).toEqual(premier);
    expect(terminerJournee(q).resultats.at(-1)!.matchs[0].score).toBe(premier.map(([a, b]) => `${a}-${b}`).join(" "));
  });

  it("une journée terminée en plein match : le match va au bout", () => {
    const q = commencerMatch(journeeDeTournoi()!);
    expect(terminerJournee(q).journee ?? null).toBeNull();
  });
});

describe("complémentarité des paires", () => {
  it("un attaquant et un joueur de filet se complètent, deux défenseurs se gênent ; symétrique", () => {
    expect(complementarite("attaquant", "filet")).toBeGreaterThan(0);
    expect(complementarite("filet", "attaquant")).toBe(complementarite("attaquant", "filet"));
    expect(complementarite("defenseur", "defenseur")).toBeLessThan(0);
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7, style: "attaquant" }, 1);
    expect(typeof complementariteAvec(p, "Simon COGNET")).toBe("number");
  });
});

describe("plan de jeu, repérage et coaching en interclubs", () => {
  it("le match se joue set par set avec un plan ; entre deux sets, un coéquipier révèle un attribut de l'adversaire ; le score de la rencontre suit", async () => {
    const { avancerJour, avancerJourAuto, nouvellePartie, prochainMatchICDuJoueur, terminerJourneeIC } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p: import("./partie").Partie = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(60), profil: "adulte" }, 8), equipe: 6 };
    for (let i = 0; i < 200 && !p.journeeIC; i++) p = p.journee ? avancerJourAuto(p) : avancerJour(p.journee ? p : { ...p, equipe: 6 });
    expect(p.journeeIC).toBeTruthy();
    const prochain = prochainMatchICDuJoueur(p)!;
    const plan = { rythme: 1, zone: -1, risque: 0 };
    p = commencerMatch(p, plan);
    expect(p.journeeIC!.matchEnCours!.sets).toHaveLength(0); // la pause du premier set
    p = continuerMatch(p, plan);
    const mc = p.journeeIC!.matchEnCours!;
    expect(mc.sets).toHaveLength(1);
    expect(mc.coaching!.coach).not.toBe("Camille Roux");
    // l'attribut repéré par le coéquipier est mémorisé
    expect(p.reperage![mc.coaching!.adversaire].reveles).toContain(mc.coaching!.revele);
    expect(p.planDeJeu).toEqual(plan);
    expect(() => continuerMatch(p, plan)).not.toThrow();
    p = finirMatch(p, { rythme: 0, zone: 0, risque: 2 });
    expect(p.journeeIC!.matchEnCours).toBeUndefined();
    expect(p.journeeIC!.revele).toBe(prochain.index + 1);
    const r = p.journeeIC!.interclubs.poules.flatMap(po => po.rencontres).find(x => x.id === prochain.rencontre)!;
    expect(r.matchs!.find(x => x.code === prochain.code)!.sets.length).toBeGreaterThanOrEqual(2);
    expect(r.score![0] + r.score![1]).toBe(r.matchs!.length);
    // la journée finie, ses adversaires ont un match de plus au repérage
    const adversaires = r.matchs!.find(x => x.code === prochain.code)!.noms.find(ns => !ns.includes("Camille Roux"))!;
    const q = terminerJourneeIC(p);
    for (const nom of adversaires) expect(q.reperage![nom].matchs).toBeGreaterThanOrEqual(1);
  });

  it("un curseur rapporte si l'on est bon dans ce qu'il demande et si l'adversaire est faible dans ce qu'il vise", async () => {
    const { bonusPlan, PLAN_NEUTRE, attributsConnus, ficheAdversaire } = await import("./coaching");
    const { attributsUniformes } = await import("./attributs");
    const moiFilet = { ...attributsUniformes(55), filet: 75, finesse: 72 };
    const luiFaibleFilet = { ...attributsUniformes(55), filet: 40, deplacement: 45 };
    expect(bonusPlan(PLAN_NEUTRE, moiFilet, luiFaibleFilet)).toBe(0);
    expect(bonusPlan({ ...PLAN_NEUTRE, zone: 2 }, moiFilet, luiFaibleFilet)).toBeGreaterThan(20);
    // le même plan avec un joueur faible au filet face à un bon joueur de filet : il se retourne contre lui
    expect(bonusPlan({ ...PLAN_NEUTRE, zone: 2 }, { ...attributsUniformes(55), filet: 40, finesse: 42 }, { ...attributsUniformes(55), filet: 72 })).toBeLessThan(0);
    // la fiche d'un adversaire est stable, et se dévoile avec la connaissance
    const f = ficheAdversaire("Jean DUPONT", 1500, "homme", "simple");
    expect(ficheAdversaire("Jean DUPONT", 1500, "homme", "simple")).toEqual(f);
    expect(attributsConnus(f, 0).size).toBe(0);
    expect(attributsConnus(f, 2).size).toBe(3);
    expect(attributsConnus(f, 4).size).toBe(3);
    expect(attributsConnus(f, 5).size).toBe(14);
  });

  it("en double, insister sur le plus faible des deux rapporte, sur le plus fort coûte", async () => {
    const { cibleDuPlan, ficheAdversaire, PLAN_NEUTRE } = await import("./coaching");
    const fiches = [ficheAdversaire("Paul MARTIN", 1300, "homme", "double"), ficheAdversaire("Luc DURAND", 1700, "homme", "double")];
    expect(cibleDuPlan(PLAN_NEUTRE, fiches, [1300, 1700]).bonus).toBe(0);
    expect(cibleDuPlan({ ...PLAN_NEUTRE, cible: -1 }, fiches, [1300, 1700]).bonus).toBeGreaterThan(0);
    expect(cibleDuPlan({ ...PLAN_NEUTRE, cible: 1 }, fiches, [1300, 1700]).bonus).toBeLessThan(0);
  });
});



describe("repérage d'un adversaire d'un autre club", () => {
  it("un inconnu reste inconnu : aucun partenaire du club ne le connaît par défaut", () => {
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    expect(connaissanceDe(p, "Joueur INCONNU")).toBeLessThan(SEUILS_REPERAGE.complet);
  });
});

describe("le jeu libre du midi", () => {
  it("n'a pas lieu pendant les vacances scolaires", () => {
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const midi = CRENEAUX_GAB.find(c => c.id.startsWith("midi-"))!;
    const v = vacancesScolaires(0)[0];
    let d = v.debut;
    while (jourSemaine(d) !== midi.jour) d = plusJours(d, 1);
    expect(creneauTenuLe(p, midi, d)).toBe(false);
  });
});

describe("l'énergie mise dans un match", () => {
  const plan = (effort: number) => ({ rythme: 0, zone: 0, risque: 0, cible: 0, effort });

  it("gérer baisse les chances du match mais garde de la forme, jouer à fond fait l'inverse", async () => {
    const { choixEffort } = await import("./partie");
    const [gerer, normal, fond] = choixEffort(journeeDeTournoi()!);
    expect(gerer.chances).toBeLessThan(normal.chances);
    expect(fond.chances).toBeGreaterThan(normal.chances);
    expect(gerer.forme).toBeGreaterThan(normal.forme + 0.5);
    expect(fond.forme).toBeLessThan(normal.forme - 0.5);
  });

  it("la forme du match suivant en dépend, et le réglage revient à normal", async () => {
    const { formeDuMoment } = await import("./partie");
    const p = journeeDeTournoi()!;
    const apres = (effort: number) => { const q = finirMatch(p, plan(effort)); const pts = q.journee!.dernierMatch!; return { q, parPoint: (formeDuMoment(p) - formeDuMoment(q)) / pts.sets.reduce((s, [a, b]) => s + a + b, 0) }; };
    const gerer = apres(-1), normal = apres(0), fond = apres(1);
    expect(gerer.parPoint).toBeLessThan(normal.parPoint);
    expect(fond.parPoint).toBeGreaterThan(normal.parPoint);
    expect(gerer.q.planDeJeu).toBeUndefined();
    // la forme annoncée est bien celle du match suivant
    const suivant = prochainMatchDuJoueur(fond.q);
    if (suivant) expect(suivant.formeJoueur).toBeCloseTo(formeDuMoment(fond.q), 5);
  });

  it("changer d'énergie en cours de match compte au prorata des points joués", async () => {
    const { effortMoyen } = await import("./match");
    let q = commencerMatch(journeeDeTournoi()!, plan(1));
    expect(effortMoyen(q.journee!.matchEnCours!)).toBeCloseTo(1.8, 5);
    q = continuerMatch(q, plan(-1));
    const e = effortMoyen(q.journee!.matchEnCours!);
    expect(e).toBeGreaterThan(0.5);
    expect(e).toBeLessThan(1.8);
  });
});

describe("l'adversaire s'adapte", () => {
  const filet = { rythme: 0, zone: 2, risque: 0 };
  it("il s'habitue au même jeu, plus vite s'il lit bien le jeu, et oublie quand on change", async () => {
    const { habitudesPrises } = await import("./coaching");
    const h = (n: number, lecture = 55) => habitudesPrises(Array(n).fill(filet), lecture)["zone+"]!;
    expect(h(1)).toBeLessThan(h(2));
    expect(h(2)).toBeLessThan(h(3));
    expect(h(2, 80)).toBeGreaterThan(h(2, 40));
    expect(habitudesPrises([filet, filet, { rythme: 2, zone: 0, risque: 0 }], 55)["zone+"]).toBeLessThan(h(2) / 2);
    expect(habitudesPrises(Array(5).fill({ rythme: 0, zone: 0, risque: 0 }), 55)).toEqual({});
  });

  it("le plan compris rapporte moins, un mauvais plan reste mauvais", async () => {
    const { bonusPlan } = await import("./coaching");
    const { attributsUniformes } = await import("./attributs");
    const bon = { ...attributsUniformes(50), filet: 65, finesse: 62 }, mauvais = { ...attributsUniformes(50), filet: 35, finesse: 38 }, lui = attributsUniformes(50);
    expect(bonusPlan(filet, bon, lui, { "zone+": 0.8 })).toBeLessThan(bonusPlan(filet, bon, lui) / 2);
    expect(bonusPlan(filet, mauvais, lui, { "zone+": 0.8 })).toBe(bonusPlan(filet, mauvais, lui));
    // le plan compare les points forts, pas le niveau : il vaut autant contre plus fort
    expect(bonusPlan(filet, bon, attributsUniformes(70))).toBe(bonusPlan(filet, bon, lui));
  });
});
