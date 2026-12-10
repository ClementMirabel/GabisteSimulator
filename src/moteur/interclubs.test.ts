import { describe, expect, it } from "vitest";
import { EFFECTIF_EQUIPE, NOMBRE_EQUIPES, effectifDeLEquipe, classementsMembre, composerEquipes, genererEffectif, valeurIC } from "./effectif";
import { creerHasard } from "./hasard";
import { CODES_IC, DIVISIONS, avancerBarrages, bilanInterclubs, classementPoule, composer, genererInterclubs, jouerRencontres, limiterNonJiff, mixteEnOr, pointsRencontre, preparerPhase2, suiteDuCalendrier, type Interclubs, type MatchIC, type RencontreIC, type NiveauIC, type PouleIC } from "./interclubs";
import { DISCIPLINES } from "./niveau";
import { avancerSemaine, nouvellePartie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { profilRegional } from "./regional";

const effectif = composerEquipes(genererEffectif(creerHasard(1)));

describe("effectif du club", () => {
  it("410 membres, répartis comme le vrai club (noms fictifs)", () => {
    expect(effectif).toHaveLength(410);
    const n1 = effectif.filter(m => m.genre === "homme" && !m.jeune && DISCIPLINES.some(d => classementsMembre(m)[d] === "N1"));
    expect(n1.length).toBeGreaterThanOrEqual(4);
    expect(effectif.filter(m => m.genre === "femme").length).toBe(131);
  });

  it("10 équipes de la plus forte à la plus faible : 6 hommes et 5 femmes, puis 4 et 4 au départemental", () => {
    expect(EFFECTIF_EQUIPE).toEqual({ homme: 6, femme: 5 });
    for (let e = 1; e <= NOMBRE_EQUIPES; e++) {
      expect(effectif.filter(m => m.equipe === e && m.genre === "homme")).toHaveLength(effectifDeLEquipe(e, "homme"));
      expect(effectif.filter(m => m.equipe === e && m.genre === "femme")).toHaveLength(effectifDeLEquipe(e, "femme"));
    }
    const moyenne = (e: number) => { const xs = effectif.filter(m => m.equipe === e).map(valeurIC); return xs.reduce((a, b) => a + b, 0) / xs.length; };
    for (let e = 1; e < NOMBRE_EQUIPES; e++) expect(moyenne(e)).toBeGreaterThan(moyenne(e + 1));
  });
});

describe("compositions et rencontres", () => {
  it("8 matchs, 2 matchs au plus par joueur, jamais deux dans la même discipline", () => {
    const c = composer(effectif.filter(m => m.equipe === 2));
    expect(CODES_IC.every(code => c[code].length === (code.startsWith("S") ? 1 : 2))).toBe(true);
    const nb = new Map<string, string[]>();
    for (const code of CODES_IC) for (const j of c[code]) nb.set(j.id, [...(nb.get(j.id) ?? []), code.slice(0, 2)]);
    for (const codes of nb.values()) {
      expect(codes.length).toBeLessThanOrEqual(2);
      expect(new Set(codes).size).toBe(codes.length);
    }
    // hiérarchie : le SH1 a une meilleure cote de simple que le SH2
    expect(c.SH1[0].cotes.simple).toBeGreaterThanOrEqual(c.SH2[0].cotes.simple);
  });

  it("poules aux tailles et calendriers réels, aller-retour équilibré", () => {
    const ic = genererInterclubs(creerHasard(2));
    for (const [i, poule] of ic.poules.entries()) {
      const div = DIVISIONS[i];
      // la Pré-Régionale joue deux poules de 4 en même temps (phase 1)
      expect(poule.equipes).toHaveLength(div.phase2 ? 2 * div.nombre : div.nombre);
      for (const e of poule.equipes) {
        const siennes = poule.rencontres.filter(r => r.domicile === e.id || r.exterieur === e.id);
        expect(siennes).toHaveLength(2 * (div.nombre - 1));
        // au départemental, le vrai calendrier ne répartit pas toujours les réceptions à parts égales
        if (!div.codes || div.codes.length !== 5) expect(siennes.filter(r => r.domicile === e.id)).toHaveLength(div.nombre - 1);
      }
      expect(poule.rencontres.every(r => div.dates.includes(r.date))).toBe(true);
    }
  });
});

describe("saison d'interclubs", () => {
  it("toutes les rencontres se jouent ; résultats, classements et journal", () => {
    let p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 4);
    while (!p.terminee) p = avancerSemaine(p);
    for (const poule of p.interclubs.poules) {
      // 8 matchs par rencontre (6 en Top 12, 5 au départemental)
      expect(poule.rencontres.every(r => r.jouee && r.score && r.score[0] + r.score[1] === (poule.codes?.length ?? 8))).toBe(true);
      const cl = classementPoule(poule);
      expect(cl.every(l => l.joues === 2 * (cl.length - 1))).toBe(true);
    }
    const rencontresDuClub = p.journal.filter(e => e.type === "interclubs" && !e.texte.startsWith("Tes matchs"));
    const duGab = p.interclubs.poules.reduce((n, po) => { const g = po.equipes.find(e => e.gab != null)!.id; return n + po.rencontres.filter(r => r.domicile === g || r.exterieur === g).length; }, 0);
    expect(rencontresDuClub.length).toBe(duGab);
    // l'équipe 6 a joué la phase 2 de la Pré-Régionale : 6 rencontres de phase 1, 4 de phase 2
    const pr = p.interclubs.poules.find(po => po.equipeGab === 6)!;
    expect(pr.groupes).toBeDefined();
    expect(pr.rencontres.filter(r => r.phase === "phase2" && [r.domicile, r.exterieur].includes("gab-6"))).toHaveLength(4);
    // le joueur, pris en équipe 6, y joue ses matchs
    expect(p.journal.some(e => e.texte.startsWith("Tes matchs"))).toBe(true);
    // ses rencontres figurent dans ses résultats, avec les points de chaque match
    const ic = p.resultats.filter(r => r.interclubs);
    expect(ic.length).toBeGreaterThan(0);
    for (const r of ic) expect(r.points).toBe(r.matchs.reduce((s, m) => s + m.points, 0));
    // les cotes des joueurs du club bougent avec leurs matchs d'interclubs
    const initial = composerEquipes(genererEffectif(creerHasard(1)));
    expect(initial).toBeDefined();
    expect(p.effectif.filter(m => m.equipe != null).some(m => m.cotes.simple !== 0)).toBe(true);
  });
});

