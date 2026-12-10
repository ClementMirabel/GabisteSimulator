import { describe, expect, it } from "vitest";
import { cerclesRegionaux, groupesDAmis, louvain, TAILLE_MAX, type Graphe } from "./reseau";
import { creerHasard } from "./hasard";
import { equipeReelle } from "./equipes";
import { PROFILS_REGIONAUX } from "./regional";
import { jourSemaine, plusJours } from "./calendrier";
import type { MembreClub } from "./effectif";
import { ID_JOUEUR } from "./interclubs";
import { AFFINITE_CERCLE, PART_AMIS_D_AMIS, avancerJourAuto, cerclesDe, equipesDuClub, gainsDesAmis, lieuDuClub, parDistance, participantsVerreIC, VERRE_IC, incarnerMembre, membresIncarnables, nouvellePartie, refusDuMembre, repondre, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { venusAuVerre } from "./social";

/** un graphe fictif à partir d'arêtes pondérées */
const graphe = (aretes: [string, string, number][], isoles: string[] = []): Graphe => {
  const g: Graphe = new Map(isoles.map(x => [x, new Map()]));
  for (const [a, b, w] of aretes) {
    if (!g.has(a)) g.set(a, new Map());
    if (!g.has(b)) g.set(b, new Map());
    g.get(a)!.set(b, w); g.get(b)!.set(a, w);
  }
  return g;
};
const clique = (ids: string[], w: number): [string, string, number][] => ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b, w] as [string, string, number]));

describe("réseau social : groupes d'amis", () => {
  it("deux bandes reliées par un lien faible forment deux groupes ; un isolé n'en forme aucun", () => {
    const g = graphe([...clique(["a1", "a2", "a3", "a4"], 3), ...clique(["b1", "b2", "b3", "b4"], 3), ["a1", "b1", 0.3]], ["seul"]);
    const com = louvain(g, 1, 1);
    expect(new Set(["a1", "a2", "a3", "a4"].map(x => com.get(x))).size).toBe(1);
    expect(com.get("a1")).not.toBe(com.get("b1"));
    const groupes = groupesDAmis(g, 1);
    expect(groupes).toHaveLength(2);
    expect(groupes.flatMap(x => x.membres)).not.toContain("seul");
  });

  it("une grande communauté est redécoupée sous la taille maximale ; une paire n'est pas un groupe", () => {
    const bandes = [0, 1, 2].map(k => Array.from({ length: 6 }, (_, i) => `m${k}-${i}`));
    const g = graphe([...bandes.flatMap(b => clique(b, 2)), ["m0-0", "m1-0", 1], ["m1-0", "m2-0", 1], ["m2-0", "m0-0", 1], ["p1", "p2", 5]]);
    const groupes = groupesDAmis(g, 1);
    expect(groupes.every(x => x.membres.length <= TAILLE_MAX && x.membres.length >= 3)).toBe(true);
    expect(groupes.flatMap(x => x.membres)).not.toContain("p1");
  });

  it("même graphe, même graine : mêmes groupes", () => {
    const g = graphe([...clique(["a", "b", "c"], 2), ...clique(["d", "e", "f"], 2), ["c", "d", 1]]);
    expect(groupesDAmis(g, 7)).toEqual(groupesDAmis(g, 7));
  });
});

