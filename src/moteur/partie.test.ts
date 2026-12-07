import { describe, expect, it } from "vitest";
import { ATTRIBUTS } from "./attributs";
import { clotureInscriptions, dateDuTableau, jourDuTableau, libelleTournoi, ouvertureInscriptions, plusJours, samedisDeLaSaison, type Tournoi } from "./calendrier";
import {
  CHARGE_JOURNEE_TOURNOI, avancerJour, avancerJusquAuTournoi, avancerSemaine, projeterForme, definirJour, jouerProchainMatch, prochainMatchDuJoueur, terminerJournee, definirProgramme, desinscrire, etatInscription, inscriptionA, inscriptionConseillee, inscrire,
  lectureForme, nouvellePartie, partenairesEmpeches, partenairesPossibles, planDuJour, seancesDuJour, tournoisAVenir, type Partie, type Programme,
} from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { classementsMembre } from "./effectif";

const partie = (graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, graine);
const programme = (creneaux: string[], perso: Programme["perso"] = {}): Programme => ({ creneaux, perso, exceptions: {} });
/** avance la partie jusqu'à la date donnée (un lundi au plus tard après elle) */
const avancerJusqua = (p: Partie, date: string) => { while (p.date < date) p = avancerSemaine(p); return p; };
/** un partenaire de double du club pour ce tournoi (il apprécie assez le joueur pour s'inscrire avec lui) */
const avecPartenaire = (p: Partie, t: Tournoi): [Partie, string] => {
  const tous = Object.fromEntries(p.effectif.filter(m => !m.jeune).map(m => [m.id, { affinite: 80, seances: 10, matchs: 0 }]));
  const q = { ...p, relations: { ...p.relations, ...tous } };
  return [q, partenairesPossibles(q, t, "double")[0].id];
};
/** un tournoi ouvert aux D7 qui n'est pas un gros tournoi, avec simple et double */
const tournoiOrdinaire = (p: Partie, apres = "2026-09-20"): Tournoi =>
  tournoisAVenir(p).find(t => t.date > apres && !t.gros && t.unJour == null && t.distance < 100 && t.series.includes("D7") && t.disciplines.includes("simple") && t.disciplines.includes("double"))!;

describe("nouvelle partie", () => {
  it("le D7 générique arrive classé D7 partout, le 1er septembre, avec le seul mardi au programme", () => {
    const p = partie();
    expect(p.classements).toEqual({ simple: "D7", double: "D7", mixte: "D7" });
    expect(p.date).toBe("2026-09-01");
    expect(p.programme.creneaux).toEqual(["mardi"]);
    expect(p.calendrier.length).toBeGreaterThan(20);
  });

  it("même graine, même partie ; la partie se sauvegarde et se recharge en JSON", () => {
    expect(partie(5)).toEqual(partie(5));
    const p = avancerSemaine(partie(5));
    const recharge = JSON.parse(JSON.stringify(p)) as Partie;
    expect(avancerSemaine(recharge)).toEqual(avancerSemaine(p));
  });
});

