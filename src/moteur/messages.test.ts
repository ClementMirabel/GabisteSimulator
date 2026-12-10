import { ESTOMPE_HEBDO, SEUIL_PARTENAIRE } from "./relations";
import { describe, expect, it } from "vitest";
import { plusJours } from "./calendrier";
import { classementsMembre } from "./effectif";
import { DIRECTEUR_SPORTIF, messageEntraineur, messagePartenaire, nonLus, prenomDe, type BilanTournoi } from "./messages";
import { avancerJourAuto, avancerJusquAuTournoi, avancerSemaine, etatSondage, inscrire, lireFil, nouvellePartie, programmeDuJour, tournoisAVenir, voterSondage, type Partie } from "./partie";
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
    // le fil du président : le mail de bienvenue et celui des dates de la saison
    expect(nonLus(lireFil(p, "president").messages)).toBe(p.messages!.length - p.messages!.filter(m => m.fil === "president").length);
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
    // (sans les messages de sélection : un capitaine du départemental peut aussi l'intégrer à son équipe)
    const whatsapp = p.messages!.filter(m => m.canal === "whatsapp" && !m.id.includes("connaissance") && !m.id.includes("selection") && habitues.some(h => h.id === m.fil));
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

describe("sondage de présence du mois", () => {
  it("quatre jours avant la fin du mois, Jordan poste sur le groupe du créneau un sondage des séances du mois suivant ; voter règle le programme", () => {
    let p = partie();
    while (p.date < "2026-09-27") p = avancerJourAuto(p);
    const sondages = p.messages!.filter(m => m.action?.type === "sondage-presence");
    expect(sondages.length).toBeGreaterThan(0);
    for (const m of sondages) {
      expect(m.date).toBe("2026-09-26");
      expect(m.fil.startsWith("groupe-creneau-")).toBe(true);
      expect(m.de).toBe(DIRECTEUR_SPORTIF);
    }
    const s = sondages[0], a = s.action as { creneau: string; dates: string[] };
    expect(a.dates.length).toBeGreaterThanOrEqual(4);
    expect(a.dates.every(d => d.startsWith("2026-10-"))).toBe(true);
    const etat = etatSondage(p, s.id)!;
    expect(etat.every(l => l.ouvert && l.votes > 0)).toBe(true);
    // il suivait le créneau : décocher une séance l'en retire ce jour-là seulement, recocher revient à la semaine type
    const d = a.dates[1], venait = programmeDuJour(p, d).creneaux.includes(a.creneau);
    const q = voterSondage(p, s.id, d);
    expect(programmeDuJour(q, d).creneaux.includes(a.creneau)).toBe(!venait);
    expect(programmeDuJour(q, a.dates[2]).creneaux.includes(a.creneau)).toBe(programmeDuJour(p, a.dates[2]).creneaux.includes(a.creneau));
    const r = voterSondage(q, s.id, d);
    expect(r.programme.exceptions[d]).toBeUndefined();
    expect(() => voterSondage(p, s.id, "2026-09-01")).toThrow();
  });
});