describe("complémentarité des paires en interclubs", () => {
  it("une paire se juge aussi sur ses styles ; le style du joueur prime sur celui tiré de son nom ; rien en simple", async () => {
    const { bonusPaire } = await import("./interclubs");
    const { complementarite } = await import("./styles");
    const j = (nom: string, style?: import("./styles").StyleJeu) => ({ id: nom, nom, genre: "homme" as const, cotes: { simple: 1500, double: 1500, mixte: 1500 }, niveau: { simple: 1500, double: 1500, mixte: 1500 }, ...(style ? { style } : {}) });
    expect(bonusPaire([j("A", "attaquant"), j("B", "filet")])).toBe(complementarite("attaquant", "filet"));
    expect(bonusPaire([j("A", "defenseur"), j("B", "defenseur")])).toBeLessThan(0);
    expect(bonusPaire([j("A", "attaquant")])).toBe(0);
  });
});

/** termine la saison régulière d'une poule avec un classement imposé (l'équipe d'indice plus bas gagne 5-3) */
function forcerSaison(poule: PouleIC, ordre: string[], phase?: "phase2"): PouleIC {
  return {
    ...poule,
    rencontres: poule.rencontres.map(r => (r.phase !== phase || r.jouee ? r : {
      ...r, jouee: true, matchs: [], score: ordre.indexOf(r.domicile) < ordre.indexOf(r.exterieur) ? [5, 3] : [3, 5],
    })),
  };
}

/** l'équipe du club finit à la place `rang` ; on joue ensuite ses barrages jusqu'à leur issue */
function barragesDepuis(equipe: number, rang: number, niveaux?: Record<number, NiveauIC>): PouleIC {
  const h = creerHasard(7 * equipe + rang);
  const ic = genererInterclubs(h, niveaux);
  let poule = ic.poules.find(po => po.equipeGab === equipe)!;
  const autres = poule.equipes.filter(e => e.gab == null).map(e => e.id);
  const ordre = [...autres.slice(0, rang - 1), `gab-${equipe}`, ...autres.slice(rang - 1)];
  poule = forcerSaison(poule, ordre);
  if (poule.phase2) poule = forcerSaison(preparerPhase2(poule), ordre, "phase2");
  let courant: Interclubs = { poules: [avancerBarrages(h, poule, [])] };
  const membres = composerEquipes(genererEffectif(creerHasard(5)));
  for (let k = 0; k < 6; k++) {
    const dates = [...new Set(courant.poules[0].rencontres.filter(r => !r.jouee).map(r => r.date))].sort();
    if (!dates.length) break;
    courant = suiteDuCalendrier(h, jouerRencontres(h, courant, membres, dates[0]).interclubs, membres);
  }
  return courant.poules[0];
}

