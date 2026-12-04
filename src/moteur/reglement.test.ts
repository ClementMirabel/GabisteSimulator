import { describe, expect, it } from "vitest";
import { COMPTEUR_VIDE, compterRencontre, equipesQueBruleraitUneRencontre, limiterMutes, motifInterdit, valeurEquipe, valeurReglementaire } from "./reglement";
import { composer, sansMutesEnTrop, type Aligne } from "./interclubs";

const DIVISIONS = { 1: "N2", 2: "PN", 3: "R2", 4: "R3", 5: "PR", 6: "D1" };
const compteur = (rencontres: [number, string][]) => rencontres.reduce((c, [eq, date]) => compterRencontre(c, eq, date), COMPTEUR_VIDE);

describe("valeurs réglementaires", () => {
  it("le meilleur classement ; un N1 en nationale vaut selon ses points", () => {
    const cotes = { simple: 1500, double: 1700, mixte: 1600 };
    expect(valeurReglementaire({ simple: "D7", double: "R5", mixte: "R6" }, cotes, "homme", false)).toBe(24);
    expect(valeurReglementaire({ simple: "N1", double: "N1", mixte: "N1" }, { simple: 4500, double: 3000, mixte: 3000 }, "homme", true)).toBe(93);
    expect(valeurReglementaire({ simple: "N1", double: "N1", mixte: "N1" }, { simple: 4500, double: 3000, mixte: 3000 }, "homme", false)).toBe(57);
  });

  it("valeur d'équipe : 3 meilleurs hommes + 3 meilleures femmes", () => {
    const h = [30, 24, 18, 12].map(valeur => ({ genre: "homme" as const, valeur }));
    const f = [24, 12].map(valeur => ({ genre: "femme" as const, valeur }));
    expect(valeurEquipe([...h, ...f])).toBe(30 + 24 + 18 + 24 + 12);
  });
});

describe("joueurs brûlés", () => {
  it("en départementale : bloqué dès 2 journées en équipes supérieures", () => {
    expect(motifInterdit(compteur([[4, "2026-10-04"]]), 5, DIVISIONS)).toBeNull();
    expect(motifInterdit(compteur([[4, "2026-10-04"], [3, "2026-11-08"]]), 5, DIVISIONS)).toMatch(/CD38 art. 8/);
    // deux rencontres le même jour ne font qu'une journée
    expect(motifInterdit(compteur([[4, "2026-10-04"], [4, "2026-10-04"]]), 5, DIVISIONS)).toBeNull();
  });

  it("en régionale : dès 3 pour une R3, dès 4 en régionale, dès 3 en nationale, dès 4 en mêlant les deux", () => {
    const r3 = compteur([[2, "a"], [3, "b"], [3, "c"]]);
    expect(motifInterdit(r3, 4, DIVISIONS)).toMatch(/dès 3 pour une équipe de R3/);
    expect(motifInterdit(compteur([[2, "a"], [2, "b"], [2, "c"]]), 3, DIVISIONS)).toBeNull();
    expect(motifInterdit(compteur([[2, "a"], [2, "b"], [2, "c"], [2, "d"]]), 3, DIVISIONS)).toMatch(/dès 4/);
    expect(motifInterdit(compteur([[1, "a"], [1, "b"], [1, "c"]]), 3, DIVISIONS)).toMatch(/nationales/);
    expect(motifInterdit(compteur([[1, "a"], [2, "b"], [2, "c"]]), 3, DIVISIONS)).toBeNull();
    expect(motifInterdit(compteur([[1, "a"], [2, "b"], [2, "c"], [2, "d"]]), 3, DIVISIONS)).toMatch(/au total/);
  });

  it("nationale : réserve bloquée dès 3 rencontres plus haut ; jusqu'à 4 en Top 12 pour la première réserve", () => {
    const icn = { 1: "N1", 2: "N2", 3: "R1" };
    expect(motifInterdit(compteur([[1, "a"], [1, "b"]]), 2, icn)).toBeNull();
    expect(motifInterdit(compteur([[1, "a"], [1, "b"], [1, "c"]]), 2, icn)).toMatch(/ICN : bloqué dès 3/);
    const top12 = { 1: "Top 12", 2: "PN", 3: "R1" };
    const quatre = compteur([[1, "a"], [1, "b"], [1, "c"], [1, "d"]]);
    expect(motifInterdit(quatre, 2, top12)).toBeNull();
    expect(motifInterdit(compterRencontre(quatre, 1, "e"), 2, top12)).toMatch(/au-delà de 4/);
    // la tolérance ne vaut que pour la première équipe réserve
    expect(motifInterdit(compteur([[1, "a"], [1, "b"], [1, "c"]]), 3, top12)).toMatch(/nationales/);
  });

  it("rien ne bloque l'équipe première ; on sait d'avance quelles équipes une rencontre brûlerait", () => {
    expect(motifInterdit(compteur([[1, "a"], [1, "b"], [1, "c"], [1, "d"]]), 1, DIVISIONS)).toBeNull();
    expect(equipesQueBruleraitUneRencontre(compteur([[4, "2026-10-04"]]), 4, "2026-11-08", DIVISIONS)).toEqual([5, 6]);
  });
});

