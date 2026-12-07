import { describe, expect, it } from "vitest";
import { attributsUniformes, type Attributs } from "./attributs";
import { CLASSEMENTS } from "./classements";
import { ETAT_FORME_REPOS, avancerJour } from "./forme";
import { creerHasard } from "./hasard";
import { coteDeNote } from "./niveau";
import { PROFIL_D7 } from "./scenarios";
import { composerTableau, libelleTete, nombreDeTableaux, nombrePoules, simulerTableau, verifierFormat, type ConfigTableau, type JoueurInscrit, type ResultatTournoi } from "./tournoi";

const SIMPLE_D7_D8: ConfigTableau = {
  nom: "Simple D7/D8", discipline: "simple", genre: "homme", series: ["D7", "D8"],
  inscrits: 12, format: "poules", competition: "tournoi", jours: 2,
};

/** forme d'un compétiteur régulier : ~2 séances et une compétition par semaine depuis 2 mois */
const FORME_REGULIERE = (() => {
  let e = ETAT_FORME_REPOS;
  for (let j = 0; j < 60; j++) e = avancerJour(e, j % 7 === 1 || j % 7 === 3 ? 600 : j % 7 === 5 ? 500 : 0);
  return e;
})();

const joueur = (attributs: Attributs, cote = 1450): JoueurInscrit =>
  ({ nom: "Moi", attributs, genre: "homme", forme: FORME_REGULIERE, cote });

const plusieurs = (n: number, cfg: ConfigTableau, j: JoueurInscrit): ResultatTournoi[] =>
  Array.from({ length: n }, (_, i) => simulerTableau(creerHasard(1000 + i), cfg, j));

describe("formats autorisés (annexe 03.01.A12)", () => {
  it("répartition en poules selon le nombre d'inscrits", () => {
    const tailles = (n: number) => {
      const p = nombrePoules(n);
      return Array.from({ length: p }, (_, i) => Math.floor(n / p) + (i < n % p ? 1 : 0));
    };
    expect(tailles(5)).toEqual([5]);
    expect(tailles(6)).toEqual([3, 3]);
    expect(tailles(7)).toEqual([4, 3]);
    expect(tailles(9)).toEqual([3, 3, 3]);
    expect(tailles(10)).toEqual([4, 3, 3]);
    expect(tailles(11)).toEqual([4, 4, 3]);
    expect(tailles(12)).toEqual([4, 4, 4]);
  });

  it("formats refusés : élimination sous 8, poule unique au-delà de 7, poules à partir de 33", () => {
    expect(() => verifierFormat("elimination", 7)).toThrow();
    expect(() => verifierFormat("elimination", 8)).not.toThrow();
    expect(() => verifierFormat("poule-unique", 8)).toThrow();
    expect(() => verifierFormat("poules", 33)).toThrow();
    expect(() => verifierFormat("poules", 32)).not.toThrow();
  });

  it("poule unique : tout le monde se rencontre, le premier gagne le tableau", () => {
    const r = simulerTableau(creerHasard(4), { ...SIMPLE_D7_D8, inscrits: 6, format: "poule-unique" }, joueur(PROFIL_D7));
    expect(r.poules).toHaveLength(1);
    expect(r.matchs).toHaveLength(15);
  });
});

