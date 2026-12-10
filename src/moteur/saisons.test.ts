import { describe, expect, it } from "vitest";
import { debutSaison, enTreve, finSaison, jourSemaine, saisonDe } from "./calendrier";
import { ECHELLE, bilanInterclubs, rangDivision } from "./interclubs";
import { avancerSemaine, definirProgramme, inscriptionConseillee, nouvellePartie, saisonSuivante, type Partie } from "./partie";
import { PROFIL_D7 } from "./scenarios";

const jouerSaison = (p: Partie) => { let s = 0; while (!p.terminee) { if (s++ % 2 === 0) p = inscriptionConseillee(p); p = avancerSemaine(p); } return p; };
const partie = () => definirProgramme(nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 3), { creneaux: ["mardi", "midi-1", "midi-4"], perso: {}, exceptions: {} });

describe("saisons suivantes", () => {
  it("les dates d'une saison sont celles de 2026-2027 décalées de 52 semaines : mêmes jours, trêve comprise", () => {
    expect(jourSemaine(debutSaison(1))).toBe(jourSemaine(debutSaison(0)));
    expect(saisonDe(debutSaison(2))).toBe(2);
    expect(saisonDe("2027-07-15")).toBe(0);
    expect(enTreve("2027-12-25")).toBe(true);
    expect(enTreve("2027-11-25")).toBe(false);
  });

  it("le premier d'une poule monte, le dernier descend, sans passer au-dessus de l'équipe précédente", () => {
    const p = jouerSaison(partie());
    const bilan = bilanInterclubs(p.interclubs);
    for (const b of bilan) {
      if (b.evolution === "montée") expect(rangDivision(b.nouvelle)).toBe(rangDivision(b.division) - 1);
      if (b.evolution === "descente") expect(rangDivision(b.nouvelle)).toBe(rangDivision(b.division) + 1);
      if (b.rang === 1 && b.evolution !== "montée") expect(b.equipe === 1 ? b.division === ECHELLE[0] : true).toBe(true);
    }
    for (let i = 1; i < bilan.length; i++) expect(rangDivision(bilan[i].nouvelle)).toBeGreaterThanOrEqual(rangDivision(bilan[i - 1].nouvelle));
  });

  it("on enchaîne une deuxième saison complète : nouvelles poules et calendrier, joueur et palmarès conservés", () => {
    const fin1 = jouerSaison(partie());
    expect(() => saisonSuivante(partie())).toThrow();
    const bilan = bilanInterclubs(fin1.interclubs);
    let p = saisonSuivante(fin1);
    expect(p.saison).toBe(1);
    expect(p.date).toBe(debutSaison(1));
    expect(p.terminee).toBe(false);
    expect(p.equipe).toBe(fin1.equipe);
    expect(p.etat.attributs).toEqual(fin1.etat.attributs);
    expect(p.palmares).toHaveLength(10);
    for (const b of bilan) expect(p.interclubs.poules.find(x => x.equipeGab === b.equipe)!.division).toBe(b.nouvelle);
    // tout se joue dans la nouvelle saison, le week-end pour les interclubs
    expect(p.calendrier.every(t => t.date >= debutSaison(1) && t.date <= finSaison(1))).toBe(true);
    // le week-end pour les interclubs, en semaine le soir au départemental
    for (const po of p.interclubs.poules) for (const r of po.rencontres) expect(po.codes?.length === 5 ? [1, 2, 3, 4, 5] : [0, 6]).toContain(jourSemaine(r.date));
    expect(p.messages!.some(m => /C'est reparti pour la saison 2027-2028/.test(m.objet ?? ""))).toBe(true);
    expect(p.messages!.at(-1)!.objet).toMatch(/Saison 2027-2028 : les dates à retenir/);
    p = jouerSaison(p);
    expect(p.terminee).toBe(true);
    expect(p.date > finSaison(1)).toBe(true);
    expect(p.interclubs.poules.every(po => po.rencontres.every(r => r.jouee))).toBe(true);
    expect(p.resultats.some(r => r.date >= debutSaison(1))).toBe(true);
  }, 90000);
});

describe("vieilles sauvegardes", () => {
  it("un calendrier qui s'arrête avant la fin de la saison est complété, sans toucher à l'existant", async () => {
    const { completerCalendrier } = await import("./partie");
    const p = partie();
    const tronque = { ...p, calendrier: p.calendrier.filter(t => t.date < "2027-04-01") };
    const q = completerCalendrier(tronque);
    expect(q.calendrier.some(t => t.date.startsWith("2027-06"))).toBe(true);
    expect(q.calendrier.filter(t => t.date < "2027-04-01")).toEqual(tronque.calendrier);
    expect(completerCalendrier(p)).toBe(p);
  });
});

describe("incarner un membre du club", () => {
  it("on reprend son classement, son équipe, ses créneaux ; il quitte l'effectif ; ses coéquipiers le connaissent", async () => {
    const { avancerJourAuto, incarnerMembre, membresIncarnables } = await import("./partie");
    const membre = membresIncarnables().find(m => m.equipe === 6)!;
    let p = incarnerMembre(membre.nom, 3);
    expect(p.joueur).toMatchObject({ nom: membre.nom, genre: membre.genre, incarne: true });
    expect(p.equipe).toBe(6);
    expect(p.effectif.some(m => m.nom === membre.nom)).toBe(false);
    expect(Object.keys(p.relations).length).toBeGreaterThan(3);
    expect(Math.abs(p.cotes.double - Math.max(400, membre.cotes[1])) < 60).toBe(true);
    // pas de bienvenue (il est déjà au club) : seulement le mail des dates de la saison
    expect(p.messages!.map(m => m.objet)).toEqual(["Saison 2026-2027 : les dates à retenir"]);
    // les succès déjà acquis avant le jeu (première victoire, son classement…) ne se débloquent pas au premier match
    expect(p.succes!.map(x => x.id)).toContain("premiere-victoire");
    for (let i = 0; i < 60; i++) p = avancerJourAuto(p);
    expect(p.date > "2026-10-25").toBe(true);
  });
});

describe("incarner un spécialiste", () => {
  it("le niveau réel colle à la cote de chaque tableau, même quand le simple dépasse de loin les doubles", async () => {
    const { incarnerMembre, membresIncarnables } = await import("./partie");
    const { DISCIPLINES, niveauJoueur } = await import("./niveau");
    const specialiste = membresIncarnables().filter(m => m.cotes[0] > 0)
      .sort((a, b) => (b.cotes[0] - (b.cotes[1] + b.cotes[2]) / 2) - (a.cotes[0] - (a.cotes[1] + a.cotes[2]) / 2))[0];
    const p = incarnerMembre(specialiste.nom, 1);
    const n = niveauJoueur(p.etat.attributs, p.joueur.genre);
    for (const d of DISCIPLINES) expect(Math.abs(n[d].cote - p.cotes[d])).toBeLessThan(80);
  });
});

describe("incarner un membre avec son profil régional", () => {
  it("ses vrais points forts et faibles, ses partenaires de tournoi au club, son profil dans le journal", async () => {
    const { incarnerMembre, membresIncarnables } = await import("./partie");
    const { DISCIPLINES, niveauJoueur } = await import("./niveau");
    const { PROFILS_REGIONAUX, profilRegional } = await import("./regional");
    const noms = new Set(membresIncarnables().map(m => m.nom));
    // un membre dont un partenaire de tournoi est aussi au club, et qui a un point fort marqué
    const membre = membresIncarnables().find(m => {
      const r = profilRegional(m.nom);
      return r && m.cotes.every(c => c > 0) && Object.values(r.ecarts).some(v => Math.abs(v ?? 0) >= 6)
        && r.partenaires.some(q => noms.has(PROFILS_REGIONAUX[q.index]?.nom) && q.matchs >= 10);
    })!;
    const r = profilRegional(membre.nom)!;
    const p = incarnerMembre(membre.nom, 2);
    // le point le plus marqué se retrouve dans ses attributs, et ses tableaux restent à leur niveau
    const [attribut, ecart] = Object.entries(r.ecarts).sort((a, b) => Math.abs(b[1] ?? 0) - Math.abs(a[1] ?? 0))[0] as [keyof typeof p.etat.attributs, number];
    const moyenne = Object.values(p.etat.attributs).reduce((s, v) => s + v, 0) / 14;
    expect(Math.sign(p.etat.attributs[attribut] - moyenne)).toBe(Math.sign(ecart));
    const n = niveauJoueur(p.etat.attributs, p.joueur.genre);
    for (const d of DISCIPLINES) expect(Math.abs(n[d].cote - p.cotes[d])).toBeLessThan(120);
    // son partenaire de tournoi le plus fidèle au club le connaît bien
    const q = r.partenaires.filter(x => noms.has(PROFILS_REGIONAUX[x.index]?.nom)).sort((a, b) => b.matchs - a.matchs)[0];
    const ami = p.effectif.find(m => m.nom === PROFILS_REGIONAUX[q.index].nom)!;
    expect(p.relations[ami.id].affinite).toBeGreaterThanOrEqual(50);
    expect(p.journal.some(e => e.texte.startsWith("Ce qu'on dit de ton jeu"))).toBe(true);
  });
});

describe("partenaires d'autres clubs", () => {
  it("le membre incarné retrouve ses partenaires habituels d'autres clubs : proposés, pas toujours libres, on joue avec eux", async () => {
    const { avancerJourAuto, exterieursEmpeches, exterieursPossibles, incarnerMembre, inscriptionA, inscrire, membresIncarnables, tournoisAVenir } = await import("./partie");
    const { plusJours } = await import("./calendrier");
    // un membre qui a un partenaire de double régulier dans un autre club
    let p = null as unknown as Awaited<ReturnType<typeof incarnerMembre>>;
    for (const m of membresIncarnables()) {
      if (m.jeune || m.cotes.some(c => !c)) continue;
      const q = incarnerMembre(m.nom, 1);
      if (q.exterieurs?.some(x => x.tableau === "double" && (q.relations[x.id]?.affinite ?? 0) >= 45)) { p = q; break; }
    }
    expect(p).toBeTruthy();
    const ext = p.exterieurs!.find(x => x.tableau === "double" && p.relations[x.id].affinite >= 45)!;
    expect(ext.club).not.toBe("GAB38");
    expect(p.effectif.some(m => m.nom === ext.nom)).toBe(false);
    // sur les tournois à venir, il est tantôt libre, tantôt déjà pris
    const tournois = tournoisAVenir(p).filter(t => t.disciplines.includes("double") && t.date > plusJours(p.date, 14) && !t.unJour);
    const libres = tournois.filter(t => exterieursPossibles(p, t, "double").some(x => x.id === ext.id));
    expect(libres.length).toBeGreaterThan(0);
    expect(tournois.some(t => exterieursEmpeches(p, t, "double").some(x => x.partenaire.id === ext.id && /déjà pris/.test(x.raison)))).toBe(true);
    // on s'inscrit avec lui ; le tirage le met à côté du joueur
    const t = libres[0];
    p = inscrire(p, t.id, ["double"], { double: ext.id });
    while (p.date < plusJours(t.date, -5)) p = avancerJourAuto(p);
    expect(inscriptionA(p, t.id)!.tirages?.double?.partenaire?.nom).toBe(ext.nom);
  }, 120000);
});
