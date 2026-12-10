import { describe, expect, it } from "vitest";
import { plusJours } from "./calendrier";
import { SUIVI_INITIAL } from "./entraineur";
import {
  avancerJour, avancerJourAuto, avancerJusquAuLundi, avancerJusquAuTournoi, etatSelection, jouerProchainMatchIC, matchsICDuJoueur, nouvellePartie, prochainMatchICDuJoueur, saisonSuivante, terminerJourneeIC,
  type Partie,
} from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { AFFINITE_SOUTIEN, DEPANNAGES_SOUTIEN, SEMAINES_TRIMESTRE, auDessusDesTitulaires, equipeAuDessus, titulairesVises } from "./selection";
import { attributsUniformes } from "./attributs";

const partie = (attributs = PROFIL_D7, graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs }, graine);
const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJourAuto(p); return p; };
/** la première rencontre de l'équipe 6 où le joueur est réellement aligné (des absents peuvent le priver de partenaire) */
const premiereRencontreJouee = (p: Partie) =>
  [...new Set(p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres.map(r => r.date))].find(d => matchsICDuJoueur(p, d).length > 0)!;

/** un joueur faible, sous les titulaires de l'équipe 6 */
const faible = () => partie(attributsUniformes(38));

describe("sélection en interclubs", () => {
  it("on monte d'une équipe à la fois : sans équipe, la dernière (le départemental)", () => {
    expect(equipeAuDessus(null)).toBe(10);
    expect(equipeAuDessus(3)).toBe(2);
    expect(equipeAuDessus(1)).toBeNull();
  });

  it("le titulaire visé est celui du simple 2 et du mixte 2 de son genre", () => {
    const p = partie();
    const t = titulairesVises(p.effectif, 6, "homme");
    expect(t.simple && t.mixte).toBeTruthy();
    expect(p.effectif.find(m => m.id === t.simple!.id)!.genre).toBe("homme");
    expect(auDessusDesTitulaires({ simple: t.simple!.cote + 1, double: 0, mixte: 0 }, t)).toMatchObject({ simple: true, oui: true });
    expect(auDessusDesTitulaires({ simple: 0, double: 0, mixte: 0 }, t).oui).toBe(false);
  });

  it("un joueur déjà au-dessus d'un titulaire à son arrivée intègre l'équipe 6 dès septembre et y joue", () => {
    let p = partie();
    expect(etatSelection(p)!.auDessus.oui).toBe(true);
    p = jusquA(p, "2026-09-03");
    expect(p.equipe).toBe(6);
    expect(p.messages!.some(m => m.fil === "equipe-6")).toBe(true);
    // la veille de la première rencontre, la composition ; le jour venu, ses matchs comptent
    const premiere = premiereRencontreJouee(p);
    expect(matchsICDuJoueur(p, premiere).length).toBeGreaterThan(0);
    p = jusquA(p, plusJours(premiere, 1));
    expect(p.messages!.some(m => m.fil === "equipe-6" && /compo/i.test(m.texte))).toBe(true);
    expect(p.journal.some(e => e.type === "interclubs" && e.texte.startsWith("Tes matchs"))).toBe(true);
  });

  it("sous les titulaires, pas de sélection par le classement", () => {
    const p = jusquA(faible(), "2026-10-01");
    expect(p.equipe).toBeNull();
    expect(etatSelection(p)!.semaines).toBe(0);
  });

  /** un joueur juste sous le titulaire du mixte 2 de l'équipe 6 : pas assez pour le classement, assez proche pour un soutien */
  const justeEnDessous = (): Partie => {
    const p = partie();
    const t = titulairesVises(p.effectif, 6, "homme");
    return { ...p, cotes: { simple: 900, double: 900, mixte: t.mixte!.cote - 80 }, selection: { equipeVisee: 6, semainesAuDessus: 0 } };
  };

  it("un partenaire de l'équipe du dessus qui apprécie le joueur le fait entrer, si son niveau est proche", () => {
    let p = justeEnDessous();
    // sans soutien, pas l'équipe 6 : au mieux une équipe du départemental
    expect(jusquA(p, "2026-09-03").equipe ?? 99).toBeGreaterThan(6);
    const coequipier = p.effectif.find(m => m.equipe === 6)!;
    p = { ...p, relations: { [coequipier.id]: { affinite: AFFINITE_SOUTIEN + 5, seances: 30, matchs: 4 } } };
    p = jusquA(p, "2026-09-03");
    expect(p.equipe).toBe(6);
    expect(p.messages!.some(m => m.fil === coequipier.id && /recommandé|parlé de toi/.test(m.texte))).toBe(true);
  });

  it("l'entraîneur peut recommander un joueur assidu à qui il fait confiance", () => {
    let p: Partie = { ...justeEnDessous(), entraineur: { ...SUIVI_INITIAL, confiance: 80, presences: 10, absences: 0 } };
    p = jusquA(p, "2026-09-03");
    expect(p.equipe).toBe(6);
    expect(p.journal.some(e => /recommandation de l'entraîneur/.test(e.texte))).toBe(true);
  });

  it("trop loin des titulaires, ni partenaire ni entraîneur ne suffisent", () => {
    const loin = faible();
    const coequipier = loin.effectif.find(m => m.equipe === 6)!;
    const p = jusquA({
      ...loin, entraineur: { ...SUIVI_INITIAL, confiance: 90, presences: 10, absences: 0 },
      relations: { [coequipier.id]: { affinite: 95, seances: 30, matchs: 10 } },
    }, "2026-09-03");
    // pas l'équipe 6 : au mieux le départemental
    expect(p.equipe ?? 99).toBeGreaterThan(6);
  });

  /** en équipe 6, niveau proche de l'équipe 5 (par le double) mais sous ses titulaires du simple 2 et du mixte 2 */
  const procheDeLa5 = () => {
    const p = jusquA(partie(), "2026-09-03");
    expect(p.equipe).toBe(6);
    return { ...p, cotes: { simple: 0, double: 3000, mixte: 0 } };
  };

  it("en équipe, en cours de saison, ni partenaire, ni entraîneur, ni dépannages réussis ne font monter", () => {
    const base = procheDeLa5();
    const ami = base.effectif.find(m => m.equipe === 5)!;
    let p: Partie = {
      ...base, entraineur: { ...SUIVI_INITIAL, confiance: 90, presences: 10, absences: 0 },
      relations: { ...base.relations, [ami.id]: { affinite: 95, seances: 30, matchs: 10, victoires: 8 } },
      selection: { ...base.selection!, depannagesConcluants: { 5: 3 } },
    };
    expect(etatSelection(p)).toMatchObject({ proche: true, auDessus: { oui: false } });
    p = jusquA(p, plusJours(p.date, 21));
    expect(p.equipe).toBe(6);
  });

  it("à l'intersaison, le capitaine du dessus fait le bilan : plusieurs dépannages réussis et un niveau proche suffisent", () => {
    const fin = (depannages: number): Partie => ({ ...procheDeLa5(), terminee: true, selection: { equipeVisee: 5, semainesAuDessus: 0, depannagesConcluants: { 5: depannages } } });
    expect(saisonSuivante(fin(DEPANNAGES_SOUTIEN - 1)).equipe).toBe(6);
    const q = saisonSuivante(fin(DEPANNAGES_SOUTIEN));
    expect(q.equipe).toBe(5);
    expect(q.equipeDebutSaison).toBe(5);
    expect(q.selection?.depannagesConcluants).toEqual({});
    expect(q.journal.some(e => /Sélection pour la nouvelle saison : tu intègres l'équipe 5/.test(e.texte))).toBe(true);
  });

  it("un trimestre au-dessus du titulaire suffit pour l'équipe suivante", () => {
    let p = jusquA(partie(), "2026-09-03");
    expect(p.equipe).toBe(6);
    const t = titulairesVises(p.effectif, 5, "homme");
    // un joueur qui serait au-dessus du simple 2 de l'équipe 5 depuis 12 semaines
    p = { ...p, cotes: { ...p.cotes, simple: t.simple!.cote + 50 }, selection: { equipeVisee: 5, semainesAuDessus: SEMAINES_TRIMESTRE - 1 } };
    p = jusquA(p, plusJours(p.date, 7));
    expect(p.equipe).toBe(5);
  });

  it("une journée d'interclubs se joue match par match : arrêt le matin, matchs dévoilés jusqu'au sien, puis résultats", () => {
    let p = jusquA(partie(), "2026-09-03");
    const premiere = premiereRencontreJouee(p);
    p = jusquA(p, premiere);
    p = avancerJour(p);
    expect(p.date).toBe(premiere);
    expect(p.journeeIC).toBeTruthy();
    expect(avancerJour(p)).toBe(p);
    const j = p.journeeIC!;
    expect(j.revele).toBe(0);
    expect(j.ordre.some(m => m.joueur)).toBe(true);
    // seules les rencontres de son équipe sont à l'écran
    const poule = j.interclubs.poules.find(x => x.equipeGab === 6)!;
    for (const m of j.ordre) expect(JSON.stringify(poule.rencontres.find(r => r.id === m.rencontre))).toContain("gab-6");
    // le premier « jouer » dévoile tout jusqu'à son premier match inclus
    const prochain = prochainMatchICDuJoueur(p)!;
    p = jouerProchainMatchIC(p);
    expect(p.journeeIC!.revele).toBe(prochain.index + 1);
    // rien n'est encore appliqué tant que la journée n'est pas terminée
    expect(p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres.find(r => r.date === premiere)!.jouee).toBe(false);
    const avant = p.pointsEnAttente;
    p = terminerJourneeIC(p);
    expect(p.journeeIC).toBeNull();
    expect(p.date).toBe(plusJours(premiere, 1));
    expect(p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres.find(r => r.date === premiere)!.jouee).toBe(true);
    expect(p.pointsEnAttente).not.toEqual(avant);
    expect(p.historiqueForme!.at(-1)).toMatchObject({ date: premiere, tournoi: "Interclubs" });
  });

  it("« jusqu'au prochain match » s'arrête aussi le matin d'une rencontre", () => {
    const p = avancerJusquAuTournoi(jusquA(partie(), "2026-09-03"));
    expect(p.journeeIC ?? p.journee).toBeTruthy();
  });

  it("« semaine suivante » s'arrête le matin d'une rencontre pour la jouer", () => {
    let p = jusquA(partie(), "2026-09-03");
    const premiere = premiereRencontreJouee(p);
    p = jusquA(p, plusJours(premiere, -6));  // la semaine de la rencontre
    // on relance après chaque arrêt sur un événement majeur, jusqu'au matin de la rencontre
    for (let i = 0; i < 10 && !p.journeeIC && p.date <= premiere; i++) p = avancerJusquAuLundi(p);
    expect(p.journeeIC?.date).toBe(premiere);
    expect(avancerJusquAuLundi(p)).toBe(p);
  });
});