describe("composition des tableaux", () => {
  it("un tableau ne mélange pas des niveaux trop éloignés : on scinde, sans descendre sous 8 inscrits", () => {
    // 32 paires de D9 à N2 : plusieurs tableaux
    const cotes = Array.from({ length: 32 }, (_, i) => 3100 - i * 70);
    expect(nombreDeTableaux(cotes)).toBe(4);
    // 15 inscrits très hétérogènes : on ne descend pas sous 8 par tableau
    expect(nombreDeTableaux(Array.from({ length: 15 }, (_, i) => 3100 - i * 150))).toBe(1);
    // un plateau homogène reste groupé
    expect(nombreDeTableaux(Array.from({ length: 24 }, (_, i) => 1500 - i * 10))).toBe(2);
  });

  it("dans un vrai tournoi D9 à N1, le joueur D7 n'affronte pas de N2", () => {
    for (let g = 0; g < 30; g++) {
      const t = composerTableau(creerHasard(g), "simple", "homme", ["D9", "D8", "D7", "R6", "R5", "R4", "N3", "N2", "N1"], 50, [1450]);
      expect(Math.max(...t.adversaires.map(x => x.cotes[0]))).toBeLessThan(1450 + 600);
      // un tableau resserré peut descendre à une poule de 4 pour ne pas mélanger les niveaux
      expect(t.adversaires.length + 1).toBeGreaterThanOrEqual(4);
    }
  });

  it("un tableau ne mélange pas plus de trois classements voisins (pas de « R4/P10 »)", () => {
    const etendue = (nom: string) => { const [bas, haut = bas] = nom.split("/"); return CLASSEMENTS.indexOf(haut as never) - CLASSEMENTS.indexOf(bas as never); };
    for (let g = 0; g < 40; g++) {
      // en haut de l'échelle, les quelques N peuvent finir dans un même tableau ouvert (R4/N1) : seul le bas est vérifié
      for (const [d, cotes] of [["double", [700, 900]], ["mixte", [1300, 1500]], ["simple", [1500]]] as const) {
        const t = composerTableau(creerHasard(g), d, "homme", ["D9", "D8", "D7", "R6", "R5", "R4", "N3", "N2", "N1"], 34 + (g % 10), [...cotes]);
        expect(etendue(t.nom), `${d} : tableau ${t.nom}`).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("déroulé d'un tableau", () => {
  it("même graine, même tournoi", () => {
    const a = simulerTableau(creerHasard(7), SIMPLE_D7_D8, joueur(PROFIL_D7));
    const b = simulerTableau(creerHasard(7), SIMPLE_D7_D8, joueur(PROFIL_D7));
    expect(a).toEqual(b);
  });

  it("12 inscrits : 3 poules de 4, chacun joue les 3 autres, puis 6 sortants en élimination directe", () => {
    const r = simulerTableau(creerHasard(3), SIMPLE_D7_D8, joueur(PROFIL_D7));
    expect(r.poules.map(p => p.length)).toEqual([4, 4, 4]);
    const enPoule = r.matchs.filter(m => m.tour.startsWith("poule"));
    expect(enPoule).toHaveLength(3 * 6);
    // 6 sortants dans un tableau de 8 : 2 exemptés, puis quarts (2 matchs), demies, finale
    expect(r.matchs.filter(m => m.tour === "quart de finale")).toHaveLength(2);
    expect(r.matchs.filter(m => m.tour === "demi-finale")).toHaveLength(2);
    expect(r.matchs.filter(m => m.tour === "finale")).toHaveLength(1);
  });

  it("têtes de série : le vainqueur de chaque poule reprend celle de sa poule ; affichage 1, 2, 3/4, rien pour un groupe incomplet", () => {
    for (let g = 0; g < 8; g++) {
      const r = simulerTableau(creerHasard(40 + g), SIMPLE_D7_D8, joueur(PROFIL_D7));
      r.poules.forEach(poule => {
        const tete = poule.find(x => x.tete)!.tete;
        const avecTete = poule.filter(x => x.teteTableau);
        // un seul joueur de la poule la porte au tableau final : le premier, que ce soit la tête de série ou non
        expect(avecTete).toHaveLength(1);
        expect(avecTete[0].teteTableau).toBe(tete);
      });
    }
    expect([1, 2, 3, 4].map(n => libelleTete(n, 4))).toEqual(["1", "2", "3/4", "3/4"]);
    expect([1, 2, 3].map(n => libelleTete(n, 3))).toEqual(["1", "2", ""]);
    expect([5, 8].map(n => libelleTete(n, 8))).toEqual(["5/8", "5/8"]);
    expect(libelleTete(5, 6)).toBe("");
  });

  it("les poules se jouent tour par tour : personne ne joue deux fois dans le même tour", () => {
    const r = simulerTableau(creerHasard(12), { ...SIMPLE_D7_D8, inscrits: 11 }, joueur(PROFIL_D7));
    const enPoule = r.matchs.filter(m => m.ronde != null);
    for (const tour of new Set(enPoule.map(m => `${m.tour}|${m.ronde}`))) {
      const ids = enPoule.filter(m => `${m.tour}|${m.ronde}` === tour).flatMap(m => [m.a.id, m.b.id]);
      expect(new Set(ids).size).toBe(ids.length);
    }
    // les tours avancent au même rythme dans toutes les poules
    const rondes = enPoule.map(m => m.ronde!);
    expect(rondes).toEqual([...rondes].sort((x, y) => x - y));
    // chaque inscrit a un club, les mieux classés sont têtes de série
    expect(r.participants.every(x => x.clubs.length === x.noms.length)).toBe(true);
    expect(r.participants.filter(x => x.tete).length).toBe(r.poules.length);
  });

  it("jamais deux joueurs d'une même poule au premier tour de la sortie de poule", () => {
    for (let s = 0; s < 50; s++) {
      const r = simulerTableau(creerHasard(s), { ...SIMPLE_D7_D8, inscrits: 16 }, joueur(PROFIL_D7));
      const pouleDe = new Map(r.poules.flatMap((p, i) => p.map(x => [x.id, i] as const)));
      for (const m of r.matchs.filter(m => m.tour === "quart de finale"))
        expect(pouleDe.get(m.a.id)).not.toBe(pouleDe.get(m.b.id));
    }
  });

  it("scores valides : sets en 15 points (2 points d'écart, point décisif à 20-20), 2 ou 3 sets, vainqueur cohérent", () => {
    for (const r of plusieurs(20, SIMPLE_D7_D8, joueur(PROFIL_D7))) for (const m of r.matchs) {
      expect(m.sets.length).toBeGreaterThanOrEqual(2);
      expect(m.sets.length).toBeLessThanOrEqual(3);
      for (const s of m.sets) {
        const g = Math.max(s.a, s.b), p = Math.min(s.a, s.b);
        // 15 points, 2 points d'écart à partir de 14-14, point décisif à 20-20
        expect(g === 15 && p <= 13 || g - p === 2 && g > 15 && g <= 21 || g === 21 && p === 20).toBe(true);
      }
      const setsA = m.sets.filter(s => s.a > s.b).length;
      expect(m.vainqueur).toBe(setsA === 2 ? "a" : "b");
    }
  });

  it("les points de cote du tournoi sont la somme des matchs du joueur, appliqués sur la cote d'avant", () => {
    const r = simulerTableau(creerHasard(11), SIMPLE_D7_D8, joueur(PROFIL_D7));
    const mesMatchs = r.matchs.filter(m => m.a.joueur || m.b.joueur);
    expect(mesMatchs.length).toBe(r.victoires + r.defaites);
    expect(r.pointsCote).toBe(mesMatchs.reduce((s, m) => s + m.pointsJoueur!, 0));
    expect(r.coteApres).toBe(r.coteAvant + r.pointsCote);
  });

  it("la forme du joueur baisse au fil des matchs de la journée, moins vite avec une bonne récupération", () => {
    const formes = (recup: number) => simulerTableau(creerHasard(5), SIMPLE_D7_D8, joueur({ ...PROFIL_D7, recuperation: recup }))
      .matchs.filter(m => m.formeJoueur != null && m.jour === 0).map(m => m.formeJoueur!);
    const normal = formes(52), recupere = formes(85);
    expect(normal[2]).toBeLessThan(normal[0]);
    expect(recupere[2]).toBeGreaterThan(normal[2]);
  });

  it("deux jours : la charge est comptée jour par jour", () => {
    const r = simulerTableau(creerHasard(2), SIMPLE_D7_D8, joueur(attributsUniformes(65)));
    expect(r.chargesParJour).toHaveLength(2);
    expect(r.chargesParJour[0]).toBeGreaterThan(0);
  });
});

describe("équilibre", () => {
  const stades = (rs: ResultatTournoi[]) => rs.map(r => r.stade);
  const part = (rs: ResultatTournoi[], f: (r: ResultatTournoi) => boolean) => rs.filter(f).length / rs.length;

  it("un joueur bien au-dessus du tableau (niveau N3) le gagne presque toujours", () => {
    const fort = joueur(attributsUniformes(68), 1450);
    expect(part(plusieurs(100, SIMPLE_D7_D8, fort), r => r.stade === "vainqueur")).toBeGreaterThan(0.8);
  });

  it("un joueur bien en dessous (niveau D9) sort presque toujours en poule", () => {
    const faible = joueur(attributsUniformes(44), 1450);
    expect(part(plusieurs(100, SIMPLE_D7_D8, faible), r => r.stade === "poule")).toBeGreaterThan(0.8);
  });

  it("le D7 de départ dans un tableau D7/D8 : il sort de poule une fois sur deux environ, gagne parfois", () => {
    const rs = plusieurs(200, SIMPLE_D7_D8, joueur(PROFIL_D7, Math.round(coteDeNote(52.7, "homme", "simple"))));
    const sortie = part(rs, r => r.stade !== "poule");
    expect(sortie).toBeGreaterThan(0.3);
    expect(sortie).toBeLessThan(0.8);
    expect(stades(rs)).toContain("vainqueur");
  });

  it("un joueur sous-coté gagne des points en moyenne, un sur-coté en perd", () => {
    const moyennePoints = (rs: ResultatTournoi[]) => rs.reduce((s, r) => s + r.pointsCote, 0) / rs.length;
    const niveauR6 = attributsUniformes(56.5);
    expect(moyennePoints(plusieurs(100, SIMPLE_D7_D8, joueur(niveauR6, 1250)))).toBeGreaterThan(20);
    expect(moyennePoints(plusieurs(100, SIMPLE_D7_D8, joueur(attributsUniformes(49), 1700)))).toBeLessThan(-10);
  });

  it("double : paire avec partenaire, les points se répartissent dans la paire", () => {
    const cfg: ConfigTableau = { ...SIMPLE_D7_D8, nom: "Double D7/D8", discipline: "double" };
    const j: JoueurInscrit = { ...joueur(PROFIL_D7), partenaire: { nom: "Partenaire", cote: 1400, niveau: 1450 } };
    const r = simulerTableau(creerHasard(9), cfg, j);
    expect(r.participants.every(p => p.noms.length === 2)).toBe(true);
    expect(r.matchs.filter(m => m.pointsJoueur != null).length).toBe(r.victoires + r.defaites);
  });
});

describe("circuit jeunes : des clubs du territoire", () => {
  it("un TDJ ne réunit que des clubs du département, un TRJ ceux de la ligue", async () => {
    const { composerTableau, DEPARTEMENTS_AURA } = await import("./tournoi");
    for (let g = 1; g <= 20; g++) {
      const tdj = composerTableau(creerHasard(g), "double", "homme", ["P12", "D9", "D7", "R5"], 12, [1200, 1200], undefined, [], undefined, 20, ["38"]);
      expect(tdj.adversaires.flatMap(a => a.clubs ?? []).every(c => c.endsWith("38"))).toBe(true);
      const trj = composerTableau(creerHasard(g), "simple", "homme", ["D7", "R5"], 8, [1400], undefined, [], undefined, 80, DEPARTEMENTS_AURA);
      expect(trj.adversaires.flatMap(a => a.clubs ?? []).every(c => DEPARTEMENTS_AURA.some(d => c.endsWith(d)))).toBe(true);
    }
  });
});