describe("cercles dans une partie", () => {
  const p0 = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
  const adulte = (c: string[]) => c.every(id => !p0.effectif.find(m => m.id === id)?.jeune);

  it("les cercles du club sont calculés à la création : des membres de l'effectif, de 3 à 10", () => {
    const cercles = cerclesDe(p0);
    expect(cercles.length).toBeGreaterThan(5);
    for (const c of cercles) {
      expect(c.length).toBeGreaterThanOrEqual(3);
      expect(c.length).toBeLessThanOrEqual(10);
      for (const id of c) expect(p0.effectif.some(m => m.id === id)).toBe(true);
    }
  });

  it("une bande qui t'apprécie t'intègre le dimanche, avec un message sur son groupe", () => {
    const c = cerclesDe(p0).find(adulte)!;
    let p: Partie = { ...p0, relations: { ...p0.relations, ...Object.fromEntries(c.map(id => [id, { affinite: AFFINITE_CERCLE + 10, seances: 20, matchs: 0 }])) } };
    while (jourSemaine(p.date) !== 1) p = avancerJourAuto(p);
    expect(cerclesDe(p).some(x => x.includes(ID_JOUEUR) && c.every(id => x.includes(id)))).toBe(true);
    expect(p.journal.some(e => /fais désormais partie du groupe d'amis/.test(e.texte))).toBe(true);
    expect(p.messages!.some(m => m.fil.startsWith("groupe-cercle-"))).toBe(true);
  });

  it("ami d'ami : un gain avec un membre rejaillit un peu sur ses amis que tu connais déjà, pas sur les inconnus", () => {
    const c = cerclesDe(p0).find(adulte)!;
    const [x, ami, inconnu] = c;
    const relations = { [ami]: { affinite: 20, seances: 2, matchs: 0 } };
    const gains = gainsDesAmis(p0, relations, [{ id: x, gain: 5 }]);
    expect(gains.find(g => g.id === ami)?.gain).toBeCloseTo(5 * PART_AMIS_D_AMIS);
    expect(gains.some(g => g.id === inconnu)).toBe(false);
  });

  it("on vient en bande : les amis présents d'un participant le suivent volontiers", () => {
    const membre = (id: string) => ({ id, nom: id, genre: "homme", jeune: false } as unknown as MembreClub);
    const presents = ["a", "b", "c", "d"].map(membre);
    const relations = { a: { affinite: 100, seances: 10, matchs: 0 } };
    const sans = venusAuVerre(presents, relations, "k"), avec = venusAuVerre(presents, relations, "k", id => (id === "a" ? ["b", "c", "d"] : []));
    expect(sans).toEqual(["a"]);
    expect(avec.length).toBeGreaterThan(1);
  });

  it("une bande dont tu ne fais pas partie s'organise parfois entre elle pour les tournois", () => {
    const c = cerclesDe(p0).find(adulte)!;
    const m = p0.effectif.find(x => x.id === c[0])!;
    const d = m.genre === p0.joueur.genre ? "double" : "mixte";
    const tournois = p0.calendrier.filter(t => t.disciplines.includes(d));
    expect(tournois.some(t => refusDuMembre(p0, t, d, m)?.motif === "cercle")).toBe(true);
  });

  it("en incarnant un membre, on prend sa place dans ses cercles", () => {
    const nom = membresIncarnables().find(r => cerclesDe(p0).some(c => c.some(id => p0.effectif.find(m => m.id === id)?.nom === r.nom)))!.nom;
    const p = incarnerMembre(nom, 1);
    expect(cerclesDe(p).some(c => c.includes(ID_JOUEUR))).toBe(true);
  });
});

describe("tournois par équipes : on fait équipe entre amis", () => {
  const paires = <T>(xs: T[]) => xs.flatMap((a, i) => xs.slice(i + 1).map(b => [a, b] as [T, T]));

  it("les équipes du club parmi les adversaires sont surtout faites d'amis (même cercle)", () => {
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const cercles = cerclesDe(p);
    let n = 0, amis = 0;
    for (const t of p.calendrier.filter(x => x.parEquipes)) {
      for (const e of equipesDuClub(p, t, t.parEquipes!.format, new Set(), 3)) {
        for (const [a, b] of paires(e.joueurs.map(j => j.id))) { n++; if (cercles.some(c => c.includes(a) && c.includes(b))) amis++; }
      }
    }
    expect(n).toBeGreaterThan(20);
    expect(amis / n).toBeGreaterThan(0.4);
  });

  it("les équipes d'autres clubs viennent des cercles de la région", () => {
    const cercles = cerclesRegionaux();
    const idDe = new Map(PROFILS_REGIONAUX.map(x => [x.nom, x.id]));
    const h = creerHasard(7);
    let n = 0, amis = 0;
    for (let k = 0; k < 100; k++) {
      const e = equipeReelle(h, k % 2 ? "quatuor-doubles" : "duo-mixte", ["D7", "D8", "D9", "R6", "R5", "R4", "P10"], k, new Set(), false);
      for (const [a, b] of paires((e?.joueurs ?? []).map(j => idDe.get(j.nom)!))) { n++; if (cercles.some(c => c.membres.includes(a) && c.membres.includes(b))) amis++; }
    }
    expect(amis / n).toBeGreaterThan(0.4);
  });
});

describe("le verre du dimanche soir après les interclubs", () => {
  it("il réunit surtout des joueurs qui ont joué ce week-end, pas tous, et au plus un extérieur", () => {
    const p = { ...nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1), equipe: 6 };
    const dimanches = [...new Set(p.interclubs.poules.flatMap(po => po.rencontres.map(r => r.date)))].filter(d => jourSemaine(d) === 0);
    expect(dimanches.length).toBeGreaterThan(2);
    let tousVenus = 0, verres = 0;
    for (const d of dimanches) {
      // ont joué ce week-end : le dimanche, ou la veille
      const jouent = new Set(p.interclubs.poules.filter(po => po.equipeGab != null && po.rencontres.some(r => [d, plusJours(d, -1)].includes(r.date) && [r.domicile, r.exterieur].includes(`gab-${po.equipeGab}`))).map(po => po.equipeGab));
      const coequipiers = p.effectif.filter(m => m.equipe === 6 && !m.jeune);
      if (!jouent.has(6) || coequipiers.length < 3) continue;
      verres++;
      const venus = participantsVerreIC(p, d, coequipiers[0], coequipiers);
      const exterieurs = venus.filter(id => { const e = p.effectif.find(m => m.id === id)?.equipe; return e == null || !jouent.has(e); });
      expect(exterieurs.length).toBeLessThanOrEqual(1);
      expect(venus.length).toBeLessThanOrEqual(VERRE_IC.max);
      if (coequipiers.every(m => venus.includes(m.id))) tousVenus++;
    }
    expect(verres).toBeGreaterThan(0);
    expect(tousVenus).toBeLessThan(verres);
  });
});

describe("lieu des clubs adverses", () => {
  it("un club se situe par ses tournois, sa ville ou son département ; plus c'est loin, moins on vient au verre", () => {
    expect(parDistance(5)).toBe(1);
    expect(parDistance(60)).toBeLessThan(parDistance(20));
    expect(parDistance(300)).toBeLessThan(0.1);
    expect(lieuDuClub("XYZ69")).not.toBeNull();
    expect(lieuDuClub("XYZ")).toBeNull();
  });
});

describe("la vie d'un groupe d'amis", () => {
  it("intégré à un groupe, le joueur reçoit des propositions de soirée sur son fil ; y aller rapproche et remonte le moral", () => {
    const p0 = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const c = cerclesDe(p0).find(x => x.length >= 4 && x.every(id => !p0.effectif.find(m => m.id === id)?.jeune))!;
    let p: Partie = { ...p0, cercles: cerclesDe(p0).map(x => (x === c ? [...x, ID_JOUEUR] : x)),
      relations: { ...p0.relations, ...Object.fromEntries(c.map(id => [id, { affinite: 55, seances: 20, matchs: 0 }])) } };
    let invitation;
    while (p.date < "2026-12-15" && !invitation) {
      p = avancerJourAuto(p);
      invitation = (p.messages ?? []).find(m => m.fil.startsWith("groupe-cercle-") && m.action?.type === "invitation-verre" && !m.reponse);
    }
    expect(invitation).toBeDefined();
    const a = invitation!.action as { date: string; participants: string[]; activite?: string };
    expect(a.activite).toBeTruthy();
    p = repondre(p, invitation!.id, "oui");
    const avant = Object.fromEntries(a.participants.map(id => [id, p.relations[id]?.affinite ?? 0]));
    while (p.date <= a.date) p = avancerJourAuto(p);
    expect(p.journal.some(e => e.date === a.date && /Soirée entre amis/.test(e.texte))).toBe(true);
    expect(a.participants.some(id => (p.relations[id]?.affinite ?? 0) > avant[id])).toBe(true);
  }, 300000);
});

describe("les autres poules et les mouvements de division", () => {
  it("l'équipe 3 voit l'autre poule de R1 ; en fin de saison, on sait qui monte, qui descend et qui arrive", async () => {
    const { autresPoules, mouvementsDeDivision } = await import("./partie");
    let p: Partie = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const a = autresPoules(p, 3)!;
    expect(a.division).toBe("R1");
    expect(a.poules).toHaveLength(1);
    expect(a.poules[0].every(l => l.joues === 0)).toBe(true);
    while (!p.terminee) p = avancerJourAuto(p);
    expect(autresPoules(p, 3)!.poules[0].every(l => l.joues === 14)).toBe(true);
    const m = mouvementsDeDivision(p, 3)!;
    expect(m.division).toBe("R1");
    expect(m.montent.length).toBeGreaterThan(0);
    expect(m.descendent.length).toBeGreaterThan(0);
    expect(m.arrivent.length).toBeGreaterThan(0);
  }, 300000);
});