describe("barrages de mai (ICR AURA, CD38)", () => {
  it("2e ou 3e de R1/R2 : accession ; 2e de R3 : accession", () => {
    for (const [equipe, rang] of [[3, 2], [3, 3], [4, 2], [5, 2]]) {
      const po = barragesDepuis(equipe, rang);
      expect(po.barrage?.type).toBe("accession");
      expect(po.barrage?.issue).toBeDefined();
      const tours = po.rencontres.filter(r => r.phase === "barrage");
      // éliminé au premier tour : il reste ; sinon un second tour contre une équipe du dessus, le dimanche
      expect(tours.length).toBe(po.barrage!.etape);
      if (tours.length === 2) expect(tours[1].date).toBe(po.datesBarrage![1]);
      expect(bilanInterclubs({ poules: [po] })[0].evolution).toBe(po.barrage!.issue === "monte" ? "montée" : "maintien");
    }
  });

  it("6e ou 7e de PN/R1 : maintien en un ou deux tours ; 6e de R2 : un seul tour ; 7e et 8e de R2 descendent", () => {
    for (const [equipe, rang] of [[2, 6], [2, 7], [3, 7]]) {
      const po = barragesDepuis(equipe, rang);
      expect(po.barrage?.type).toBe("maintien");
      expect(bilanInterclubs({ poules: [po] })[0].evolution).toBe(po.barrage!.issue === "descend" ? "descente" : "maintien");
    }
    const r2 = barragesDepuis(4, 6);
    expect(r2.barrage?.type).toBe("maintien");
    expect(r2.rencontres.filter(r => r.phase === "barrage")).toHaveLength(1);
    for (const rang of [7, 8]) {
      const po = barragesDepuis(4, rang);
      expect(po.barrage).toBeUndefined();
      expect(bilanInterclubs({ poules: [po] })[0].evolution).toBe("descente");
    }
  });

  it("4e ou 5e de PN, 4e de R1 : rien à jouer ; 1er de R2 monte directement", () => {
    for (const [equipe, rang] of [[2, 4], [2, 5], [3, 4]]) expect(barragesDepuis(equipe, rang).barrage).toBeUndefined();
    const premier = barragesDepuis(4, 1);
    expect(premier.barrage).toBeUndefined();
    expect(bilanInterclubs({ poules: [premier] })[0].evolution).toBe("montée");
  });

  it("5e de R3 : poule de 4 avec des champions départementaux ; le champion de PR1 aussi, pour monter", () => {
    const r3 = barragesDepuis(5, 5);
    expect(r3.barrage?.type).toBe("acces-r3");
    expect(r3.rencontres.filter(r => r.phase === "barrage")).toHaveLength(6);
    expect(r3.barrage?.issue).toBeDefined();
    expect(bilanInterclubs({ poules: [r3] })[0].evolution).toBe(r3.barrage!.issue === "descend" ? "descente" : "maintien");
    const pr1 = barragesDepuis(6, 1, { 6: "PR1" });
    expect(pr1.barrage?.type).toBe("acces-r3");
    expect(["monte", "reste"]).toContain(pr1.barrage?.issue);
  });

  it("PR2 : les deux premiers de la poule de montée montent, les deux derniers de la poule de maintien descendent", () => {
    const monte = barragesDepuis(6, 1), descend = barragesDepuis(6, 8);
    expect(monte.groupes!.montee).toContain("gab-6");
    expect(bilanInterclubs({ poules: [monte] })[0].evolution).toBe("montée");
    expect(descend.groupes!.maintien).toContain("gab-6");
    expect(bilanInterclubs({ poules: [descend] })[0].evolution).toBe("descente");
    // en phase 2, chaque équipe compte 6 rencontres : 2 contre celle qui l'accompagne, 4 contre l'autre poule
    expect(classementPoule(monte).every(l => l.joues === 6)).toBe(true);
  });
});

describe("règlements de fin de saison", () => {
  it("un point par match gagné, mixte en or exclu", () => {
    expect(pointsRencontre({ score: [6, 2] }, 0)).toBe(6);
    expect(pointsRencontre({ score: [6, 2] }, 1)).toBe(2);
    const or = { code: "MO" as const, joueurs: [[], []] as [string[], string[]], noms: [[], []] as [string[], string[]], cotes: [[], []] as [number[], number[]], sets: [], vainqueur: 0 as const };
    expect(pointsRencontre({ score: [5, 4], matchs: [or] }, 0)).toBe(4);
  });
});

