import { describe, expect, it } from "vitest";
import { attributsDeDepart, creneauxDisponibles, incarnerMembre, membresIncarnables, nouvellePartie, semaineEncadree } from "./partie";
import { CRENEAUX_GAB, creneauxAccessibles } from "./club";
import { nomDuSucces } from "./succes";
import { plusJours } from "./calendrier";

describe("jouabilité : départ, créneaux pour tous, rentrée", () => {
  it("un nouveau joueur commence D7, une nouvelle joueuse R6", () => {
    const h = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme"), profil: "etudiant" }, 3);
    const f = nouvellePartie({ nom: "Test F", genre: "femme", attributs: attributsDeDepart("femme"), profil: "etudiant" }, 3);
    expect(Object.values(h.classements)).toEqual(["D7", "D7", "D7"]);
    expect(Object.values(f.classements)).toEqual(["R6", "R6", "R6"]);
    expect(f.journal[0].texte).toMatch(/classée R6/);
    // un jeune espoir part de plus bas, avec l'entraînement jeunes du mercredi d'Elwenn (jusqu'à D7)
    const jh = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme", "jeune"), profil: "jeune" }, 3);
    const jf = nouvellePartie({ nom: "Test F", genre: "femme", attributs: attributsDeDepart("femme", "jeune"), profil: "jeune" }, 3);
    expect(Object.values(jh.classements)).toEqual(["D9", "D9", "D9"]);
    expect(Object.values(jf.classements)).toEqual(["D8", "D8", "D8"]);
    expect(creneauxDisponibles(jh).map(c => c.id)).toContain("jeunes-mercredi");
  });

  it("le Collectif progression accueille tous les niveaux adultes, encadré une semaine sur deux", () => {
    const collectifs = CRENEAUX_GAB.filter(c => c.alterne);
    expect(collectifs.map(c => [c.jour, c.debut, c.entraineur])).toEqual([[1, "19:45", "Elwenn HOUHA"], [4, "19:30", "Maud WICHER"]]);
    expect(creneauxAccessibles({ meilleurClassement: "P12", genre: "homme", equipe: null }).some(c => c.alterne)).toBe(true);
    expect(creneauxAccessibles({ meilleurClassement: "P12", genre: "homme", equipe: null, jeune: true }).some(c => c.alterne)).toBe(true);
    const p = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme") }, 5);
    const semaines = Array.from({ length: 6 }, (_, k) => semaineEncadree(p, plusJours("2026-09-07", 7 * k)));
    expect(semaines).toEqual(semaines.map((_, k) => (k % 2 === 0) === semaines[0]));
  });

  it("un membre incarné sous D7 a ses soirées au Collectif, et reçoit les dates de la saison", () => {
    const bas = membresIncarnables().find(m => !m.jeune && m.classements.every(c => /^(P|NC)/.test(c)))!;
    const p = incarnerMembre(bas.nom, 7);
    expect(creneauxDisponibles(p).some(c => c.alterne)).toBe(true);
    const mail = (p.messages ?? []).find(m => m.objet?.includes("dates à retenir"));
    expect(mail?.texte).toMatch(/Trophée des Alpes|Soirée d'intégration/);
  });

  it("les succès s'accordent au féminin", () => {
    expect(nomDuSucces("Classé R6", "femme")).toBe("Classée R6");
    expect(nomDuSucces("Champion régional", "femme")).toBe("Championne régionale");
    expect(nomDuSucces("Champion régional", "homme")).toBe("Champion régional");
  });
});

describe("le départemental : équipes 7 à 10", () => {
  it("les vraies poules d'ICBaD : D2, D3, deux D4 ; 5 matchs, en semaine le soir", async () => {
    const { genererInterclubs } = await import("./interclubs");
    const { creerHasard } = await import("./hasard");
    const { jourSemaine } = await import("./calendrier");
    const ic = genererInterclubs(creerHasard(3));
    expect(ic.poules.map(po => po.division)).toEqual(["N2", "PN", "R1", "R2", "R3", "PR2", "D2", "D3", "D4", "D4"]);
    for (const po of ic.poules.filter(x => x.equipeGab >= 7)) {
      expect(po.codes).toEqual(["SH1", "SD1", "DH1", "DD1", "DX1"]);
      expect(po.rencontres.every(r => jourSemaine(r.date) >= 1 && jourSemaine(r.date) <= 5)).toBe(true);
    }
  });

  it("une joueuse D7 entre au départemental dès la rentrée et y joue ses rencontres", async () => {
    const { PROFIL_D7 } = await import("./scenarios");
    const { avancerJourAuto } = await import("./partie");
    let p = nouvellePartie({ nom: "Test F", genre: "femme", attributs: PROFIL_D7 }, 1);
    while (p.date < "2027-01-31") p = avancerJourAuto(p);
    expect(p.equipe ?? 0).toBeGreaterThanOrEqual(7);
    expect(p.resultats.filter(r => r.interclubs).length).toBeGreaterThan(0);
  }, 120000);
});

describe("une ancienne sauvegarde, sans le départemental", () => {
  it("la saison se termine sans lui ; il se forme à la rentrée suivante, avec ses joueurs", async () => {
    const { avancerJourAuto, saisonSuivante } = await import("./partie");
    const neuve = nouvellePartie({ nom: "Test F", genre: "femme", attributs: attributsDeDepart("femme") }, 2);
    let p = {
      ...neuve,
      effectif: neuve.effectif.map(m => ((m.equipe ?? 0) >= 7 ? { ...m, equipe: null } : m)),
      interclubs: { ...neuve.interclubs, poules: neuve.interclubs.poules.filter(po => po.equipeGab <= 6) },
    };
    while (!p.terminee) p = avancerJourAuto(p);
    expect(p.equipe == null || p.equipe <= 6).toBe(true);
    p = saisonSuivante(p);
    expect(p.interclubs.poules.map(po => po.equipeGab)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const n of [7, 8, 9, 10]) expect(p.effectif.filter(m => m.equipe === n).length).toBeGreaterThanOrEqual(6);
  }, 180000);
});

describe("l'effectif au fil des saisons", () => {
  it("chacun prend un an : un junior 2 devient senior (adulte), un poussin passe benjamin", async () => {
    const { categorieSuivante, evoluerEffectif } = await import("./effectif");
    const { creerHasard } = await import("./hasard");
    expect(categorieSuivante("Poussin 2")).toBe("Benjamin 1");
    expect(categorieSuivante("Junior 2")).toBe("Senior");
    expect(categorieSuivante("Veteran 1")).toBe("Veteran 1");
    const p = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme") }, 4);
    const junior = p.effectif.find(m => m.categorie === "Junior 2")!;
    const apres = evoluerEffectif(creerHasard(1), [junior])[0];
    expect([apres.categorie, apres.jeune]).toEqual(["Senior", false]);
  });

  it("à l'intersaison, des membres partent et autant arrivent ; les proches restent, les équipes gardent leur taille", async () => {
    const { renouvelerEffectif } = await import("./effectif");
    const { creerHasard } = await import("./hasard");
    const p = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme") }, 4);
    const proches = new Set(p.effectif.slice(0, 50).map(m => m.id));
    const r = renouvelerEffectif(creerHasard(9), p.effectif, 1, proches);
    expect(r.effectif).toHaveLength(p.effectif.length);
    expect(r.partis.length).toBeGreaterThan(10);
    expect(r.partis.some(m => proches.has(m.id))).toBe(false);
    for (let n = 1; n <= 10; n++) expect(r.effectif.filter(m => m.equipe === n).length).toBe(p.effectif.filter(m => m.equipe === n).length);
    const partis = new Set(r.partis.map(m => m.id));
    expect(r.effectif.some(m => m.partenaireHabituel && partis.has(m.partenaireHabituel))).toBe(false);
  });
});

describe("deux créneaux à la même heure", () => {
  it("le mercredi de Jordan (17h) et celui d'Elwenn (17h30) se chevauchent ; le mardi adultes et le mardi jeunes non", async () => {
    const { chevauchent, CRENEAUX_GAB } = await import("./club");
    const c = (id: string) => CRENEAUX_GAB.find(x => x.id === id)!;
    expect(chevauchent(c("jeunes-mercredi"), c("jeunes-mercredi-elite"))).toBe(true);
    expect(chevauchent(c("mardi"), c("jeunes-mardi"))).toBe(false);
    expect(chevauchent(c("collectif-lundi"), c("jeunes-lundi"))).toBe(false);
  });
});

describe("la reprise de septembre", () => {
  it("les adversaires aussi retrouvent leur forme peu à peu, jusqu'en décembre", async () => {
    const { formeDeReference, FORME_DE_REFERENCE } = await import("./niveau");
    expect(formeDeReference("2026-09-01")).toBeLessThan(50);
    expect(formeDeReference("2026-10-15")).toBeGreaterThan(formeDeReference("2026-09-15"));
    for (const d of ["2026-12-05", "2027-01-20", "2027-06-15"]) expect(formeDeReference(d)).toBe(FORME_DE_REFERENCE);
    expect(formeDeReference("2028-09-01")).toBe(formeDeReference("2026-09-01")); // chaque saison
  });

  it("à la rentrée, avec ses seuls entraînements du club, le joueur n'est pas pénalisé face aux autres", async () => {
    const { formeDeReference, modificateurForme } = await import("./niveau");
    const { avancerJourAuto, lectureForme } = await import("./partie");
    let p = nouvellePartie({ nom: "Test H", genre: "homme", attributs: attributsDeDepart("homme") }, 4);
    while (p.date < "2026-10-15") {
      if (p.date > "2026-09-10") expect(modificateurForme(lectureForme(p).forme, formeDeReference(p.date))).toBeGreaterThan(-0.6);
      p = avancerJourAuto(p);
    }
  });
});

describe("la progression des membres du club", () => {
  it("ceux qui jouent en équipe progressent, moins avec l'âge et le niveau ; les autres s'érodent un peu", async () => {
    const { progressionAdulte } = await import("./effectif");
    const p = (categorie: string, equipe: number | null, cote: number) => progressionAdulte({ categorie, equipe, cotes: { simple: cote, double: cote, mixte: cote } }).moyenne;
    expect(p("Senior", 6, 1300)).toBeGreaterThan(p("Senior", 2, 2400));
    expect(p("Senior", 2, 2400)).toBeGreaterThan(p("Veteran 2", 4, 2000));
    expect(p("Veteran 2", 4, 2000)).toBeGreaterThan(p("Veteran 4", 4, 2000));
    expect(p("Senior", null, 1300)).toBeLessThan(0);
  });
});
