import { ESTOMPE_HEBDO } from "./relations";
import { describe, expect, it } from "vitest";
import { ouvertureInscriptions, plusJours } from "./calendrier";
import { FORMATS_EQUIPE, composerAuto, compositionConforme, equipeAdverse, equipeReelle, erreurComposition, genresManquants, jouerRencontreEquipes, rencontresParJour, simulerTournoiEquipes, surDeuxJours, type FormatEquipe } from "./equipes";
import { creerHasard } from "./hasard";
import { DISCIPLINES } from "./niveau";
import { profilRegional } from "./regional";
import { avancerJour, avancerJourAuto, bilanJourneeEquipes, chargeJourEquipes, coequipiersPossibles, tournoiEquipesDuJour, definirCompositionEquipe, equipeAuTournoi, jouerRencontreDuJourEquipes, joueursDeLEquipe, monterEquipe, nouvellePartie, prochaineRencontreEquipes, repondre, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";

const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJourAuto(p); return p; };

describe("formats d'équipe", () => {
  it("compositions conformes : duo du même genre, duo mixte, trio avec les deux genres, 2 gars 2 filles de 4 à 6", () => {
    expect(compositionConforme("duo", ["homme", "homme"])).toBe(true);
    expect(compositionConforme("duo", ["homme", "femme"])).toBe(false);
    expect(compositionConforme("duo-mixte", ["femme", "homme"])).toBe(true);
    expect(compositionConforme("trio-mixte", ["homme", "homme", "femme"])).toBe(true);
    expect(compositionConforme("trio-mixte", ["femme", "femme", "femme"])).toBe(false);
    expect(compositionConforme("quatuor-doubles", ["homme", "homme", "femme", "femme"])).toBe(true);
    expect(compositionConforme("quatuor-doubles", ["homme", "homme", "homme", "femme"])).toBe(false);
    expect(compositionConforme("quatuor-simples", ["homme", "homme", "femme", "femme", "homme", "femme"])).toBe(true);
    expect(compositionConforme("quatuor-simples", ["homme", "homme", "femme", "femme", "homme", "femme", "homme"])).toBe(false);
  });

  it("la meilleure composition respecte les règles : deux matchs par joueur, bons genres, pas deux fois la même paire", () => {
    const h = creerHasard(1);
    for (const format of Object.keys(FORMATS_EQUIPE) as FormatEquipe[]) {
      for (let k = 0; k < 4; k++) {
        const e = equipeAdverse(h, format, ["D8", "D7", "R6"], k);
        expect(compositionConforme(format, e.joueurs.map(j => j.genre))).toBe(true);
        const compo = composerAuto(format, e.joueurs);
        expect(erreurComposition(format, e.joueurs, compo)).toBeNull();
        expect(Object.keys(compo)).toHaveLength(FORMATS_EQUIPE[format].places.length);
      }
    }
  });

  it("une composition fautive est refusée avec la raison ; une égalité 2-2 se décide aux sets", () => {
    const h = creerHasard(2);
    const e = equipeAdverse(h, "quatuor-doubles", ["D8"], 0);
    const [h1, h2] = e.joueurs.filter(j => j.genre === "homme"), [f1, f2] = e.joueurs.filter(j => j.genre === "femme");
    const bonne = { DH: [h1.id, h2.id], DD: [f1.id, f2.id], DX1: [h1.id, f1.id], DX2: [h2.id, f2.id] };
    expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX1: bonne.DX1, DX2: bonne.DX2 }) === null
      || erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX1: bonne.DX2, DX2: bonne.DX1 }) === null).toBe(true);
    expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX2: [h1.id, f1.id] })).toMatch(/même paire|deux au plus/);
    expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DD: [f1.id, h2.id] })).toMatch(/une femme/);
    expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX1: [h1.id] })).toMatch(/incomplète/);
    // la hiérarchie : le mixte le plus fort joue en DX1 ; inverser les deux mixtes est refusé
    const force = (ids: string[]) => ids.reduce((s, id) => s + e.joueurs.find(j => j.id === id)!.cotes.mixte, 0);
    const [fort, faible] = force(bonne.DX1) >= force(bonne.DX2) ? [bonne.DX1, bonne.DX2] : [bonne.DX2, bonne.DX1];
    if (force(fort) > force(faible)) {
      expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX1: fort, DX2: faible })).toBeNull();
      expect(erreurComposition("quatuor-doubles", e.joueurs, { ...bonne, DX1: faible, DX2: fort })).toMatch(/hiérarchie/);
    }
    // sur de nombreuses rencontres, il y a des 2-2, toujours départagés
    const adv = equipeAdverse(h, "quatuor-doubles", ["D8"], 1);
    let egalites = 0;
    for (let i = 0; i < 60; i++) {
      const r = jouerRencontreEquipes(h, e.joueurs, adv.joueurs, "quatuor-doubles", bonne);
      if (r.score[0] === r.score[1]) egalites++;
      expect([0, 1]).toContain(r.vainqueur);
    }
    expect(egalites).toBeGreaterThan(0);
  });

  it("un tournoi : trois rencontres de poule, puis le tableau final pour les deux premiers ; le stade suit le parcours", () => {
    for (let g = 1; g <= 6; g++) {
      const h = creerHasard(g);
      const equipes = Array.from({ length: 16 }, (_, k) => equipeAdverse(h, "trio-mixte", ["D9", "D8", "D7", "R6", "R5"], k));
      const b = simulerTournoiEquipes(h, equipes, "trio-mixte");
      expect(b.rencontres.filter(r => r.tour === "Poule")).toHaveLength(3);
      const finales = b.rencontres.filter(r => r.tour !== "Poule");
      if (b.stade === "poule") expect(finales).toHaveLength(0);
      if (b.stade === "vainqueur") expect(finales.every(r => r.victoire)).toBe(true);
      if (finales.length) expect(b.rangPoule).toBeLessThanOrEqual(2);
      for (const r of b.rencontres) expect(r.score[0] + r.score[1]).toBe(3);
      // la composition imposée par le capitaine est celle jouée
      expect(b.rencontres[0].matchs.map(m => m.libelle)).toEqual(FORMATS_EQUIPE["trio-mixte"].places.map(x => x.code));
    }
  });
});