describe("mixte en or et interclubs nationaux", () => {
  it("une rencontre de barrage à 4-4 se décide sur un mixte en or, avec des joueurs de la rencontre ; pas en phase de poule", () => {
    const h = creerHasard(3);
    const po = genererInterclubs(h).poules.find(x => x.equipeGab === 4)!;
    const adv = po.equipes.find(e => e.gab == null)!;
    const nous = composerEquipes(genererEffectif(creerHasard(5))).filter(m => m.equipe === 4);
    const [h1, h2] = nous.filter(m => m.genre === "homme"), [f1, f2] = nous.filter(m => m.genre === "femme");
    const [ah1, ah2] = adv.joueurs.filter(j => j.genre === "homme"), [af1, af2] = adv.joueurs.filter(j => j.genre === "femme");
    const m = (code: MatchIC["code"], a: string[], b: string[], v: 0 | 1): MatchIC => ({ code, joueurs: [a, b], noms: [a, b], cotes: [[], []], sets: [{ a: 15, b: 10 }, { a: 15, b: 10 }], vainqueur: v });
    const r: RencontreIC = {
      id: "x", date: "2027-05-08", journee: 0, phase: "barrage", domicile: "gab-4", exterieur: adv.id, jouee: true, score: [4, 4],
      matchs: [m("DX1", [h1.id, f1.id], [ah1.id, af1.id], 0), m("DX2", [h2.id, f2.id], [ah2.id, af2.id], 1), m("SH1", [h1.id], [ah1.id], 0), m("SH2", [h2.id], [ah2.id], 1),
        m("SD1", [f1.id], [af1.id], 0), m("SD2", [f2.id], [af2.id], 1), m("DH1", [h1.id, h2.id], [ah1.id, ah2.id], 0), m("DD1", [f1.id, f2.id], [af1.id, af2.id], 1)],
    };
    const fini = mixteEnOr(h, po, r, nous);
    const or = fini.matchs!.at(-1)!;
    expect(or.code).toBe("MO");
    expect(fini.score![0] + fini.score![1]).toBe(9);
    expect([h1.id, h2.id]).toContain(or.joueurs[0][0]);
    expect([f1.id, f2.id]).toContain(or.joueurs[0][1]);
    // au classement, le mixte en or ne compte pas
    expect(pointsRencontre(fini, 0) + pointsRencontre(fini, 1)).toBe(8);
    expect(mixteEnOr(h, po, { ...r, phase: undefined }, nous)).toEqual({ ...r, phase: undefined });
  });

  it("Top 12 : deux poules de 6, rencontres de 6 matchs, phase finale à quatre pour les deux premiers", () => {
    const h = creerHasard(12);
    let po = genererInterclubs(h, { 1: "Top 12" }).poules.find(x => x.equipeGab === 1)!;
    expect(po.equipes).toHaveLength(12);
    expect(po.codes).toHaveLength(6);
    const autres = po.equipes.filter(e => e.gab == null).map(e => e.id);
    po = forcerSaison(po, ["gab-1", ...autres]);
    const membres = composerEquipes(genererEffectif(creerHasard(5)));
    let ic: Interclubs = suiteDuCalendrier(h, { poules: [po] }, membres);
    for (let k = 0; k < 4; k++) {
      const dates = [...new Set(ic.poules[0].rencontres.filter(r => !r.jouee).map(r => r.date))].sort();
      if (!dates.length) break;
      ic = suiteDuCalendrier(h, jouerRencontres(h, ic, membres, dates[0]).interclubs, membres);
    }
    const fin = ic.poules[0];
    expect(["champion", "finaliste", "demi-finaliste"]).toContain(fin.finale?.issue);
    const finales = fin.rencontres.filter(r => r.phase === "finale");
    expect(finales.length).toBe(fin.finale!.issue === "demi-finaliste" ? 2 : 3);
    for (const r of finales) expect(r.matchs!.filter(x => x.code !== "MO")).toHaveLength(6);
  });
});