describe("entraînement", () => {
  it("avance jusqu'au lundi suivant, l'entraînement du mardi fait progresser", () => {
    const p = avancerSemaine(partie());
    expect(p.date).toBe("2026-09-07");
    expect(ATTRIBUTS.some(a => p.etat.attributs[a] > PROFIL_D7[a])).toBe(true);
  });

  it("les créneaux non accessibles sont ignorés : le mercredi demande R5", () => {
    const sans = avancerSemaine(partie());
    const avec = avancerSemaine(definirProgramme(partie(), programme(["mardi", "mercredi-hommes"])));
    expect(avec.etat.attributs).toEqual(sans.etat.attributs);
  });

  it("chaque séance du club a un thème du jour et une qualité qui varient d'une semaine à l'autre", () => {
    const p = partie(2);
    // hors vacances scolaires (jeu libre) et créneaux annulés
    const mardis = Array.from({ length: 12 }, (_, i) => seancesDuJour(p, plusJours("2026-09-01", 7 * i))[0]).filter(s => s?.id === "club-dirige");
    expect(mardis.length).toBeGreaterThanOrEqual(7);
    expect(mardis.every(s => s.theme && s.variation)).toBe(true);
    expect(new Set(mardis.map(s => s.theme!.nom)).size).toBeGreaterThan(2);
    expect(new Set(mardis.map(s => s.variation)).size).toBeGreaterThan(4);
  });

  it("la progression n'est plus linéaire : sur un mois, tous les attributs techniques ne bougent pas pareil", () => {
    let p = partie(4);
    for (let i = 0; i < 4; i++) p = avancerSemaine(p);
    const gains = ["coupDroit", "revers", "filet", "serviceRetour", "attaque", "finesse", "defense", "reflexes"] as const;
    expect(new Set(gains.map(a => +(p.etat.attributs[a] - PROFIL_D7[a]).toFixed(3))).size).toBeGreaterThan(3);
  });

  it("un jour réglé à part remplace la semaine type, puis revient à la normale", () => {
    const p = partie();
    const special = definirJour(p, "2026-09-03", { creneaux: ["midi-4"], perso: [{ id: "footing" }] });
    expect(seancesDuJour(special, "2026-09-03").map(s => s.id)).toEqual(["jeu-libre", "footing"]);
    expect(seancesDuJour(special, "2026-09-10")).toEqual(seancesDuJour(p, "2026-09-10"));
    expect(planDuJour(special, "2026-09-03").exception).toBe(true);
    expect(definirJour(special, "2026-09-03", null).programme.exceptions).toEqual({});
  });
});

describe("jours des tableaux", () => {
  const t = (disciplines: Tournoi["disciplines"]) => ({ disciplines } as Tournoi);
  it("simple, double et mixte : simple et mixte le samedi, double le dimanche", () => {
    expect([jourDuTableau(t(["simple", "double", "mixte"]), "simple"), jourDuTableau(t(["simple", "double", "mixte"]), "mixte"),
      jourDuTableau(t(["simple", "double", "mixte"]), "double")]).toEqual([0, 0, 1]);
  });
  it("double et mixte : double le samedi, mixte le dimanche ; simple et double : simple le samedi, double le dimanche", () => {
    expect([jourDuTableau(t(["double", "mixte"]), "double"), jourDuTableau(t(["double", "mixte"]), "mixte")]).toEqual([0, 1]);
    expect([jourDuTableau(t(["simple", "double"]), "simple"), jourDuTableau(t(["simple", "double"]), "double")]).toEqual([0, 1]);
  });
});

