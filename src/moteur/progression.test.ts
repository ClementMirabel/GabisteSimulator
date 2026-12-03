import { describe, expect, it } from "vitest";
import { ATTRIBUTS, attributsUniformes } from "./attributs";
import { lireForme, ETAT_FORME_REPOS, avancerJour } from "./forme";
import {
  avancerJourJoueur, ecarts, efficacitePratique, gainsSeance, nouveauJoueur, qualiteDuJour, rendement, type EtatJoueur,
} from "./progression";
import { PROFIL_D7, SCENARIOS_PROGRESSION, simulerScenarioProgression } from "./scenarios";
import { CATALOGUE, typeSeance } from "./seances";

const joueur = (niveau: number) => nouveauJoueur(attributsUniformes(niveau));
const frais = lireForme(ETAT_FORME_REPOS);
const gain = (e: EtatJoueur, id: string, attribut: keyof EtatJoueur["attributs"]) => gainsSeance(e, { id }, frais)[attribut] ?? 0;
const scenario = (nom: string) => {
  const { fin } = simulerScenarioProgression(SCENARIOS_PROGRESSION.find(s => s.nom === nom)!);
  return ecarts(PROFIL_D7, fin.attributs);
};
const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("catalogue de séances", () => {
  it("identifiants uniques, intensités et effets valides", () => {
    expect(new Set(CATALOGUE.map(s => s.id)).size).toBe(CATALOGUE.length);
    for (const s of CATALOGUE) {
      expect(s.intensite).toBeGreaterThanOrEqual(0);
      expect(s.intensite).toBeLessThanOrEqual(10);
      for (const a of Object.keys(s.effets)) expect(ATTRIBUTS).toContain(a);
      if (!s.cibleLibre) expect(Object.keys(s.effets).length).toBeGreaterThan(0);
    }
  });
});

describe("règles de progression", () => {
  it("pratique bloquée efficace au début, aléatoire à haut niveau (BWF)", () => {
    expect(efficacitePratique("bloquee", 45)).toBeGreaterThan(efficacitePratique("aleatoire", 45));
    expect(efficacitePratique("aleatoire", 70)).toBeGreaterThan(efficacitePratique("bloquee", 70));
    // à effet égal sur le revers : multivolants pour un débutant, routine ouverte de jeu pour un joueur confirmé
    const multi = (n: number) => gain(joueur(n), "mv-revers", "revers") / typeSeance("mv-revers").effets.revers!;
    const jeu = (n: number) => gain(joueur(n), "routine-ouverte", "revers") / typeSeance("routine-ouverte").effets.revers!;
    expect(multi(45)).toBeGreaterThan(jeu(45));
    expect(jeu(72)).toBeGreaterThan(multi(72));
  });

  it("plus on approche du potentiel, plus on progresse lentement", () => {
    expect(gain(joueur(70), "mv-revers", "revers")).toBeLessThan(gain(joueur(50), "mv-revers", "revers") / 2);
    expect(rendement(80)).toBe(0);
  });

  it("fatigué, on travaille mal, et la vitesse y est plus sensible", () => {
    expect(qualiteDuJour(60)).toBe(1);
    expect(qualiteDuJour(35)).toBeLessThan(0.7);
    expect(qualiteDuJour(35, "vitesse")).toBeLessThan(qualiteDuJour(35));
  });

  it("refaire la même séance dans la semaine rapporte de moins en moins", () => {
    let e = joueur(52);
    const gains: number[] = [];
    for (let i = 0; i < 4; i++) {
      gains.push(gain(e, "mv-revers", "revers"));
      e = avancerJourJoueur(e, [{ id: "mv-revers" }]);
    }
    for (let i = 1; i < gains.length; i++) expect(gains[i]).toBeLessThan(gains[i - 1]);
  });

  it("au-delà de 3 séances lactiques par semaine, la 4e ne rapporte presque plus", () => {
    let e = joueur(52);
    for (const id of ["shadow-6-points", "circuit-hiit", "mv-haute-cadence"]) e = avancerJourJoueur(e, [{ id }]);
    const quatrieme = gainsSeance(e, { id: "routine-2c1-defense" }, frais).defense!;
    const seule = gainsSeance(joueur(52), { id: "routine-2c1-defense" }, frais).defense!;
    expect(quatrieme).toBeLessThan(seule * 0.4);
  });

  it("un cours avec coach sur l'attribut choisi rapporte plus qu'une séance seule", () => {
    const coach = gainsSeance(joueur(52), { id: "cours-particulier", cible: "revers" }, frais).revers!;
    expect(coach).toBeGreaterThan(gain(joueur(52), "routine-revers", "revers"));
  });

  it("sans entretien, le physique se perd ; la technique se conserve", () => {
    let e = joueur(60);
    for (let j = 0; j < 90; j++) e = avancerJourJoueur(e, []);
    expect(e.attributs.endurance).toBeLessThan(59);
    expect(e.attributs.revers).toBe(60);
    // une séance de club par semaine suffit à entretenir l'endurance
    let f = joueur(60);
    for (let j = 0; j < 90; j++) f = avancerJourJoueur(f, j % 7 === 1 ? [{ id: "club-dirige" }] : []);
    expect(f.attributs.endurance).toBeGreaterThanOrEqual(60);
  });

  it("la charge des séances alimente bien le modèle de forme", () => {
    const e = avancerJourJoueur(joueur(52), [{ id: "club-dirige" }]);
    expect(e.forme).toEqual(avancerJour(ETAT_FORME_REPOS, 600));
  });
});

