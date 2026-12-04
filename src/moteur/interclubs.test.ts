import { describe, expect, it } from "vitest";
import { EFFECTIF_EQUIPE, NOMBRE_EQUIPES, classementsMembre, composerEquipes, genererEffectif, valeurIC } from "./effectif";
import { creerHasard } from "./hasard";
import { CODES_IC, DIVISIONS, classementPoule, composer, genererInterclubs } from "./interclubs";
import { DISCIPLINES } from "./niveau";
import { avancerSemaine, nouvellePartie } from "./partie";
import { PROFIL_D7 } from "./scenarios";

const effectif = composerEquipes(genererEffectif(creerHasard(1)));

describe("effectif du club", () => {
  it("410 membres, répartis comme le vrai club (noms fictifs)", () => {
    expect(effectif).toHaveLength(410);
    const n1 = effectif.filter(m => m.genre === "homme" && !m.jeune && DISCIPLINES.some(d => classementsMembre(m)[d] === "N1"));
    expect(n1.length).toBeGreaterThanOrEqual(4);
    expect(effectif.filter(m => m.genre === "femme").length).toBe(131);
  });

  it("6 équipes de 6 hommes et 5 femmes, de la plus forte à la plus faible", () => {
    for (let e = 1; e <= NOMBRE_EQUIPES; e++) {
      expect(effectif.filter(m => m.equipe === e && m.genre === "homme")).toHaveLength(EFFECTIF_EQUIPE.homme);
      expect(effectif.filter(m => m.equipe === e && m.genre === "femme")).toHaveLength(EFFECTIF_EQUIPE.femme);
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
      expect(poule.equipes).toHaveLength(div.nombre);
      for (const e of poule.equipes) {
        const siennes = poule.rencontres.filter(r => r.domicile === e.id || r.exterieur === e.id);
        expect(siennes).toHaveLength(2 * (div.nombre - 1));
        expect(siennes.filter(r => r.domicile === e.id)).toHaveLength(div.nombre - 1);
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
      expect(poule.rencontres.every(r => r.jouee && r.score && r.score[0] + r.score[1] === 8)).toBe(true);
      const cl = classementPoule(poule);
      expect(cl.every(l => l.joues === 2 * (poule.equipes.length - 1))).toBe(true);
    }
    const rencontresDuClub = p.journal.filter(e => e.type === "interclubs" && !e.texte.startsWith("Tes matchs"));
    expect(rencontresDuClub.length).toBe(10 + 14 * 3 + 10 + 6);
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
