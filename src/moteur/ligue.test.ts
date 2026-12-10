import { describe, expect, it } from "vitest";
import { bilanPassage, classementPartiel, classementSimule, classementsLigue, codeGab, equipeAuRang, FORMAT_LIGUE, ligueInitiale, ligueSuivante, numeroGab, rangCommun, DIVISIONS_LIGUE, type Ligue } from "./ligue";

describe("la ligue régionale", () => {
  const ligue = ligueInitiale(1)!;

  it("2026-2027 : les vraies poules (2 de PN, 2 de R1, 2 de R2, 4 de R3), avec les équipes du GAB", () => {
    for (const d of DIVISIONS_LIGUE) {
      expect(ligue.divisions[d]).toHaveLength(FORMAT_LIGUE[d].poules);
      for (const p of ligue.divisions[d]) expect(p).toHaveLength(FORMAT_LIGUE[d].taille);
    }
    expect(ligue.divisions.R1.flat().some(e => e.code === codeGab(3))).toBe(true);
  });

  it("un classement simulé : toutes les équipes, toujours le même pour une même partie", () => {
    const p = ligue.divisions.R2[0];
    expect(classementSimule(p, 0, 1)).toHaveLength(p.length);
    expect(classementSimule(p, 0, 1).map(e => e.code)).toEqual(classementSimule(p, 0, 1).map(e => e.code));
  });

  it("fin de saison : le premier monte, le dernier descend, les équipes du GAB suivent leur bilan ; chaque division garde son format", () => {
    const classements = classementsLigue(ligue, 1, () => null);
    const premierR1 = classements.R1.map(p => p[0]).find(e => numeroGab(e.code) == null)!;
    const dernierR1 = classements.R1.map(p => p.at(-1)!).find(e => numeroGab(e.code) == null)!;
    const suivante = ligueSuivante(ligue, classements, { 2: "N3", 3: "PN", 4: "R1", 5: "R2" }, 1);
    expect(suivante.saison).toBe(1);
    for (const d of DIVISIONS_LIGUE) for (const p of suivante.divisions[d]) expect(p).toHaveLength(FORMAT_LIGUE[d].taille);
    expect(suivante.divisions.PN.flat().some(e => e.code === premierR1.code)).toBe(true);
    expect(suivante.divisions.R2.flat().some(e => e.code === dernierR1.code)).toBe(true);
    expect(suivante.divisions.PN.flat().some(e => e.code === codeGab(3))).toBe(true);
    expect(DIVISIONS_LIGUE.some(d => suivante.divisions[d].flat().some(e => e.code === codeGab(2)))).toBe(false);
    // aucune équipe deux fois
    const codes = DIVISIONS_LIGUE.flatMap(d => suivante.divisions[d].flat().map(e => e.code));
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("un adversaire de barrage réel : l'équipe à ce rang dans l'autre poule de la division", () => {
    const classements = classementsLigue(ligue, 1, () => null);
    const e = equipeAuRang(classements, "R1", 3, codeGab(3), "k")!;
    const autre = classements.R1.find(p => !p.some(x => x.code === codeGab(3)))!;
    expect(autre[2].code).toBe(e.code);
    expect(equipeAuRang(classements, "D9", 1, null, "k")).toBeNull();
    expect(equipeAuRang(classements, "N1", 1, null, "k")).not.toBeNull();
  });
});

describe("la ligue nationale (ICN)", () => {
  const ligue = ligueInitiale(1)!;

  it("2026-2027 : les vraies poules nationales (2 de Top 12, 2 de N1, 6 de N2, 12 de N3), le GAB 1 en N2", () => {
    expect(ligue.divisions["Top 12"]).toHaveLength(2);
    expect(ligue.divisions.N1).toHaveLength(2);
    expect(ligue.divisions.N2).toHaveLength(6);
    expect(ligue.divisions.N3).toHaveLength(12);
    expect(ligue.divisions.N2.flat().some(e => e.code === codeGab(1))).toBe(true);
  });

  it("passage aux ICN 2027-2028 : Élite 1 et Élite 2 ; le GAB 2 monté de PN rejoint une poule de N3 proche de chez lui", () => {
    const classements = classementsLigue(ligue, 1, () => null);
    const suivante = ligueSuivante(ligue, classements, { 1: "N2", 2: "N3", 3: "R1", 4: "R2", 5: "R3" }, 1);
    expect(suivante.divisions["Élite 1"].flat()).toHaveLength(6);
    expect(suivante.divisions["Élite 2"].flat().length).toBeGreaterThanOrEqual(6);
    expect(suivante.divisions["Top 12"]).toBeUndefined();
    const pouleGab2 = suivante.divisions.N3.find(p => p.some(e => e.code === codeGab(2)))!;
    // les montants des autres régions ne sont pas connus : le jeu complète la poule ; celles qu'on connaît sont proches
    expect(pouleGab2.length).toBeGreaterThanOrEqual(2);
    // une poule de la moitié sud-est de la France : la plupart des équipes de départements voisins
    const sudEst = new Set(["01", "03", "04", "05", "06", "07", "13", "15", "21", "25", "26", "30", "34", "38", "39", "42", "43", "48", "63", "69", "71", "73", "74", "83", "84", "2A", "2B"]);
    expect(pouleGab2.filter(e => sudEst.has(e.code.split("-")[0])).length).toBeGreaterThanOrEqual(pouleGab2.length - 1);
    // les derniers de N3 hors de la région ne descendent pas en Pré-Nationale AURA
    expect(suivante.divisions.PN.flat().every(e => ["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"].includes(e.code.split("-")[0]))).toBe(true);
  });
});

describe("le comité de l'Isère dans la ligue", () => {
  const ligue = ligueInitiale(1)!;

  it("2026-2027 : PR1 et PR2 (deux poules de 4), D1 (trois groupes), le GAB 6 en PR2", () => {
    expect(ligue.divisions.PR1.map(p => p.length)).toEqual([4, 4]);
    expect(ligue.divisions.PR2.map(p => p.length)).toEqual([4, 4]);
    expect(ligue.divisions.D1).toHaveLength(3);
    expect(ligue.divisions.PR2.flat().some(e => e.code === codeGab(6))).toBe(true);
  });

  it("fin de saison : seules des équipes de l'Isère en Pré-Régionale ; le GAB 6 monté en PR1 y trouve deux poules de 4", () => {
    const suivante = ligueSuivante(ligue, classementsLigue(ligue, 1, () => null), { 6: "PR1" }, 1);
    for (const d of ["PR1", "PR2", "D1"]) expect(suivante.divisions[d].flat().every(e => e.code.startsWith("38-"))).toBe(true);
    expect(suivante.divisions.PR1.map(p => p.length)).toEqual([4, 4]);
    expect(suivante.divisions.PR1.flat().some(e => e.code === codeGab(6))).toBe(true);
  });
});

describe("montées et descentes : jamais deux divisions d'un coup", () => {
  it("chaque équipe de la saison suivante vient de sa division ou d'une division voisine ; les compléments seulement en R3 et en D1", () => {
    const ligue = ligueInitiale(2)!;
    const suivante = ligueSuivante(ligue, classementsLigue(ligue, 2, () => null), { 1: "N2", 2: "N3", 3: "PN", 4: "R1", 5: "R2", 6: "PR2" }, 2);
    const ordreAvant = ["Top 12", "N1", "N2", "N3", "PN", "R1", "R2", "R3", "PR1", "PR2", "D1"];
    const ordreApres = ["Élite 1", "Élite 2", "N1", "N2", "N3", "PN", "R1", "R2", "R3", "PR1", "PR2", "D1"];
    // le rang d'une division dans l'échelle commune (Top 12 au niveau de l'Élite 1, N1 sous l'Élite 2)
    const rang = (d: string, apres: boolean) => (apres ? ordreApres.indexOf(d) : d === "Top 12" ? 0 : ordreAvant.indexOf(d) + 1);
    const ou = new Map(Object.entries(ligue.divisions).flatMap(([d, ps]) => ps.flat().map(e => [e.code, d] as const)));
    for (const d of ["PN", "R1", "R2", "R3", "PR1", "PR2", "D1"]) {
      for (const e of suivante.divisions[d].flat()) {
        const avant = ou.get(e.code);
        // un complément : en R3, un champion d'un autre comité (hors de l'Isère) ; en D1, une équipe de l'Isère
        if (!avant) {
          expect(["R3", "D1"]).toContain(d);
          expect(e.code.startsWith("38-")).toBe(d === "D1");
          continue;
        }
        expect(Math.abs(rang(avant, false) - rang(d, true))).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("passage d'une saison à l'autre : listing avant et après", () => {
  const ligue0 = ligueInitiale(3)!;
  const gab = { 1: "N2", 2: "N3", 3: "PN", 4: "R1", 5: "R2", 6: "PR2" };
  const ligue1 = ligueSuivante(ligue0, classementsLigue(ligue0, 3, () => null), gab, 3);
  const ligue2 = ligueSuivante(ligue1, classementsLigue(ligue1, 3, () => null), gab, 3);
  const passages: [string, Ligue, Ligue][] = [["2026 → 2027", ligue0, ligue1], ["2027 → 2028", ligue1, ligue2]];
  const listing = (l: Ligue) => new Map(Object.entries(l.divisions).flatMap(([d, ps]) => ps.flat().map(e => [e.code, { d, e }] as const)));
  const AURA = ["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"];

  it.each(passages)("%s : aucune équipe en double, et chaque sortie de la ligue a une raison", (_, avant, apres) => {
    const codes = Object.values(apres.divisions).flat(2).map(e => e.code);
    expect(new Set(codes).size).toBe(codes.length);
    const ap = listing(apres);
    for (const [code, { d }] of listing(avant)) {
      if (ap.has(code)) continue;
      // on ne quitte la ligue que par le bas de la nationale (hors de la région), le bas de la R3 (hors de l'Isère) ou le bas de la D1
      const dep = code.split("-")[0];
      const raison = (d === "N3" && !AURA.includes(dep)) || (d === "R3" && dep !== "38") || d === "D1";
      expect(raison, `${code} sort de la ligue depuis ${d}`).toBe(true);
    }
  });

  it.each(passages)("%s : les comptes de chaque division sont cohérents (restent + montent + descendent + sortent, restent + arrivent)", (_, avant, apres) => {
    const formats: Record<string, number> = { PN: 16, R1: 16, R2: 16, R3: 24, PR1: 8, PR2: 8, D1: 18 };
    for (const b of bilanPassage(avant, apres)) {
      expect(b.restent + b.montent + b.descendent + b.sortent, b.division).toBe(b.avant);
      // une division qui existe avant et après (le Top 12 devient l'Élite 1 : pas de « restent » côté Élite 1)
      if (formats[b.division]) {
        expect(b.restent + b.arrivent, b.division).toBe(b.apres);
        expect(b.apres, b.division).toBe(formats[b.division]);
        // le comité n'est pas aspiré vers le haut : la plupart de ses équipes restent ou descendent
        if (["PR1", "PR2"].includes(b.division)) expect(b.montent, b.division).toBeLessThanOrEqual(3);
      }
    }
    // les divisions régionales font bien monter et descendre du monde
    const r1 = bilanPassage(avant, apres).find(b => b.division === "R1")!;
    expect(r1.montent).toBeGreaterThan(0);
    expect(r1.descendent).toBeGreaterThan(0);
  });

  it.each([["2026", ligue0], ["2027", ligue1], ["2028", ligue2]] as [string, Ligue][])("%s : une équipe 1 d'un club n'est jamais sous son équipe 2", (_, l) => {
    const parClub = new Map<string, { numero: number; rang: number }[]>();
    for (const [d, ps] of Object.entries(l.divisions)) for (const e of ps.flat()) {
      if (!e.club || e.club === "GAB38" || e.numero == null) continue;
      parClub.set(e.club, [...(parClub.get(e.club) ?? []), { numero: e.numero, rang: rangCommun(d) }]);
    }
    for (const [club, equipes] of parClub) {
      const tri = [...equipes].sort((a, b) => a.numero - b.numero);
      for (let i = 1; i < tri.length; i++) expect(tri[i].rang, `${club} ${tri[i].numero}`).toBeGreaterThanOrEqual(tri[i - 1].rang);
    }
  });
});

describe("hiérarchie des équipes d'un club sur plusieurs parties", () => {
  it("sur six graines et deux passages, une équipe n'est jamais au-dessus de l'équipe de numéro inférieur de son club", () => {
    const gab = { 1: "N2", 2: "N3", 3: "PN", 4: "R1", 5: "R2", 6: "PR2" };
    for (const g of [1, 2, 3, 4, 5, 6]) {
      let l = ligueInitiale(g)!;
      for (let s = 0; s < 2; s++) {
        l = ligueSuivante(l, classementsLigue(l, g, () => null), gab, g);
        const parClub = new Map<string, { numero: number; rang: number }[]>();
        for (const [d, ps] of Object.entries(l.divisions)) for (const e of ps.flat()) {
          if (!e.club || e.club === "GAB38" || e.numero == null) continue;
          parClub.set(e.club, [...(parClub.get(e.club) ?? []), { numero: e.numero, rang: rangCommun(d) }]);
        }
        for (const [club, equipes] of parClub) {
          const tri = [...equipes].sort((a, b) => a.numero - b.numero);
          for (let i = 1; i < tri.length; i++) expect(tri[i].rang, `graine ${g}, saison ${s + 1}, ${club} ${tri[i].numero}`).toBeGreaterThanOrEqual(tri[i - 1].rang);
        }
        const codes = Object.values(l.divisions).flat(2).map(e => e.code);
        expect(new Set(codes).size).toBe(codes.length);
      }
    }
  });
});

describe("la ligue vue du joueur", () => {
  it("classement partiel : personne n'a joué au départ ; complet, il donne le classement de fin de saison", () => {
    const l = ligueInitiale(4)!;
    const poule = l.divisions.R2[0];
    expect(classementPartiel(poule, l.saison, 4, [], 0).every(x => x.joues === 0)).toBe(true);
    const complet = classementPartiel(poule, l.saison, 4, [], 1);
    expect(complet.every(x => x.joues === 2 * (poule.length - 1))).toBe(true);
    expect(complet.map(x => x.equipe.code)).toEqual(classementSimule(poule, l.saison, 4).map(e => e.code));
  });
});