describe("mutés", () => {
  const aligne = (id: string, cote: number, genre: "homme" | "femme", mute = false): Aligne =>
    ({ id, nom: id, genre, cotes: { simple: cote, double: cote, mixte: cote }, niveau: { simple: cote, double: cote, mixte: cote }, ...(mute ? { mute } : {}) });

  it("au plus deux mutés par rencontre : les meilleurs jouent", () => {
    const xs = [{ id: "a", mute: true, v: 3 }, { id: "b", mute: true, v: 9 }, { id: "c", v: 1 }, { id: "d", mute: true, v: 5 }];
    expect(limiterMutes(xs, x => x.v).map(x => x.id)).toEqual(["b", "c", "d"]);
  });

  it("la composition n'aligne jamais plus de deux mutés", () => {
    const equipe = [aligne("h1", 1800, "homme", true), aligne("h2", 1700, "homme", true), aligne("h3", 1600, "homme", true), aligne("h4", 1200, "homme"),
      aligne("f1", 1500, "femme"), aligne("f2", 1400, "femme"), aligne("f3", 1300, "femme")];
    const compo = composer(sansMutesEnTrop(equipe));
    const alignes = new Set(Object.values(compo).flat().map(j => j.id));
    expect([...alignes].filter(id => ["h1", "h2", "h3"].includes(id))).toEqual(["h1", "h2"]);
  });
});

describe("dans la partie", () => {
  it("brûlé pour son équipe : il ne joue plus avec elle, et le mercredi il intègre l'équipe du dessus", async () => {
    const { avancerJourAuto, interditEnEquipe, matchsICDuJoueur, nouvellePartie } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p = nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, 1);
    // en équipe 6 (départementale), déjà deux journées en équipe 5
    p = { ...p, equipe: 6, compteurIC: compteur([[5, "2026-08-30"], [5, "2026-08-31"]]) };
    expect(interditEnEquipe(p, 6)).toMatch(/CD38 art. 8/);
    expect(matchsICDuJoueur(p, p.date)).toEqual([]);
    while (!p.journal.some(e => e.texte.includes("règlement"))) p = avancerJourAuto(p);
    expect(p.equipe).toBe(5);
    expect(p.journal.at(-1)!.texte).toMatch(/brûlé pour l'équipe 6/);
  });

  it("arrivé d'un autre club, le joueur est muté sa première saison", async () => {
    const { alignementJoueur, nouvellePartie } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    const p = nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, 1);
    expect(alignementJoueur(p).mute).toBe(true);
    expect(alignementJoueur({ ...p, saison: 1 }).mute).toBeUndefined();
  });
});

describe("interclubs dans le calendrier", () => {
  it("les rencontres de l'équipe apparaissent au plan du jour, et un tournoi la veille ou le jour même est signalé", async () => {
    const { conflitsInterclubs, nouvellePartie, planDuJour } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    const p = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, 1), equipe: 6 };
    const poule = p.interclubs.poules.find(x => x.equipeGab === 6)!;
    const gab = poule.equipes.find(e => e.gab === 6)!;
    const r = poule.rencontres.find(x => x.domicile === gab.id || x.exterieur === gab.id)!;
    expect(planDuJour(p, r.date).interclubs).toMatchObject({ equipe: 6, division: poule.division });
    // un tournoi la veille : signalé (le lendemain, ou le même jour si un de ses tableaux se joue le dimanche)
    const veille = p.calendrier.find(t => t.date === new Date(Date.parse(r.date) - 86400000).toISOString().slice(0, 10));
    if (veille) expect(conflitsInterclubs(p, veille).length).toBeGreaterThan(0);
    const memeJour = p.calendrier.find(t => t.date === r.date);
    if (memeJour) expect(conflitsInterclubs(p, memeJour).some(c => c.quand === "meme-jour")).toBe(true);
    expect(planDuJour({ ...p, equipe: null }, r.date).interclubs).toBeUndefined();
  });
});

