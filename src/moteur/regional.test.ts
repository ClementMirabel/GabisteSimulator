import { describe, expect, it } from "vitest";
import { ficheAdversaire } from "./coaching";
import { creerHasard } from "./hasard";
import { PROFILS_REGIONAUX, profilRegional, reservoirAvecLeClub, reservoirRegional } from "./regional";
import { composerTableau } from "./tournoi";
import { DONNEES_CLUB } from "./donnees";

describe("joueurs de la région", () => {
  it("des milliers de profils publics, avec cotes, étiquettes et partenaires", () => {
    expect(PROFILS_REGIONAUX.length).toBeGreaterThan(5000);
    const p = PROFILS_REGIONAUX.find(x => x.etiquettes.length && x.partenaires.length)!;
    expect(profilRegional(p.nom)).toBe(p);
    expect(p.cotes.simple).toBeGreaterThanOrEqual(400);
  });

  it("la réserve : chaque joueur hors du club en simple, de vraies paires en double (même genre) et en mixte (un homme, une femme)", () => {
    const r = reservoirRegional();
    expect(r.simple.length).toBeGreaterThan(4000);
    expect(r.simple.every(a => a.clubs?.[0] !== "GAB38")).toBe(true);
    expect(r.double.length).toBeGreaterThan(500);
    expect(r.double.every(a => a.genres[0] === a.genres[1])).toBe(true);
    expect(r.mixte.every(a => a.genres[0] === "homme" && a.genres[1] === "femme")).toBe(true);
  });

  it("la fiche d'un joueur de la région suit ses vrais écarts et affiche ses étiquettes", () => {
    const p = PROFILS_REGIONAUX.find(x => Object.values(x.ecarts).some(v => Math.abs(v ?? 0) >= 8))!;
    const [attribut, ecart] = Object.entries(p.ecarts).sort((a, b) => Math.abs(b[1] ?? 0) - Math.abs(a[1] ?? 0))[0];
    const fiche = ficheAdversaire(p.nom, p.cotes.simple, p.genre, "simple");
    const moyenne = Object.values(fiche.attributs).reduce((s, v) => s + v, 0) / 14;
    expect(Math.sign(fiche.attributs[attribut as keyof typeof fiche.attributs] - moyenne)).toBe(Math.sign(ecart!));
    expect(fiche.etiquettes).toEqual(p.etiquettes);
  });

  it("près de Grenoble, la plupart des adversaires d'un tableau sont de vrais joueurs de la région", () => {
    const reservoir = reservoirAvecLeClub(DONNEES_CLUB.adversaires);
    let vrais = 0, total = 0;
    for (let g = 0; g < 10; g++) {
      const t = composerTableau(creerHasard(g), "simple", "homme", ["D9", "D8", "D7", "R6", "R5", "R4"], 48, [1500], reservoir, [], undefined, 10);
      total += t.adversaires.length;
      vrais += t.adversaires.filter(a => profilRegional(a.noms[0])).length;
    }
    expect(vrais / total).toBeGreaterThan(0.6);
  });
});

describe("ce qu'on sait d'un adversaire", () => {
  it("le partenaire du jour qui joue habituellement avec lui le raconte en entier ; un coéquipier d'interclubs est bien connu", async () => {
    const { connaissanceDe, nouvellePartie } = await import("./partie");
    const { SEUILS_REPERAGE } = await import("./coaching");
    const { PROFIL_D7 } = await import("./scenarios");
    const p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 1);
    const a = PROFILS_REGIONAUX.find(x => x.club !== "GAB38" && x.partenaires.some(q => q.matchs >= 10))!;
    const b = PROFILS_REGIONAUX[a.partenaires.find(q => q.matchs >= 10)!.index];
    expect(connaissanceDe(p, b.nom)).toBeLessThan(SEUILS_REPERAGE.complet);
    const enTournoi = { ...p, journee: { tirage: { partenaire: { nom: a.nom } }, resultat: { matchs: [] }, revele: 0 } } as unknown as typeof p;
    expect(connaissanceDe(enTournoi, b.nom)).toBeGreaterThanOrEqual(SEUILS_REPERAGE.complet);
    const coequipier = p.effectif.find(m => m.equipe != null)!;
    expect(connaissanceDe({ ...p, equipe: coequipier.equipe }, coequipier.nom)).toBeGreaterThanOrEqual(SEUILS_REPERAGE.forces);
  });
});
