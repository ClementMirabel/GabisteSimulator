import { describe, expect, it } from "vitest";
import { genererCalendrier } from "./calendrier";
import { DONNEES_CLUB } from "./donnees";
import { classementsMembre, effectifReel } from "./effectif";
import { creerHasard } from "./hasard";
import { DISCIPLINES } from "./niveau";
import { nouvellePartie } from "./partie";
import { PROFIL_D7 } from "./scenarios";
import { composerTableau } from "./tournoi";

describe("effectif réel", () => {
  const effectif = effectifReel(creerHasard(1));

  it("reprend tous les membres, leurs classements publics et leurs équipes d'interclubs", () => {
    expect(effectif).toHaveLength(DONNEES_CLUB.membres.length);
    DONNEES_CLUB.membres.forEach((m, i) => {
      expect(effectif[i].genre).toBe(m.genre);
      if (!m.anonyme) {
        expect(effectif[i].nom).toBe(m.nom);
        // les équipes 1 à 6 des données ; les autres membres adultes complètent le départemental (7 à 10)
        if (m.equipe != null) expect(effectif[i].equipe).toBe(m.equipe);
        else expect(effectif[i].equipe == null || effectif[i].equipe! >= 7).toBe(true);
      }
      DISCIPLINES.forEach((d, j) => {
        const reelle = m.anonyme ? 0 : m.cotes[j];
        // la vraie cote quand elle est publiée, sinon une cote tirée dans la série du classement public
        if (reelle > 0) expect(effectif[i].cotes[d]).toBe(reelle);
        else expect(classementsMembre(effectif[i])[d]).toBe(m.classements[j]);
      });
    });
    expect(new Set(effectif.map(m => m.equipe).filter(e => e !== null))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
  });

  it("un profil privé reste anonyme : nom fictif, ni équipe ni catégorie réelle", () => {
    const anonymes = DONNEES_CLUB.membres.flatMap((m, i) => (m.anonyme ? [effectif[i]] : []));
    expect(anonymes.length).toBeGreaterThan(0);
    for (const m of anonymes) {
      expect(m.equipe).toBeNull();
      expect(DONNEES_CLUB.membres.some(r => !r.anonyme && r.nom === m.nom)).toBe(false);
    }
  });
});

describe("adversaires connus", () => {
  const connus = new Set(DISCIPLINES.flatMap(d => DONNEES_CLUB.adversaires[d].flatMap(a => a.noms)));

  it("une partie des inscrits d'un tableau sont des adversaires que le club rencontre vraiment, sans doublon", () => {
    let reels = 0, total = 0;
    for (let g = 0; g < 20; g++) {
      const t = composerTableau(creerHasard(g), "double", "homme", ["D9", "D8", "D7", "R6", "R5"], 40, [1450, 1450], DONNEES_CLUB.adversaires, ["Partenaire"]);
      const noms = t.adversaires.flatMap(a => a.noms);
      const vrais = noms.filter(n => connus.has(n));
      expect(new Set(vrais).size).toBe(vrais.length);
      expect(noms).not.toContain("Partenaire");
      reels += vrais.length;
      total += noms.length;
    }
    expect(reels / total).toBeGreaterThan(0.15);
  });

  it("en mixte, l'homme d'abord, comme pour les inscrits générés", () => {
    for (const a of DONNEES_CLUB.adversaires.mixte) expect(a.genres).toEqual(["homme", "femme"]);
  });
});

describe("tournois réels", () => {
  it("s'ajoutent au calendrier à leur week-end, avec leur ville et les joueurs du club", () => {
    const calendrier = genererCalendrier(creerHasard(1), DONNEES_CLUB.tournois);
    for (const r of DONNEES_CLUB.tournois) {
      const t = calendrier.find(x => x.nom === r.nom)!;
      expect(t).toMatchObject({ date: r.date, ville: r.ville, joueursClub: r.joueursClub });
    }
  });

  it("une nouvelle partie se joue avec le vrai club", () => {
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const premier = DONNEES_CLUB.membres.find(m => !m.anonyme)!;
    expect(p.effectif.some(m => m.nom === (premier.anonyme ? "" : premier.nom))).toBe(true);
  });
});
