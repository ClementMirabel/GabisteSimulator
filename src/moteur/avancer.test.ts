import { describe, expect, it } from "vitest";
import {
  allerAMonMatchIC, avancerJour, avancerJourAuto, matchsICDuJoueur, avancerJusquAuLundi, definirProgramme, evenementsMajeurs, inscriptionConseillee, jouerMatchSuivantIC, nouvellePartie,
  enJournee, invitationEnAttente, prochainMatchICDuJoueur, terminerJournee, terminerJourneeEquipes, terminerJourneeIC, type Partie,
} from "./partie";
import { jourSemaine } from "./calendrier";
import { PROFIL_D7 } from "./scenarios";

const partie = () => definirProgramme(nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1), { creneaux: ["mardi", "midi-1", "midi-4"], perso: {}, exceptions: {} });
const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJourAuto(p); return p; };

describe("avancer sans rien manquer", () => {
  it("« semaine suivante » s'arrête après un jour qui apporte un événement majeur (ici la sélection du 2 septembre)", () => {
    const p = avancerJusquAuLundi(partie());
    expect(p.date).toBe("2026-09-03");
    expect(p.journal.some(e => e.type === "objectif" && /Sélection/.test(e.texte))).toBe(true);
  });

  it("sur une saison, on s'arrête souvent mais pas tous les jours, et chaque arrêt a une raison", () => {
    let p = partie(), arrets = 0, semaine = 0;
    while (!p.terminee && arrets < 400) {
      if (jourSemaine(p.date) === 1 && semaine++ % 2 === 0) p = inscriptionConseillee(p);
      const avant = p;
      // une invitation attend une réponse (l'entraîneur propose un créneau…) : on répond comme l'avance automatique
      p = p.journee ? terminerJournee(p) : p.journeeIC ? terminerJourneeIC(p) : p.journeeEquipes ? terminerJourneeEquipes(p)
        : invitationEnAttente(p) ? avancerJourAuto(p) : avancerJusquAuLundi(p);
      arrets++;
      const lundi = jourSemaine(p.date) === 1;
      const majeur = evenementsMajeurs(avant, p);
      // un arrêt hors lundi : un jour de match ou un événement majeur
      if (!lundi && !p.terminee && !enJournee(avant) && !invitationEnAttente(avant)) expect(enJournee(p) || majeur.journal.length + majeur.messages.length > 0).toBe(true);
    }
    expect(arrets).toBeGreaterThan(43);
    expect(arrets).toBeLessThan(200);
  });
});

describe("journée d'interclubs : un clic par match", () => {
  it("« match suivant » dévoile un seul match ; « passer à mon match » s'arrête juste avant le sien", () => {
    let p = jusquA(partie(), "2026-09-03");
    const date = [...new Set(p.interclubs.poules.find(x => x.equipeGab === 6)!.rencontres.map(r => r.date))].find(d => matchsICDuJoueur(p, d).length > 0)!;
    p = jusquA(p, date);
    p = avancerJour(p);  // le matin de la rencontre : la journée est préparée
    expect(p.journeeIC).toBeTruthy();
    p = jouerMatchSuivantIC(p);
    expect(p.journeeIC!.revele).toBe(1);
    const prochain = prochainMatchICDuJoueur(p)!;
    p = allerAMonMatchIC(p);
    expect(p.journeeIC!.revele).toBe(prochain.index);
    expect(p.journeeIC!.ordre[p.journeeIC!.revele].joueur).toBe(true);
    // jouer mon match : un seul match de plus, le sien
    p = jouerMatchSuivantIC(p);
    expect(p.journeeIC!.revele).toBe(prochain.index + 1);
  });
});

describe("jusqu'au prochain match", () => {
  it("sans tournoi ni rencontre prévus, ne bouge pas ; sinon s'arrête au plus tard le matin du match", async () => {
    const { avancerJusquAuTournoi, prochainJourDeMatch, nouvellePartie, inscrire, tournoisAVenir, modifiable, etatInscription } = await import("./partie");
    const { PROFIL_D7 } = await import("./scenarios");
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const seul = { ...p, equipe: null };
    expect(prochainJourDeMatch(seul)).toBeNull();
    expect(avancerJusquAuTournoi(seul)).toBe(seul);
    const t = tournoisAVenir(seul).find(x => modifiable(seul, x) && etatInscription(seul, x, "simple") === "ouverte" && x.date > "2026-09-20")!;
    const q = avancerJusquAuTournoi(inscrire(seul, t.id, ["simple"]));
    expect(q.date <= t.date).toBe(true);
  });
});
