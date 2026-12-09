import { ESTOMPE_HEBDO, SEUIL_PARTENAIRE } from "./relations";
import { describe, expect, it } from "vitest";
import { plusJours } from "./calendrier";
import { classementsMembre } from "./effectif";
import { messageEntraineur, messagePartenaire, nonLus, prenomDe, type BilanTournoi } from "./messages";
import { avancerJusquAuTournoi, avancerSemaine, inscrire, lireFil, nouvellePartie, tournoisAVenir, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";

const partie = (graine = 1) => nouvellePartie({ nom: "Camille Roux", genre: "femme", attributs: PROFIL_D7 }, graine);
const bilan = (b: Partial<BilanTournoi>): BilanTournoi =>
  ({ tournoi: "Tournoi de Voiron", tableau: "Simple D7", stade: "poule", victoires: 1, defaites: 2, points: -5, teteDeSerie: 3, ...b });

describe("téléphone", () => {
  it("à l'arrivée : le mail de bienvenue du président et l'accueil sur le groupe du club, non lus", () => {
    const p = partie();
    const mail = p.messages!.find(m => m.canal === "mail")!;
    expect(mail.objet).toContain("Camille");
    expect(mail.texte).toContain("classée");
    expect(p.messages!.filter(m => m.fil === "groupe-club").length).toBeGreaterThanOrEqual(2);
    expect(nonLus(p.messages)).toBe(p.messages!.length);
    expect(nonLus(lireFil(p, "president").messages)).toBe(p.messages!.length - 1);
  });

  it("mêmes messages pour une même partie", () => {
    expect(partie(4).messages).toEqual(partie(4).messages);
  });

  it("un membre qui accepte de jouer avec le joueur le lui propose sur WhatsApp, en double ou en mixte", () => {
    const p = partie();
    const homme = p.effectif.find(m => m.genre === "homme")!, femme = p.effectif.find(m => m.genre === "femme")!;
    expect(messagePartenaire(homme, "femme", "Camille Roux", "2026-10-01")).toMatchObject({ canal: "whatsapp", fil: homme.id, titreFil: homme.nom });
    expect(messagePartenaire(homme, "femme", "Camille Roux", "2026-10-01").texte).toContain("mixte");
    expect(messagePartenaire(femme, "femme", "Camille Roux", "2026-10-01").texte).toContain("double");
  });

  it("quand l'affinité passe le seuil après une séance, le membre écrit sur WhatsApp", () => {
    let p: Partie = partie();
    // presque partants : tous les habitués du mardi
    const habitues = p.effectif.filter(m => m.creneaux?.includes("mardi"));
    p = { ...p, relations: Object.fromEntries(habitues.map(m => [m.id, { affinite: 39, seances: 10, matchs: 0 }])) };
    p = avancerSemaine(p);
    const whatsapp = p.messages!.filter(m => m.canal === "whatsapp" && !m.id.includes("connaissance") && habitues.some(h => h.id === m.fil));
    expect(whatsapp.length).toBeGreaterThan(0);
    // le seuil est passé à la séance ; l'estompe de fin de semaine peut le faire repasser juste en dessous
    for (const m of whatsapp) expect(p.relations[m.fil].affinite).toBeGreaterThanOrEqual(SEUIL_PARTENAIRE - ESTOMPE_HEBDO);
  });

  it("l'entraîneur salue un titre, une finale, un exploit ou un gros gain de points ; rien après un tournoi ordinaire", () => {
    expect(messageEntraineur("Camille Roux", bilan({ stade: "vainqueur" }), "2026-10-04")?.canal).toBe("whatsapp");
    expect(messageEntraineur("Camille Roux", bilan({ stade: "finale" }), "2026-10-04")).not.toBeNull();
    expect(messageEntraineur("Camille Roux", bilan({ plusBelleVictoire: { adversaires: "Léa Martin", chances: 22 } }), "2026-10-04")?.texte).toContain("Léa Martin");
    expect(messageEntraineur("Camille Roux", bilan({ points: 35, stade: "quart" }), "2026-10-04")).not.toBeNull();
    expect(messageEntraineur("Camille Roux", bilan({}), "2026-10-04")).toBeNull();
  });

  it("le tirage d'un tournoi envoie la convocation de l'organisateur par mail", () => {
    let p = partie(2);
    const t = tournoisAVenir(p).find(x => x.date > "2026-09-20" && x.disciplines.includes("simple") && x.series.includes(classementsMembre({ cotes: p.cotes, genre: "femme" }).simple))!;
    p = inscrire(p, t.id, ["simple"]);
    p = avancerJusquAuTournoi(p);
    const convocation = p.messages!.find(m => m.fil === `orga-${t.id}`);
    expect(convocation?.objet).toMatch(/^Convocation/);
    expect(convocation!.date <= plusJours(t.date, 0)).toBe(true);
  });

  it("le prénom se lit dans « Simon COGNET » comme dans « COGNET Simon »", () => {
    expect(prenomDe("Simon COGNET")).toBe("Simon");
    expect(prenomDe("COGNET Simon")).toBe("Simon");
  });
});
