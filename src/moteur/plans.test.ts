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

describe("plan de jeu, repérage et coaching en interclubs", () => {
  it("le match se joue set par set avec un plan ; entre deux sets, un coéquipier révèle un attribut de l'adversaire ; le score de la rencontre suit", async () => {
    const { avancerJour, avancerJourAuto, commencerMatchIC, jouerSetIC, finirMatchEnCoursIC, nouvellePartie, prochainMatchICDuJoueur, terminerJourneeIC } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    let p: import("./partie").Partie = { ...nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(60), profil: "adulte" }, 8), equipe: 6 };
    for (let i = 0; i < 200 && !p.journeeIC; i++) p = p.journee ? avancerJourAuto(p) : avancerJour(p.journee ? p : { ...p, equipe: 6 });
    expect(p.journeeIC).toBeTruthy();
    const prochain = prochainMatchICDuJoueur(p)!;
    const plan = { rythme: 1, zone: -1, risque: 0 };
    p = commencerMatchIC(p, plan);
    const mc = p.journeeIC!.matchEnCours!;
    expect(mc.sets).toHaveLength(1);
    expect(mc.coaching!.coach).not.toBe("Camille Roux");
    // l'attribut repéré par le coéquipier est mémorisé
    expect(p.reperage![mc.coaching!.adversaire].reveles).toContain(mc.coaching!.revele);
    expect(p.planDeJeu).toEqual(plan);
    expect(() => jouerSetIC(p, plan)).not.toThrow();
    p = finirMatchEnCoursIC(p, { rythme: 0, zone: 0, risque: 2 });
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
    expect(attributsConnus(f, 4).size).toBe(14);
  });

  it("en double, insister sur le plus faible des deux rapporte, sur le plus fort coûte", async () => {
    const { cibleDuPlan, ficheAdversaire, PLAN_NEUTRE } = await import("./coaching");
    const fiches = [ficheAdversaire("Paul MARTIN", 1300, "homme", "double"), ficheAdversaire("Luc DURAND", 1700, "homme", "double")];
    expect(cibleDuPlan(PLAN_NEUTRE, fiches, [1300, 1700]).bonus).toBe(0);
    expect(cibleDuPlan({ ...PLAN_NEUTRE, cible: -1 }, fiches, [1300, 1700]).bonus).toBeGreaterThan(0);
    expect(cibleDuPlan({ ...PLAN_NEUTRE, cible: 1 }, fiches, [1300, 1700]).bonus).toBeLessThan(0);
  });
});