describe("tournois par équipes dans une partie", () => {
  const partie = () => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 5);

  it("le calendrier en compte plusieurs, de 4 (poule unique) à 16 équipes, sans tableau individuel", () => {
    const p = partie();
    const equipes = p.calendrier.filter(t => t.parEquipes);
    expect(equipes.length).toBeGreaterThanOrEqual(4);
    expect(equipes.every(t => t.disciplines.length === 0 && [4, 8, 16].includes(t.parEquipes!.equipes))).toBe(true);
  });

  it("le joueur monte son équipe avec des amis, joue la journée : résultats, points en attente, coéquipiers plus proches", () => {
    let p = partie();
    const t = p.calendrier.find(x => x.parEquipes && x.date > "2026-10-20" && x.series.includes("D7") && x.distance < 60)!;
    p = jusquA(p, ouvertureInscriptions(t));
    // des membres très proches, juste ce qu'il faut pour une équipe conforme
    const genres = genresManquants(t.parEquipes!.format, "homme")[0];
    // des coéquipiers que le jeu propose pour ce tournoi (disponibles, admis dans les séries), une fois qu'ils l'apprécient
    const tous = Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }]));
    const libres = coequipiersPossibles({ ...p, relations: { ...p.relations, ...tous } }, t);
    const amis = genres.reduce<typeof libres>((acc, g) => [...acc, libres.find(m => m.genre === g && !acc.includes(m))!], []);
    const a = amis[0];
    p = { ...p, relations: { ...p.relations, ...Object.fromEntries(amis.map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }])) } };
    expect(coequipiersPossibles(p, t).map(m => m.id)).toEqual(expect.arrayContaining(amis.map(m => m.id)));
    // une équipe non conforme est refusée
    if (t.parEquipes!.format === "trio-mixte") expect(() => monterEquipe(p, t.id, [a.id])).toThrow(/conforme/);
    p = monterEquipe(p, t.id, amis.map(m => m.id));
    expect(equipeAuTournoi(p, t.id)?.capitaine).toBe("joueur");
    // capitaine, il fixe sa composition : la meilleure possible, mais en se mettant sur le moins de matchs
    const format = t.parEquipes!.format;
    const compo = composerAuto(format, joueursDeLEquipe(p, t.id));
    expect(() => definirCompositionEquipe(p, t.id, { ...compo, [FORMATS_EQUIPE[format].places[0].code]: [] })).toThrow(/incomplète/);
    p = definirCompositionEquipe(p, t.id, compo);
    const mesPlaces = Object.entries(compo).filter(([, ids]) => ids.includes("joueur")).map(([code]) => code);
    const avant = Object.fromEntries(amis.map(m => [m.id, p.relations[m.id].affinite]));
    const semaines = Math.ceil((Date.parse(plusJours(t.date, 1)) - Date.parse(p.date)) / (7 * 864e5));
    // sur deux jours pour un grand tableau (poules, puis tableau final le lendemain) : terminé au plus tard le dimanche soir
    p = jusquA(p, plusJours(t.date, 2));
    const res = p.resultats.filter(r => r.date === t.date && r.tableau.startsWith("Par équipes"));
    expect(res.length).toBeGreaterThan(0);
    // il a joué exactement les matchs de sa composition, à chaque rencontre
    const lignes = res.flatMap(r => r.matchs);
    expect(lignes.length % mesPlaces.length).toBe(0);
    expect(lignes.every(l => mesPlaces.includes(l.tour.split(" · ")[1]))).toBe(true);
    expect(p.journal.some(e => e.date === t.date && e.texte.startsWith(t.nom))).toBe(true);
    // à 80, une journée ensemble ne rapporte plus grand-chose : elle compense au moins une partie de l'estompe des semaines d'attente
    for (const m of amis) expect(p.relations[m.id].affinite).toBeGreaterThan(avant[m.id] - 1 - ESTOMPE_HEBDO * semaines);
  }, 60000);

  it("le jour J, rencontre par rencontre : le capitaine compose selon l'adversaire, les rencontres jouées ne changent plus", () => {
    let p = partie();
    const t = p.calendrier.find(x => x.parEquipes && x.date > "2026-10-20" && x.series.includes("D7") && x.distance < 60)!;
    p = jusquA(p, ouvertureInscriptions(t));
    const genres = genresManquants(t.parEquipes!.format, "homme")[0];
    // des coéquipiers que le jeu propose pour ce tournoi (disponibles, admis dans les séries), une fois qu'ils l'apprécient
    const tous = Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }]));
    const libres = coequipiersPossibles({ ...p, relations: { ...p.relations, ...tous } }, t);
    const amis = genres.reduce<typeof libres>((acc, g) => [...acc, libres.find(m => m.genre === g && !acc.includes(m))!], []);
    p = { ...p, relations: { ...p.relations, ...Object.fromEntries(amis.map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }])) } };
    p = monterEquipe(p, t.id, amis.map(m => m.id));
    p = jusquA(p, t.date);
    p = avancerJour(p);
    expect(p.journeeEquipes).toBeTruthy();
    const premiere = prochaineRencontreEquipes(p)!;
    expect(premiere.capitaine).toBe(true);
    expect(premiere.rencontre.adversaireJoueurs.length).toBeGreaterThan(1);
    // une composition fautive est refusée
    const [code] = Object.keys(premiere.composition);
    expect(() => jouerRencontreDuJourEquipes(p, { ...premiere.composition, [code]: [] })).toThrow();
    p = jouerRencontreDuJourEquipes(p, premiere.composition);
    const jouee = bilanJourneeEquipes(p)!.rencontres[0];
    expect(jouee.matchs.map(m => m.joueurs[0].map(x => x.id).join())).toEqual(FORMATS_EQUIPE[t.parEquipes!.format].places.map(pl => premiere.composition[pl.code].join()));
    // la suivante, avec une autre composition (le joueur se met sur le moins de matchs) : la première ne bouge pas
    const seconde = prochaineRencontreEquipes(p)!;
    const autre = composerAuto(t.parEquipes!.format, seconde.nous.filter(x => x.id !== "joueur").concat(seconde.nous.filter(x => x.id === "joueur")));
    p = jouerRencontreDuJourEquipes(p, erreurComposition(t.parEquipes!.format, seconde.nous, autre) ? seconde.composition : autre);
    if (p.journeeEquipes) expect(bilanJourneeEquipes(p)!.rencontres[0]).toEqual(jouee);
    // finir la journée : résultats et retour au calendrier
    while (p.journeeEquipes) p = jouerRencontreDuJourEquipes(p);
    expect(p.resultats.some(r => r.date === t.date && r.rencontres?.length)).toBe(true);
    expect(p.date > t.date).toBe(true);
  }, 90000);

  it("une rencontre se joue match par match : les siens point par point, la fatigue s'accumule, le score suit", async () => {
    const { commencerRencontreEquipes, matchSuivantEquipes, rencontreEnCoursEquipes, commencerMatch, continuerMatch, finirMatch, formeDuMoment, matchEnCoursDe, contexteMatch } = await import("./partie");
    let p = partie();
    const t = p.calendrier.find(x => x.parEquipes && x.date > "2026-10-20" && x.series.includes("D7") && x.distance < 60)!;
    p = jusquA(p, ouvertureInscriptions(t));
    const tous = Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }]));
    p = { ...p, relations: { ...p.relations, ...tous } };
    const libres = coequipiersPossibles(p, t);
    const amis = genresManquants(t.parEquipes!.format, "homme")[0].reduce<typeof libres>((acc, g) => [...acc, libres.find(m => m.genre === g && !acc.includes(m))!], []);
    p = avancerJour(jusquA(monterEquipe(p, t.id, amis.map(m => m.id)), t.date));
    const premiere = prochaineRencontreEquipes(p)!;
    p = commencerRencontreEquipes(p, premiere.composition);
    const forme = formeDuMoment(p);
    while (rencontreEnCoursEquipes(p)!.mien) {
      const { index } = rencontreEnCoursEquipes(p)!.mien!;
      p = matchSuivantEquipes(p, true);
      expect(rencontreEnCoursEquipes(p)!.reveles).toBe(index);
      const avant = rencontreEnCoursEquipes(p)!.rencontre.matchs.slice(0, index);
      p = commencerMatch(p);
      const mc = matchEnCoursDe(p)!;
      expect(mc.sets).toHaveLength(0);
      // à la pause, le banc conseille s'il y a quelqu'un pour bien lire le jeu
      expect(!!mc.coaching).toBe(!!contexteMatch(p)!.conseilALaPause);
      p = finirMatch(continuerMatch(p, mc.plans[0]));
      const x = rencontreEnCoursEquipes(p)!;
      expect(x.reveles).toBe(index + 1);
      expect(x.rencontre.matchs[index].sets.map(s => [s.a, s.b])).toEqual(p.journeeEquipes!.dernierMatch!.sets);
      expect(x.rencontre.matchs.slice(0, index)).toEqual(avant);
    }
    expect(formeDuMoment(p)).toBeLessThan(forme);
    while (rencontreEnCoursEquipes(p)!.reveles < rencontreEnCoursEquipes(p)!.rencontre.matchs.length) p = matchSuivantEquipes(p);
    const finie = rencontreEnCoursEquipes(p)!.rencontre;
    p = jouerRencontreDuJourEquipes(p);
    expect(bilanJourneeEquipes(p)!.rencontres[0]).toEqual(finie);
    // en plein match, finir toute la journée : le match va au bout et les résultats tombent
    p = commencerMatch(commencerRencontreEquipes(p));
    while (p.journeeEquipes) p = avancerJourAuto(p);
    const ligne = p.resultats.find(r => r.date === t.date && r.rencontres?.length)!;
    expect(ligne.rencontres![0].score).toEqual(finie.score);
  }, 90000);

  it("le banc conseille s'il lit bien le jeu, et voit plus juste à plusieurs", async () => {
    const { conseilDuBanc, visionDe } = await import("./coaching");
    expect(conseilDuBanc([])).toBeNull();
    expect(conseilDuBanc([{ nom: "A", cote: 1100 }])).toBeNull();
    const seul = conseilDuBanc([{ nom: "A", cote: 1800 }])!, deux = conseilDuBanc([{ nom: "A", cote: 1800 }, { nom: "B", cote: 1900 }])!;
    expect(seul.vision).toBeCloseTo(visionDe(1800), 5);
    expect(deux.nom).toBe("B");
    expect(deux.vision).toBeGreaterThan(visionDe(1900));
  });

  it("un ami monte son équipe et invite le joueur ; accepter l'inscrit dans l'équipe de l'ami", () => {
    let p = partie();
    // tous les adultes de l'effectif l'apprécient : un ami finit par l'inviter
    p = { ...p, relations: Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 90, seances: 10, matchs: 0 }])) };
    let invitation;
    for (const t of p.calendrier.filter(x => x.parEquipes)) {
      p = jusquA(p, plusJours(t.date, -34));
      invitation = (p.messages ?? []).find(m => m.action?.type === "equipe" && !m.reponse);
      if (invitation) break;
    }
    expect(invitation).toBeDefined();
    p = repondre(p, invitation!.id, "oui");
    const a = invitation!.action as { tournoiId: string; capitaine: string };
    expect(equipeAuTournoi(p, a.tournoiId)?.capitaine).toBe(a.capitaine);
  }, 90000);
});

