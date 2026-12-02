import { describe, expect, it } from "vitest";
import { ETAT_FORME_REPOS, PARAMETRES_FORME, avancerJour, lireForme, type EtatForme } from "./forme";
import { SCENARIOS, simulerScenario } from "./scenarios";

/** applique `jours` jours de charge (UA par jour) */
const enchainer = (e: EtatForme, jours: number, chargeJour: number) => {
  for (let i = 0; i < jours; i++) e = avancerJour(e, chargeJour);
  return e;
};
/** régime établi : une charge hebdomadaire répartie sur la semaine, tenue un an */
const regime = (hebdo: number) => lireForme(enchainer(ETAT_FORME_REPOS, 365, hebdo / 7));
const scenario = (nom: string) => simulerScenario(SCENARIOS.find(s => s.nom === nom)!);
const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("modèle physique (fitness – fatigue)", () => {
  it("sans aucune charge, tout reste au repos : forme 50", () => {
    const l = lireForme(enchainer(ETAT_FORME_REPOS, 100, 0));
    expect(l).toMatchObject({ condition: 0, fatigue: 0, forme: 50 });
  });

  it("une séance isolée fatigue d'abord, laisse un gain de condition ensuite, puis s'efface", () => {
    const apres = avancerJour(ETAT_FORME_REPOS, 600);
    expect(lireForme(apres).forme).toBeLessThan(50);
    expect(lireForme(enchainer(apres, 20, 0)).forme).toBeGreaterThan(50);
    expect(lireForme(enchainer(apres, 365, 0)).forme).toBeCloseTo(50, 1);
  });

  it("à rythme régulier, la meilleure forme est à la charge optimale, qui donne condition 100", () => {
    const opt = regime(PARAMETRES_FORME.chargeRefHebdo);
    expect(opt.condition).toBeCloseTo(100, 0);
    for (const hebdo of [500, 1500, 2000, 4000, 5000]) expect(regime(hebdo).forme).toBeLessThan(opt.forme);
    // le double de l'optimum annule tout le bénéfice de l'entraînement
    expect(regime(2 * PARAMETRES_FORME.chargeRefHebdo).forme).toBeCloseTo(50, -1);
  });

  it("l'affûtage : après un bloc chargé, quelques jours légers font monter la forme", () => {
    const bloc = enchainer(ETAT_FORME_REPOS, 42, 3500 / 7);
    expect(lireForme(enchainer(bloc, 10, 100)).forme).toBeGreaterThan(lireForme(bloc).forme + 5);
  });

  it("ratio de charge : ~1 à rythme régulier, au-dessus de 1,5 si la charge double d'un coup", () => {
    let e = ETAT_FORME_REPOS;
    for (let jour = 0; jour < 70; jour++) e = avancerJour(e, jour % 7 === 1 ? 600 : 0);
    expect(lireForme(e).ratioCharge).toBeCloseTo(1, 1);
    for (let jour = 0; jour < 7; jour++) e = avancerJour(e, jour % 7 === 1 || jour % 7 === 4 ? 900 : 0);
    expect(lireForme(e).ratioCharge!).toBeGreaterThan(1.5);
  });

  it("l'état se sauvegarde et se recharge sans rien perdre", () => {
    const e = enchainer(ETAT_FORME_REPOS, 40, 300);
    const recharge = JSON.parse(JSON.stringify(e)) as EtatForme;
    expect(lireForme(avancerJour(recharge, 600))).toEqual(lireForme(avancerJour(e, 600)));
  });
});

describe("scénarios de saison", () => {
  const formeJuin = (nom: string) => moyenne(scenario(nom).filter(j => j.date >= "2027-06-01").map(j => j.forme));

  it("plus de séances régulières donnent une meilleure forme en fin de saison", () => {
    expect(formeJuin("2 séances")).toBeGreaterThan(formeJuin("1 séance"));
    expect(formeJuin("3 séances")).toBeGreaterThan(formeJuin("2 séances"));
  });

  it("la surcharge use : forme effondrée et bien plus de jours dans le rouge", () => {
    const surcharge = scenario("Surcharge"), raisonnable = scenario("2 séances + compét");
    const dansLeRouge = (js: typeof surcharge) => js.filter(j => j.forme < 40).length;
    expect(Math.min(...surcharge.map(j => j.forme))).toBeLessThan(20);
    expect(dansLeRouge(surcharge)).toBeGreaterThan(5 * dansLeRouge(raisonnable));
  });
});
