import { describe, expect, it } from "vitest";
import { plusJours, jourSemaine } from "./calendrier";
import { attributsUniformes } from "./attributs";
import { chancesChangement } from "./entraineur";
import {
  avancerJour, avancerJourAuto, creneauxAttribues, meilleurClassement, creneauxSuivisLe, definirProgramme, demanderChangementCreneaux, invitationEnAttente, nouvellePartie,
  repondre, type Partie,
} from "./partie";

const partie = (profil: "adulte" | "jeune" = "adulte", graine = 1) =>
  nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(54), profil }, graine);
const classe = (p: Partie, c: Partie["classements"]["simple"]): Partie => ({ ...p, classements: { simple: c, double: c, mixte: c } });

describe("créneaux attribués", () => {
  it("à l'arrivée : le mardi pour un adulte, le mardi et le mercredi jeunes pour un jeune", () => {
    expect(creneauxAttribues(partie())).toEqual(["mardi"]);
    expect(creneauxAttribues(partie("jeune"))).toEqual(["mardi", "jeunes-mercredi"]);
  });

  it("un créneau ouvert mais pas attribué ne se suit pas, même coché", () => {
    const p = definirProgramme(classe(partie(), "R5"), { creneaux: ["mardi", "mercredi-hommes"], perso: {}, exceptions: {} });
    const mercredi = [0, 1, 2, 3, 4, 5, 6].map(i => plusJours(p.date, i)).find(d => jourSemaine(d) === 3)!;
    expect(creneauxSuivisLe(p, mercredi)).toEqual([]);
  });

  it("un créneau qui s'ouvre : invitation de l'entraîneur, il faut répondre pour continuer ; accepter l'ajoute à la semaine", () => {
    let p = avancerJour(classe(partie(), "R5"));
    const invitation = invitationEnAttente(p)!;
    expect(invitation).toMatchObject({ fil: "coach-jordan", canal: "whatsapp", action: { type: "creneau", creneau: "mercredi-hommes" } });
    expect(avancerJour(p)).toBe(p);
    p = repondre(p, invitation.id, "oui");
    expect(creneauxAttribues(p)).toEqual(["mardi", "mercredi-hommes"]);
    expect(p.programme.creneaux).toContain("mercredi-hommes");
    expect(p.messages!.filter(m => m.fil === "coach-jordan").map(m => m.moi ?? false)).toEqual([false, true, false]);
    expect(avancerJour(p).date).not.toBe(p.date);
  });

  it("refuser : rien ne change, et le même créneau n'est plus proposé", () => {
    let p = avancerJour(classe(partie(), "R5"));
    p = repondre(p, invitationEnAttente(p)!.id, "non");
    expect(creneauxAttribues(p)).toEqual(["mardi"]);
    for (let i = 0; i < 7; i++) p = avancerJour(p);
    expect(p.messages!.filter(m => m.action?.type === "creneau")).toHaveLength(1);
  });

  it("avec trois créneaux, accepter veut dire en laisser un", () => {
    // un jeune R5 : mardi et mercredi jeunes attribués, puis on lui en a attribué un troisième
    let p: Partie = { ...classe(partie("jeune"), "R5"), creneauxAttribues: ["mardi", "jeunes-mercredi", "jeunes-lundi"], creneauxProposes: ["mardi", "jeunes-mercredi", "jeunes-lundi", "jeunes-jeudi"] };
    p = avancerJour(p);
    const invitation = invitationEnAttente(p)!;
    expect(invitation.choix!.map(c => c.id)).toEqual(["remplacer:mardi", "remplacer:jeunes-mercredi", "remplacer:jeunes-lundi", "non"]);
    p = repondre(p, invitation.id, "remplacer:jeunes-mercredi");
    expect(creneauxAttribues(p)).toHaveLength(3);
    expect(creneauxAttribues(p)).not.toContain("jeunes-mercredi");
    expect(creneauxAttribues(p)).toContain((invitation.action as { creneau: string }).creneau);
  });
});

describe("demande de changement au directeur sportif", () => {
  it("le message part à Jordan ; réponse le lendemain ; si c'est oui, effet le lundi suivant", () => {
    // un vrai R5 ou R4 (le classement est recalculé chaque mercredi d'après la cote)
    const niveau = [60, 62, 64, 66, 68, 70].map(n => nouvellePartie({ nom: "Camille Roux", genre: "homme", attributs: attributsUniformes(n), profil: "adulte" }, 1))
      .find(x => ["R5", "R4"].includes(meilleurClassement(x)))!;
    let p: Partie = { ...niveau, creneauxProposes: ["mardi", "mercredi-hommes"], entraineur: { confiance: 90, presences: 20, absences: 0, retours: 5 } };
    p = demanderChangementCreneaux(p, ["mercredi-hommes"]);
    expect(p.messages!.at(-1)).toMatchObject({ moi: true, fil: "coach-jordan" });
    expect(p.messages!.at(-1)!.texte).toContain("le mercredi 18h30");
    expect(() => demanderChangementCreneaux(p, ["mardi", "mercredi-hommes"])).toThrow();
    p = avancerJourAuto(avancerJourAuto(p));
    const demande = p.demandesCreneaux!.at(-1)!;
    expect(demande.reponse).toBeDefined();
    if (demande.reponse === "acceptee") {
      expect(jourSemaine(demande.effet!)).toBe(1);
      while (p.date < demande.effet!) p = avancerJourAuto(p);
      expect(creneauxAttribues(p)).toEqual(["mercredi-hommes"]);
    }
  });

  it("refus des créneaux pas encore à son niveau, de plus de trois créneaux, ou des mêmes créneaux", () => {
    const p = partie();
    expect(() => demanderChangementCreneaux(p, ["jeudi"])).toThrow(/niveau/);
    expect(() => demanderChangementCreneaux(p, ["mardi"])).toThrow(/déjà/);
    expect(() => demanderChangementCreneaux(classe(p, "N3"), ["mardi", "mercredi-hommes", "jeudi", "midi-1"])).toThrow(/1 à 3/);
  });

  it("la confiance et l'assiduité aident, les demandes à répétition agacent", () => {
    expect(chancesChangement(80, 0.95, 0)).toBeGreaterThan(chancesChangement(30, 0.8, 0));
    expect(chancesChangement(80, 0.5, 0)).toBeLessThan(chancesChangement(80, 0.95, 0));
    expect(chancesChangement(80, 0.95, 2)).toBeLessThan(chancesChangement(80, 0.95, 0) - 0.4);
  });
});