describe("vraies équipes de la région", () => {
  it("des amis qui jouent ensemble, d'un même club, admis dans les séries, aux bons genres, jamais deux fois", () => {
    const h = creerHasard(4);
    const pris = new Set<string>();
    const equipes = Array.from({ length: 12 }, (_, k) => equipeReelle(h, "quatuor-doubles", ["D9", "D8", "D7", "R6", "R5", "R4"], k, pris, true)).filter(Boolean);
    expect(equipes.length).toBeGreaterThan(8);
    for (const e of equipes) expect(compositionConforme("quatuor-doubles", e!.joueurs.map(j => j.genre))).toBe(true);
    const noms = equipes.flatMap(e => e!.joueurs.map(j => j.nom));
    expect(new Set(noms).size).toBe(noms.length);
    expect(equipes.every(e => e!.joueurs.every(j => profilRegional(j.nom)?.club !== "GAB38"))).toBe(true);
  });
});

describe("tournoi par équipes sur un ou deux jours", () => {
  it("4 ou 5 équipes : une poule unique sur une journée ; au-delà, poules le samedi et tableau final le dimanche", () => {
    expect(rencontresParJour(4)).toEqual([3, 0]);
    expect(rencontresParJour(8)).toEqual([3, 2]);
    expect(rencontresParJour(16)).toEqual([3, 3]);
    const h = creerHasard(3);
    const equipes = (n: number) => Array.from({ length: n }, (_, k) => equipeAdverse(h, "duo-mixte", ["D7", "D8"], k));
    const petit = simulerTournoiEquipes(creerHasard(1), equipes(4), "duo-mixte");
    expect(petit.rencontres).toHaveLength(3);
    expect(petit.rencontres.every(r => r.jour === 0)).toBe(true);
    // à 8 : 3 rencontres de poule le samedi ; le dimanche seulement pour les qualifiés (demie, puis finale)
    for (let g = 1; g < 20; g++) {
      const b = simulerTournoiEquipes(creerHasard(g), equipes(8), "duo-mixte");
      expect(b.rencontres.filter(r => r.jour === 0)).toHaveLength(3);
      expect(b.rencontres.filter(r => r.jour === 1).length).toBeLessThanOrEqual(2);
      if (b.stade === "finale" || b.stade === "vainqueur") expect(b.rencontres.filter(r => r.jour === 1)).toHaveLength(2);
    }
  });

  it("la page entraînement prévoit la vraie charge de chaque jour : deux matchs par rencontre", () => {
    let p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 5);
    const t = p.calendrier.find(x => x.parEquipes && surDeuxJours(x.parEquipes.equipes) && x.date > "2026-10-20")!;
    p = { ...p, equipesTournoi: [{ tournoiId: t.id, capitaine: "joueur", coequipiers: [], envoyee: p.date }] };
    const match = 35 * 8;
    expect(chargeJourEquipes(t, t.date)).toBe(rencontresParJour(t.parEquipes!.equipes)[0] * 2 * match);
    expect(chargeJourEquipes(t, plusJours(t.date, 1))).toBe(rencontresParJour(t.parEquipes!.equipes)[1] * 2 * match);
    expect(tournoiEquipesDuJour(p, plusJours(t.date, 1))?.id).toBe(t.id);
  });
});