describe("redescendre jouer", () => {
  it("remplaçant en équipe 5 : l'équipe 6, qui joue le même jour, lui propose de venir ; sa place en équipe 5 reste acquise", async () => {
    const { avancerJourAuto, equipeDuJour, nouvellePartie, repondre } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    // un joueur faible en équipe 5 : le capitaine ne l'aligne pas
    let p: import("./partie").Partie = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(40), profil: "adulte" }, 1), equipe: 5 };
    const date = (n: number) => {
      const po = p.interclubs.poules.find(x => x.equipeGab === n)!, g = po.equipes.find(e => e.gab === n)!;
      return po.rencontres.filter(r => r.domicile === g.id || r.exterieur === g.id).map(r => r.date);
    };
    const commune = date(5).find(d => date(6).includes(d))!;
    let renfort;
    while (p.date < commune && !renfort) {
      p = { ...avancerJourAuto(p), equipe: 5 };
      renfort = p.messages!.find(m => m.action?.type === "depannage" && (m.action as { renfort?: boolean }).renfort);
    }
    expect(renfort).toBeDefined();
    p = repondre(p, renfort!.id, "oui");
    expect(equipeDuJour(p, commune)).toBe(6);
    expect(p.equipe).toBe(5);
  });
});

describe("absences annoncées sur le groupe de l'équipe", () => {
  it("un coéquipier absent ou blessé prévient le groupe avant la rencontre, le capitaine répond ; une seule fois", async () => {
    const { avancerJourAuto, nouvellePartie, absentIC, ANNONCE_ABSENCE_IC } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    // plusieurs graines : il faut tomber sur une rencontre avec un absent
    for (const graine of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let p = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, graine), equipe: 6 };
      const poule = p.interclubs.poules.find(x => x.equipeGab === 6)!;
      const gab = poule.equipes.find(e => e.gab === 6)!;
      const rencontres = poule.rencontres.filter(x => x.domicile === gab.id || x.exterieur === gab.id).sort((a, b) => a.date.localeCompare(b.date));
      const r = rencontres.find(x => p.effectif.some(m => m.equipe === 6 && absentIC(p, m.id, x.date)));
      if (!r) continue;
      const absent = p.effectif.find(m => m.equipe === 6 && absentIC(p, m.id, r.date))!;
      const veilleAnnonce = new Date(Date.parse(r.date) - ANNONCE_ABSENCE_IC * 86400000).toISOString().slice(0, 10);
      while (p.date <= veilleAnnonce && !p.terminee) p = { ...avancerJourAuto(p), equipe: 6 };
      const annonces = (p.messages ?? []).filter(m => m.fil === "equipe-6" && m.id.endsWith(`|absence-ic|${absent.id}|${r.date}`));
      expect(annonces).toHaveLength(1);
      expect(annonces[0].de).toBe(absent.nom);
      while (p.date < r.date && !p.terminee) p = { ...avancerJourAuto(p), equipe: 6 };
      expect((p.messages ?? []).filter(m => m.id.endsWith(`|absence-ic|${absent.id}|${r.date}`))).toHaveLength(1);
      return;
    }
    throw new Error("aucune rencontre avec un absent sur les graines testées");
  });
});

describe("composition annoncée au groupe", () => {
  it("la veille, le capitaine donne la compo complète de l'équipe, pas seulement celle du joueur", async () => {
    const { avancerJourAuto, nouvellePartie } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil: "adulte" }, 1), equipe: 6 };
    const poule = p.interclubs.poules.find(x => x.equipeGab === 6)!;
    const gab = poule.equipes.find(e => e.gab === 6)!;
    const r = poule.rencontres.filter(x => x.domicile === gab.id || x.exterieur === gab.id).sort((a, b) => a.date.localeCompare(b.date))[0];
    while (p.date < r.date && !p.journeeIC) p = { ...avancerJourAuto(p), equipe: 6 };
    const compo = (p.messages ?? []).find(m => m.fil === "equipe-6" && m.id.includes("|compo|6"))!;
    expect(compo).toBeDefined();
    const lignes = compo.texte.split("\n").filter(l => /^(SH|SD|DH|DD|DX)\d : /.test(l));
    expect(lignes.length).toBeGreaterThanOrEqual(6);
    // d'autres joueurs que le joueur y figurent
    const autres = p.effectif.filter(m => m.equipe === 6).map(m => m.nom.split(" ").find(x => x !== x.toUpperCase()) ?? m.nom);
    expect(autres.some(prenom => compo.texte.includes(prenom))).toBe(true);
  });
});
