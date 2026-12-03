import { describe, expect, it } from "vitest";
import { avancerJusquAuTournoi, choisirPlan, inscrire, jouerProchainMatch, nouvellePartie, planDisponible, prochainMatchDuJoueur, terminerJournee, tournoisAVenir, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { BONUS_PLAN, effetPlan, styleAdversaire } from "./plans";

/** une journée de tournoi où un plan de match est proposé (en jouant les matchs un à un) */
function journeeAvecPlan(): Partie | null {
  for (const g of [1, 2, 3, 4, 5, 6, 7, 8]) {
    let p: Partie = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, g);
    for (const t of tournoisAVenir(p).filter(x => x.disciplines.includes("simple") && !x.soiree && x.series.includes("D7")).slice(0, 4)) {
      try { p = inscrire(p, t.id, ["simple"]); } catch { continue; }
    }
    for (let k = 0; k < 4; k++) {
      p = avancerJusquAuTournoi(p);
      if (!p.journee) break;
      for (let i = 0; i < 8 && prochainMatchDuJoueur(p); i++) {
        if (planDisponible(p)) return p;
        p = jouerProchainMatch(p);
      }
      p = terminerJournee(p);
    }
  }
  return null;
}

describe("plan de match", () => {
  it("le bon plan face au style, avec une lecture du jeu moyenne, réussit trois fois sur quatre", () => {
    let reussis = 0;
    for (let i = 0; i < 1000; i++) if (effetPlan("attaquant", "allonger", 50, i / 1000).reussi) reussis++;
    expect(reussis).toBe(750);
    expect(effetPlan("attaquant", "accelerer", 50, 0.9).bonus).toBeLessThan(0);
    expect(effetPlan("attaquant", "allonger", 50, 0.1).bonus).toBe(BONUS_PLAN);
    expect(styleAdversaire(["Paul TEST"])).toBe(styleAdversaire(["Paul TEST"]));
  });

  it("proposé avant un match qui compte ; choisi, le tableau est rejoué à l'identique jusqu'à ce match ; un seul par journée", () => {
    const p = journeeAvecPlan();
    expect(p).not.toBeNull();
    const j = p!.journee!;
    const avant = j.resultat.matchs.slice(0, j.revele);
    const q = choisirPlan(p!, "allonger");
    expect(q.journee!.resultat.matchs.slice(0, j.revele)).toEqual(avant);
    expect(q.journee!.plan).toMatchObject({ choix: "allonger" });
    expect(planDisponible(q)).toBeNull();
    expect(() => choisirPlan(q, "varier")).toThrow();
    // passer : rien ne change
    const r = choisirPlan(p!, "passer");
    expect(r.journee!.resultat).toEqual(j.resultat);
  });
});

describe("plan de match en interclubs", () => {
  it("avant un match difficile : indice et tactiques ; le match est rejoué, le score de la rencontre et les points suivent", async () => {
    const { allerAMonMatchIC, avancerJour, avancerJourAuto, choisirPlanIC, nouvellePartie, planDisponibleIC, prochainMatchICDuJoueur } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p: import("./partie").Partie = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(60), profil: "adulte" }, 8), equipe: 6 };
    for (let i = 0; i < 200 && !p.journeeIC; i++) p = p.journee ? avancerJourAuto(p) : avancerJour(p.journee ? p : { ...p, equipe: 6 });
    expect(p.journeeIC).toBeTruthy();
    p = allerAMonMatchIC(p);
    const prochain = prochainMatchICDuJoueur(p)!;
    // un adversaire nettement plus fort : le plan devient possible
    const j = p.journeeIC!;
    p = { ...p, journeeIC: { ...j, interclubs: { poules: j.interclubs.poules.map(po => ({ ...po, rencontres: po.rencontres.map(r => r.id !== prochain.rencontre ? r : {
      ...r, matchs: r.matchs!.map(m => m.code !== prochain.code ? m : { ...m, cotes: m.joueurs[0].includes("joueur") ? [m.cotes[0], m.cotes[1].map(c => c + 1200)] as [number[], number[]] : [m.cotes[0].map(c => c + 1200), m.cotes[1]] as [number[], number[]] }),
    }) })) } } };
    expect(planDisponibleIC(p)).not.toBeNull();
    const q = choisirPlanIC(p, "allonger");
    expect(q.journeeIC!.plan).toMatchObject({ code: prochain.code, choix: "allonger" });
    const r = q.journeeIC!.interclubs.poules.flatMap(po => po.rencontres).find(x => x.id === prochain.rencontre)!;
    expect(r.score![0] + r.score![1]).toBe(r.matchs!.length);
    expect(planDisponibleIC(q)).toBeNull();
  });
});