describe("scénarios de saison (D7 générique)", () => {
  const technique = (d: ReturnType<typeof scenario>) => moyenne([d.coupDroit, d.revers, d.filet, d.serviceRetour, d.attaque, d.finesse, d.defense, d.reflexes]);
  const moy = (nom: string) => moyenne(Object.values(scenario(nom)));

  it("chaque palier du club fait progresser plus vite que le précédent", () => {
    expect(moy("Mardi + compét")).toBeLessThan(moy("Palier R5"));
    expect(moy("Palier R5")).toBeLessThan(moy("Palier N3 + éq. 2"));
  });

  it("le seul mardi avec l'entraîneur débutant progresse lentement : moins de +3 en technique", () => {
    expect(technique(scenario("Mardi seul"))).toBeLessThan(3);
  });

  it("le jeu libre du midi et le travail perso accélèrent la progression", () => {
    expect(moy("Mardi + 2 midis")).toBeGreaterThan(moy("Mardi + compét"));
    expect(moy("Mardi + perso")).toBeGreaterThan(moy("Mardi + 2 midis"));
  });

  it("travailler un seul coup à outrance : un gros revers, rien d'autre", () => {
    const d = scenario("Revers à outrance");
    expect(d.revers).toBeGreaterThan(7);
    expect(d.coupDroit).toBe(0);
    expect(moyenne(Object.values(d))).toBeLessThan(moy("Mardi + compét"));
  });
});

describe("double séance", () => {
  it("la 2e séance de la journée rapporte moins qu'un jour frais", () => {
    const seule = avancerJourJoueur(joueur(52), [{ id: "club-dirige" }]);
    const apresMidi = avancerJourJoueur(joueur(52), [{ id: "jeu-libre" }, { id: "club-dirige" }]);
    const midiSeul = avancerJourJoueur(joueur(52), [{ id: "jeu-libre" }]);
    const gainSoirSeul = seule.attributs.revers - 52;
    const gainSoirApresMidi = apresMidi.attributs.revers - midiSeul.attributs.revers;
    expect(gainSoirApresMidi).toBeLessThan(gainSoirSeul);
  });
});

describe("choix de progression", () => {
  it("les axes de travail progressent plus vite, le reste un peu moins ; un point fort a un plafond plus haut", async () => {
    const { gainsSeance, nouveauJoueur, rendement, BONUS_AXE, MALUS_HORS_AXE, ECART_TALENT, PARAMETRES_PROGRESSION } = await import("./progression");
    const { attributsUniformes } = await import("./attributs");
    const e = nouveauJoueur(attributsUniformes(55));
    const lecture = { forme: 60, condition: 30, fatigue: 10 };
    const sp = { id: "club-dirige", duree: 120 };
    const sans = gainsSeance(e, sp, lecture as never);
    const avec = gainsSeance({ ...e, axes: ["attaque", "defense"] }, sp, lecture as never);
    expect(avec.attaque! / sans.attaque!).toBeCloseTo(BONUS_AXE, 5);
    expect(avec.filet! / sans.filet!).toBeCloseTo(MALUS_HORS_AXE, 5);
    expect(rendement(70, PARAMETRES_PROGRESSION, ECART_TALENT)).toBeGreaterThan(rendement(70, PARAMETRES_PROGRESSION, 0));
  });

  it("un match fait progresser dans la discipline jouée", async () => {
    const { effetsDe } = await import("./progression");
    const simple = effetsDe({ id: "match-competition", discipline: "simple" });
    const double = effetsDe({ id: "match-competition", discipline: "double" });
    expect(simple.endurance!).toBeGreaterThan(double.endurance!);
    expect(double.reflexes!).toBeGreaterThan(simple.reflexes!);
  });

  it("chaque joueur a deux points forts et un point faible ; les axes se changent une fois par mois", async () => {
    const { choisirAxes, nouvellePartie, tirerTalents } = await import("./partie");
    const { attributsUniformes } = await import("./attributs");
    const t = tirerTalents(5);
    expect(Object.values(t).filter(v => v! > 0)).toHaveLength(2);
    expect(Object.values(t).filter(v => v! < 0)).toHaveLength(1);
    expect(tirerTalents(5)).toEqual(t);
    const p = nouvellePartie({ nom: "X", genre: "homme", attributs: attributsUniformes(54) }, 5);
    expect(p.etat.talents).toEqual(t);
    const q = choisirAxes(p, ["attaque", "defense"], "double");
    expect(q.etat.axes).toEqual(["attaque", "defense"]);
    expect(q.tableauPrioritaire).toBe("double");
    expect(() => choisirAxes(q, ["filet", "finesse"])).toThrow(/mois/);
  });
});