describe("inscriptions", () => {
  it("ouvertes 3 mois avant, closes 10 jours avant", () => {
    const p = partie();
    const loin = tournoisAVenir(p).find(t => t.date > "2027-03-01" && t.series.includes("D7"))!;
    expect(etatInscription(p, loin, loin.disciplines[0])).toBe("pas-ouverte");
    expect(() => inscrire(p, loin.id, [loin.disciplines[0]])).toThrow(/ouvrent/);
    const t = tournoiOrdinaire(p);
    expect(ouvertureInscriptions(t) <= p.date).toBe(true);
    const q = inscrire(p, t.id, ["simple"]);
    const apresCloture = avancerJusqua(q, plusJours(clotureInscriptions(t), 1));
    expect(etatInscription(apresCloture, t, "double")).toBe("close");
    expect(() => inscrire(apresCloture, t.id, ["simple", "double"])).toThrow(/closes/);
    expect(() => desinscrire(apresCloture, t.id)).toThrow(/closes/);
  });

  it("un gros tournoi complet : inscription en liste d'attente, tranchée à la clôture", () => {
    let p = partie();
    const gros = tournoisAVenir(p).find(t => t.gros && t.series.includes("D7") && t.date > "2026-11-15")!;
    const d = gros.disciplines.find(x => gros.complet[x])!;
    p = avancerJusqua(p, gros.complet[d]!);
    if (p.date <= clotureInscriptions(gros) && etatInscription(p, gros, d) === "complet") {
      p = inscrire(p, gros.id, [d]);
      expect(inscriptionA(p, gros.id)!.statuts[d]).toBe("attente");
      p = avancerJusqua(p, plusJours(clotureInscriptions(gros), 2));
      expect(["validee", "refusee"]).toContain(inscriptionA(p, gros.id)!.statuts[d]);
      expect(p.journal.some(e => e.type === "inscription" && /liste d'attente|Repêché/.test(e.texte))).toBe(true);
    }
  });

  it("une inscription envoyée est validée par l'organisateur quelques jours plus tard", () => {
    let p = partie();
    const t = tournoiOrdinaire(p);
    p = inscrire(p, t.id, ["simple"]);
    expect(inscriptionA(p, t.id)).toMatchObject({ envoyee: "2026-09-01", statuts: { simple: "envoyee" } });
    p = avancerSemaine(p);
    expect(inscriptionA(p, t.id)!.statuts.simple).toBe("validee");
    expect(p.journal.some(e => e.type === "inscription" && /validée/.test(e.texte))).toBe(true);
  });

  it("un tableau par jour : pas de simple et de mixte le même samedi", () => {
    const p = partie();
    const trois = tournoisAVenir(p).find(t => t.disciplines.length === 3 && t.series.includes("D7") && etatInscription(p, t, "simple") === "ouverte")!;
    expect(() => inscrire(p, trois.id, ["simple", "mixte"])).toThrow(/même jour/);
    expect(inscrire(p, trois.id, ["simple", "double"]).inscriptions).toHaveLength(1);
  });

  it("samedi à un tournoi, dimanche à un autre, mais pas deux tableaux le même jour", () => {
    // une partie dont un week-end proche a deux tournois ouverts aux D7
    const ouverts = (p: Partie, samedi: string) =>
      tournoisAVenir(p).filter(t => t.date === samedi && t.disciplines.every(d => etatInscription(p, t, d) === "ouverte"));
    let p = partie(1), samedi: string | undefined;
    for (let g = 1; g < 50 && !samedi; g++) {
      p = partie(g);
      samedi = samedisDeLaSaison().find(s => ouverts(p, s).length >= 2);
    }
    const [a, b] = ouverts(p, samedi!);
    const dSamediA = a.disciplines.find(d => jourDuTableau(a, d) === 0)!;
    const dDimancheB = b.disciplines.find(d => jourDuTableau(b, d) === 1)!;
    const dSamediB = b.disciplines.find(d => jourDuTableau(b, d) === 0)!;
    const q = inscrire(p, a.id, [dSamediA]);
    expect(inscrire(q, b.id, [dDimancheB]).inscriptions).toHaveLength(2);
    expect(() => inscrire(q, b.id, [dSamediB])).toThrow(/déjà inscrit ce jour-là/);
  });
});

describe("tirage et tournoi", () => {
  it("la semaine du tournoi, le tirage donne le tableau et la place de tête de série ; le résultat suit le tirage", () => {
    let p = partie();
    const t = tournoiOrdinaire(p);
    const [q, partenaire] = avecPartenaire(p, t);
    p = inscrire(q, t.id, ["simple", "double"], { double: partenaire });
    p = avancerJusqua(p, plusJours(t.date, -5));  // lundi de la semaine du tournoi
    const tirages = inscriptionA(p, t.id)!.tirages!;
    expect(tirages.simple!.teteDeSerie).toBeGreaterThanOrEqual(1);
    expect(tirages.double!.partenaire).toBeDefined();
    expect(p.journal.some(e => e.type === "tirage")).toBe(true);
    const cotesAvant = p.cotes;
    p = avancerSemaine(p);
    const resultats = p.resultats.filter(r => r.tournoi === libelleTournoi(t));
    expect(resultats.map(r => r.date)).toEqual([dateDuTableau(t, "simple"), dateDuTableau(t, "double")]);
    expect(resultats[0].teteDeSerie).toBe(tirages.simple!.teteDeSerie);
    expect(p.cotes).toEqual(cotesAvant);  // lundi : pas encore de mise à jour
    const points = p.pointsEnAttente;
    p = avancerSemaine(p);  // passe le mercredi soir
    expect(p.cotes.simple).toBe(cotesAvant.simple + points.simple);
  });

  it("le samedi pèse sur la forme du dimanche, et le week-end sur la semaine suivante", () => {
    let p = partie();
    const t = tournoiOrdinaire(p);
    const base = avancerJusqua(p, plusJours(t.date, -5));
    const [q, partenaire] = avecPartenaire(p, t);
    const avec = avancerSemaine(avancerJusqua(inscrire(q, t.id, ["simple", "double"], { double: partenaire }), plusJours(t.date, -5)));
    const sans = avancerSemaine(base);
    expect(lectureForme(avec).fatigue).toBeGreaterThan(lectureForme(sans).fatigue);
    const r = avec.resultats.filter(x => x.tournoi === libelleTournoi(t));
    expect(r[1].matchs[0].forme).toBeLessThan(r[0].matchs[0].forme + 1);
    p = avec;
  });

  it("au fil d'une saison : tantôt tête de série, tantôt outsider", () => {
    let p = definirProgramme(partie(6), programme(["mardi", "midi-1"]));
    while (!p.terminee) p = avancerSemaine(inscriptionConseillee(p));
    const places = p.resultats.filter(r => !r.interclubs).map(r => r.teteDeSerie / r.inscrits);
    expect(Math.min(...places)).toBeLessThan(0.25);
    expect(Math.max(...places)).toBeGreaterThan(0.75);
  });
});

describe("jour par jour et journée de tournoi", () => {
  it("avancer d'un jour : le mardi d'entraînement passe, on est mercredi", () => {
    const p = avancerJour(partie());
    expect(p.date).toBe("2026-09-02");
    expect(p.journee).toBeNull();
  });

  it("avancer jusqu'au tournoi s'arrête le matin du tableau, puis on joue match par match", () => {
    let p = partie();
    const t = tournoiOrdinaire(p);
    p = inscrire(p, t.id, ["simple"]);
    p = avancerJusquAuTournoi(p);
    expect(p.date).toBe(dateDuTableau(t, "simple"));
    // le prochain match à jouer est celui du joueur
    expect(p.journee!.resultat.matchs[p.journee!.revele]).toEqual(prochainMatchDuJoueur(p));
    // la journée bloque l'avancée tant qu'elle n'est pas terminée
    expect(avancerJour(p)).toBe(p);
    const premier = prochainMatchDuJoueur(p)!;
    p = jouerProchainMatch(p);
    const joues = p.journee!.resultat.matchs.slice(0, p.journee!.revele);
    expect(joues).toContainEqual(premier);
    // le tableau s'arrête juste avant le prochain match du joueur : son adversaire est connu
    const suivant = prochainMatchDuJoueur(p);
    if (suivant) expect(p.journee!.resultat.matchs[p.journee!.revele]).toEqual(suivant);
    while (prochainMatchDuJoueur(p)) p = jouerProchainMatch(p);
    expect(p.journee!.revele).toBe(p.journee!.resultat.matchs.length);
    const avant = p.resultats.length;
    p = terminerJournee(p);
    expect(p.journee).toBeNull();
    expect(p.resultats.length).toBe(avant + 1);
    expect(p.date).toBe(plusJours(dateDuTableau(t, "simple"), 1));
  });

  it("jouer la journée match par match ou d'un bloc donne le même résultat", () => {
    let p = partie(8);
    const t = tournoiOrdinaire(p);
    p = avancerJusquAuTournoi(inscrire(p, t.id, ["simple"]));
    let pas = p;
    while (prochainMatchDuJoueur(pas)) pas = jouerProchainMatch(pas);
    expect(terminerJournee(pas).resultats).toEqual(terminerJournee(p).resultats);
  });
});

describe("forme : historique et projection", () => {
  it("chaque journée passée laisse un point d'historique (forme du matin, charge du jour)", () => {
    const p = avancerSemaine(partie());
    expect(p.historiqueForme).toHaveLength(6);
    expect(p.historiqueForme![0]).toMatchObject({ date: "2026-09-01", charge: 600 });
  });

  it("la projection part de la forme du jour et suit le programme prévu", () => {
    const p = partie();
    const base = projeterForme(p, 42);
    expect(base[0].forme).toBe(Math.round(lectureForme(p).forme));
    const charge = projeterForme(definirProgramme(p, programme(["mardi", "midi-1", "midi-4"], { 5: [{ id: "footing" }] })), 42);
    expect(charge.at(-1)!.condition).toBeGreaterThan(base.at(-1)!.condition);
  });

  it("un tournoi inscrit apparaît dans la projection comme une journée de matchs", () => {
    let p = partie();
    const t = tournoiOrdinaire(p);
    p = inscrire(p, t.id, ["simple", "double"]);
    const jour = projeterForme(p, 60).find(x => x.date === dateDuTableau(t, "simple"))!;
    expect(jour.charge).toBe(CHARGE_JOURNEE_TOURNOI);
    expect(jour.tournoi).toContain("simple");
  });
});

describe("une saison complète", () => {
  it("se joue jusqu'au 30 juin, avec un journal et un bilan", () => {
    let p = definirProgramme(partie(3), programme(["mardi", "midi-1", "midi-4"]));
    let semaines = 0;
    while (!p.terminee && semaines < 60) { p = avancerSemaine(inscriptionConseillee(p)); semaines++; }
    expect(p.terminee).toBe(true);
    expect(semaines).toBeLessThanOrEqual(44);
    expect(p.resultats.length).toBeGreaterThan(10);
    expect(p.journal.at(-1)!.texte).toMatch(/Fin de saison/);
  });
});

describe("les membres du club en tournoi", () => {
  it("au fil des tournois, des membres du club s'inscrivent dans les mêmes tableaux que le joueur", () => {
    let p = definirProgramme(partie(3), programme(["mardi", "midi-1"]));
    while (p.date < "2027-02-01" && !p.terminee) p = avancerSemaine(inscriptionConseillee(p, ["simple", "double", "mixte"]));
    const membres = new Set(p.effectif.map(m => m.nom));
    const tirages = p.inscriptions.flatMap(i => Object.values(i.tirages ?? {}));
    // les adversaires venus du club (sigle GAB38) sont bien des membres (les noms génériques ont des homonymes ailleurs)
    const duClub = tirages.flatMap(t => t!.adversaires).filter(a => a.clubs.includes("GAB38"));
    expect(tirages.length).toBeGreaterThan(5);
    expect(duClub.length).toBeGreaterThan(0);
    expect(duClub.every(a => a.noms.some((n, i) => a.clubs[i] === "GAB38" && membres.has(n)))).toBe(true);
  }, 120000);
});

describe("partenaires empêchés", () => {
  it("un partenaire blessé n'est pas proposé, mais apparaît avec la raison", () => {
    const p0 = partie();
    const t = tournoiOrdinaire(p0);
    const m = p0.effectif.find(x => x.genre === "homme" && !x.jeune && t.series.includes(classementsMembre(x).double))!;
    const date = dateDuTableau(t, "double");
    const p = { ...p0, relations: { ...p0.relations, [m.id]: { affinite: 80, seances: 10, matchs: 5 } },
      blessuresMembres: [...(p0.blessuresMembres ?? []), { id: m.id, type: "entorse" as const, nom: "Entorse de la cheville", debut: plusJours(date, -3), fin: plusJours(date, 10), estimation: [plusJours(date, 5), plusJours(date, 12)] as [string, string] }] };
    expect(partenairesPossibles(p, t, "double").some(x => x.id === m.id)).toBe(false);
    expect(partenairesEmpeches(p, t, "double").find(x => x.membre.id === m.id)?.raison).toMatch(/blessé/);
  });
});
