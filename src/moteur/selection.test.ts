import { describe, expect, it } from "vitest";
import { plusJours } from "./calendrier";
import { SUIVI_INITIAL } from "./entraineur";
import { avancerJour, etatSelection, matchsICDuJoueur, nouvellePartie, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { AFFINITE_SOUTIEN, SEMAINES_TRIMESTRE, auDessusDesTitulaires, equipeAuDessus, titulairesVises } from "./selection";
import { attributsUniformes } from "./attributs";

const partie = (attributs = PROFIL_D7, graine = 1) => nouvellePartie({ nom: "Moi", genre: "homme", attributs }, graine);
const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJour(p); return p; };
/** un joueur faible, sous les titulaires de l'équipe 6 */
const faible = () => partie(attributsUniformes(38));

describe("sélection en interclubs", () => {
  it("on monte d'une équipe à la fois : sans équipe, on vise l'équipe 6", () => {
    expect(equipeAuDessus(null)).toBe(6);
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
    const premiere = p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres[0].date;
    expect(matchsICDuJoueur(p, premiere).length).toBeGreaterThan(0);
    p = jusquA(p, plusJours(premiere, 1));
    expect(p.messages!.some(m => m.fil === "equipe-6" && /Compo/.test(m.texte))).toBe(true);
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
    expect(etatSelection(p)).toMatchObject({ proche: true, auDessus: { oui: false } });
    expect(jusquA(p, "2026-09-03").equipe).toBeNull();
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
    expect(p.equipe).toBeNull();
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
});