describe("tournoi par équipes et interclubs le même week-end", () => {
  it("un membre dont l'équipe joue en interclubs la veille, le jour même ou le lendemain ne monte ni ne rejoint d'équipe", () => {
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 5);
    const adjacents = (t: Partie["calendrier"][number], n: number) => p.interclubs.poules.find(po => po.equipeGab === n)?.rencontres
      .some(r => [plusJours(t.date, -1), t.date, plusJours(t.date, 1)].includes(r.date) && [r.domicile, r.exterieur].includes(`gab-${n}`));
    let verifie = false;
    for (const t of p.calendrier.filter(x => x.parEquipes)) {
      for (const n of [1, 2, 3, 4, 5, 6].filter(n => adjacents(t, n))) {
        const membres = p.effectif.filter(m => m.equipe === n);
        const q: Partie = { ...p, relations: Object.fromEntries(membres.map(m => [m.id, { affinite: 100, seances: 30, matchs: 10 }])) };
        expect(coequipiersPossibles(q, t).some(m => m.equipe === n)).toBe(false);
        verifie = true;
      }
    }
    expect(verifie).toBe(true);
  });
});

describe("équipes adverses générées", () => {
  it("ne sont pas toutes à la cote plancher dans un tournoi ouvert aux non classés", () => {
    const h = creerHasard(11);
    const series = ["NC", "P12", "P11", "P10", "D9", "D8", "D7"] as const;
    for (let k = 0; k < 20; k++) {
      const e = equipeAdverse(h, "quatuor-doubles", series, k);
      expect(e.joueurs.some(j => DISCIPLINES.some(d => j.cotes[d] > 400))).toBe(true);
    }
  });
});