describe("réforme des ICN (2027-2028) et règles d'effectif", () => {
  it("N2 en 2026-2027 : les deux premiers montent en N1, le 3e joue la phase de classement, les 4e à 6e restent", () => {
    for (const rang of [1, 2]) {
      const po = barragesDepuis(1, rang);
      expect(po.barrage).toBeUndefined();
      expect(bilanInterclubs({ poules: [po] })[0].nouvelle).toBe("N1");
    }
    const troisieme = barragesDepuis(1, 3);
    expect(troisieme.barrage?.type).toBe("classement");
    // une poule de 6 (les 3e des six poules), chacun contre chacun : 15 rencontres sur le week-end
    expect(troisieme.rencontres.filter(r => r.phase === "barrage")).toHaveLength(15);
    expect(troisieme.rencontres.filter(r => r.phase === "barrage" && [r.domicile, r.exterieur].includes("gab-1"))).toHaveLength(5);
    expect(bilanInterclubs({ poules: [troisieme] })[0].nouvelle).toBe(troisieme.barrage!.issue === "monte" ? "N1" : "N2");
    for (const rang of [4, 5, 6]) {
      const po = barragesDepuis(1, rang);
      expect(po.barrage).toBeUndefined();
      expect(bilanInterclubs({ poules: [po] })[0]).toMatchObject({ nouvelle: "N2", evolution: "maintien" });
    }
  });

  it("le Top 12 devient l'Élite 1 ; ensuite le premier monte et le dernier descend (Élite 2 → Élite 1, N1 → Élite 2)", () => {
    const ic = genererInterclubs(creerHasard(9), { 1: "Top 12", 2: "Élite 2" }, 1);
    expect(ic.poules[0].division).toBe("Élite 1");
    expect(ic.poules[0].codes).toHaveLength(6);
    expect(ic.poules[0].datesBarrage).toBeUndefined();
    const premierN1 = barragesDepuis(1, 1, { 1: "N1" });
    // en 2026-2027, le premier de N1 joue les barrages Top 12/N1, le 2e la phase de classement, les 3e à 6e restent
    expect(premierN1.barrage?.type).toBe("top12-n1");
    expect(["Élite 1", "Élite 2"]).toContain(bilanInterclubs({ poules: [premierN1] })[0].nouvelle);
    const deuxiemeN1 = barragesDepuis(1, 2, { 1: "N1" });
    expect(deuxiemeN1.barrage?.type).toBe("classement");
    expect(bilanInterclubs({ poules: [deuxiemeN1] })[0].nouvelle).toBe(deuxiemeN1.barrage!.issue === "monte" ? "Élite 2" : "N1");
    expect(bilanInterclubs({ poules: [barragesDepuis(1, 6, { 1: "N1" })] })[0].nouvelle).toBe("N1");
    // N3 : les 5e et 6e descendent
    expect(bilanInterclubs({ poules: [barragesDepuis(1, 5, { 1: "N3" })] })[0].nouvelle).toBe("PN");
  });

  it("divisions élites et N1 : la moitié au moins des alignés sont JIFF", () => {
    const j = (id: string, jiff: boolean, c: number) => ({ id, jiff, cotes: { simple: c, double: c, mixte: c } });
    const gardes = limiterNonJiff([j("a", true, 1000), j("b", false, 1500), j("c", false, 1400), j("d", false, 1300)]);
    expect(gardes.map(x => x.id)).toEqual(["a", "b"]);
  });
});

describe("équipes réelles des clubs de la région", () => {
  it("en régionale et départementale, la plupart des adversaires sont de vrais clubs, jamais deux fois les mêmes joueurs", () => {
    const ic = genererInterclubs(creerHasard(11));
    const regionales = ic.poules.filter(po => ["R1", "R2", "R3", "PN", "PR1", "PR2"].includes(po.division));
    const adverses = regionales.flatMap(po => po.equipes.filter(e => e.gab == null && e.groupe !== "1B"));
    const reelles = adverses.filter(e => e.joueurs.every(j => profilRegional(j.nom)));
    expect(reelles.length / adverses.length).toBeGreaterThan(0.5);
    const noms = reelles.flatMap(e => e.joueurs.map(j => j.nom));
    expect(new Set(noms).size).toBe(noms.length);
    // en départementale, des clubs de l'Isère
    // en nationale, la moitié de la poule au plus vient de vrais clubs de la ligue
    const n2 = ic.poules.find(po => po.division === "N2")!;
    expect(n2.equipes.filter(e => e.gab == null && e.joueurs.every(j => profilRegional(j.nom))).length).toBeLessThanOrEqual(3);
    const pr = ic.poules.find(po => po.division.startsWith("PR"))!;
    expect(pr.equipes.filter(e => e.gab == null && e.joueurs.every(j => profilRegional(j.nom))).every(e => e.sigle.endsWith("38"))).toBe(true);
  });
});
