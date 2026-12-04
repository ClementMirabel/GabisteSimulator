/**
 * Le règlement des interclubs, repris du planificateur de scriptsGAB :
 *  - valeur d'un joueur selon son meilleur classement (barème ICN pour
 *    l'équipe 1 en nationale, ICR sinon) et valeur d'équipe = 3 meilleurs
 *    hommes + 3 meilleures femmes ; les équipes régionales et
 *    départementales doivent garder des valeurs décroissantes (ICR AURA
 *    art. 5) ;
 *  - joueurs « brûlés » : trop de rencontres dans les équipes du dessus
 *    interdisent de jouer plus bas (ICR AURA art. 12 pour les équipes
 *    régionales, CD38 art. 8 pour les départementales) ;
 *  - 2 joueurs mutés au plus par rencontre (ICR art. 13, CD38 art. 11-4).
 * La composition (2 matchs au plus par joueur, jamais deux dans la même
 * discipline, hiérarchie des cotes) est dans interclubs.ts.
 */
import { rangClassement, type Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import type { Cotes } from "./cote.ts";
import { DISCIPLINES, type Discipline } from "./niveau.ts";

/** barème des valeurs par classement (N1 : 57 en ICR, palier selon les points en ICN) */
export const VALEUR_TABLEAU: Record<Classement, number> = {
  N1: 57, N2: 48, N3: 39, R4: 30, R5: 24, R6: 18, D7: 12, D8: 9, D9: 6, P10: 3, P11: 2, P12: 1, NC: 0,
};
/** paliers ICN des N1 : (seuil hommes, seuil femmes en simple et double, seuil femmes en mixte, valeur) */
const PALIERS_N1: readonly [number, number, number, number][] = [
  [4400, 3500, 4400, 93], [4100, 3200, 4100, 84], [3500, 2800, 3500, 75], [3400, 2700, 3400, 66],
];

/** valeur réglementaire d'un joueur : son meilleur classement ; en nationale, un N1 vaut selon ses points */
export function valeurReglementaire(classements: Record<Discipline, Classement>, cotes: Cotes, genre: Genre, nationale: boolean): number {
  const meilleur = DISCIPLINES.map(d => classements[d]).reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a));
  if (meilleur !== "N1" || !nationale) return VALEUR_TABLEAU[meilleur];
  for (const [h, f, fMixte, valeur] of PALIERS_N1) {
    const seuil = (d: Discipline) => (genre === "homme" ? h : d === "mixte" ? fMixte : f);
    if (DISCIPLINES.some(d => cotes[d] >= seuil(d))) return valeur;
  }
  return VALEUR_TABLEAU.N1;
}

/** valeur d'équipe : les 3 meilleurs hommes et les 3 meilleures femmes (art. 5) */
export function valeurEquipe(joueurs: readonly { genre: Genre; valeur: number }[]): number {
  const top = (g: Genre) => joueurs.filter(j => j.genre === g).map(j => j.valeur).sort((a, b) => b - a).slice(0, 3);
  return [...top("homme"), ...top("femme")].reduce((a, b) => a + b, 0);
}

export type NiveauDivision = "national" | "regional" | "departemental";
export const niveauDivision = (d: string): NiveauDivision =>
  ["Élite 1", "Élite 2", "Top 12", "TOP12", "N1", "N2", "N3"].includes(d) ? "national" : ["PN", "R1", "R2", "R3"].includes(d) ? "regional" : "departemental";

/** rencontres et journées jouées par le joueur, par équipe du club */
export interface CompteurIC {
  rencontres: Record<number, number>;
  journees: Record<number, string[]>;
}
export const COMPTEUR_VIDE: CompteurIC = { rencontres: {}, journees: {} };

export function compterRencontre(c: CompteurIC, equipe: number, date: string): CompteurIC {
  const jours = c.journees[equipe] ?? [];
  return {
    rencontres: { ...c.rencontres, [equipe]: (c.rencontres[equipe] ?? 0) + 1 },
    journees: { ...c.journees, [equipe]: jours.includes(date) ? jours : [...jours, date] },
  };
}

/** divisions élites : jusqu'à 4 rencontres sans être brûlé pour la première équipe réserve (réforme des ICN, juin 2026) */
const DIVISIONS_ELITES = ["Top 12", "Élite 1", "Élite 2"];

/**
 * pourquoi le joueur ne peut plus jouer en équipe `m` (null s'il le peut) :
 * en régionale, bloqué dès 3 rencontres en équipes supérieures pour une R3,
 * dès 4 au total en mêlant nationale et régionale, dès 4 en régionale ou
 * dès 3 en nationale ; en départementale, dès 2 journées en équipes
 * supérieures ; en nationale, dès 3 rencontres en équipes supérieures. La
 * première équipe réserve d'une équipe de Top 12 (Élite) tolère jusqu'à 4
 * rencontres là-haut. Rien ne bloque l'équipe première.
 */
export function motifInterdit(c: CompteurIC, m: number, divisions: Record<number, string>): string | null {
  const superieures = Object.keys(divisions).map(Number).filter(n => n < m);
  const div = divisions[m];
  if (!div || !superieures.length) return null;
  const elite = DIVISIONS_ELITES.includes(divisions[m - 1] ?? "") ? m - 1 : null;
  if (elite != null && (c.rencontres[elite] ?? 0) >= 5) return `${c.rencontres[elite]} rencontres en ${divisions[elite]} (première équipe réserve : bloqué au-delà de 4)`;
  // les rencontres en Top 12 (jusqu'à 4) ne comptent pas pour la première équipe réserve
  const compte = (n: number) => (n === elite ? 0 : c.rencontres[n] ?? 0);
  if (niveauDivision(div) === "national") {
    const total = superieures.reduce((a, n) => a + compte(n), 0);
    return total >= 3 ? `${total} rencontres en équipes supérieures (ICN : bloqué dès 3)` : null;
  }
  if (niveauDivision(div) === "regional") {
    const somme = (niveau: NiveauDivision) => superieures.filter(n => niveauDivision(divisions[n]) === niveau).reduce((a, n) => a + compte(n), 0);
    const icn = somme("national"), icr = somme("regional"), total = icn + icr;
    if (div === "R3") return total >= 3 ? `${total} rencontres en équipes supérieures (ICR art. 12 : bloqué dès 3 pour une équipe de R3)` : null;
    if (icn && icr) return total >= 4 ? `${total} rencontres nationales et régionales en équipes supérieures (ICR art. 12 : bloqué dès 4 au total)` : null;
    if (icr >= 4) return `${icr} rencontres régionales en équipes supérieures (ICR art. 12 : bloqué dès 4)`;
    if (icn >= 3) return `${icn} rencontres nationales en équipe supérieure (ICR art. 12 : bloqué dès 3)`;
    return null;
  }
  const jours = superieures.reduce((a, n) => a + (n === elite && compte(n) === 0 ? 0 : c.journees[n]?.length ?? 0), 0);
  return jours >= 2 ? `${jours} journées en équipes supérieures (CD38 art. 8 : bloqué dès 2)` : null;
}

/** jouer en équipe `n` ce jour-là bloquerait-il ensuite le joueur pour d'autres équipes ? lesquelles */
export function equipesQueBruleraitUneRencontre(c: CompteurIC, n: number, date: string, divisions: Record<number, string>): number[] {
  const apres = compterRencontre(c, n, date);
  return Object.keys(divisions).map(Number).filter(m => m > n && !motifInterdit(c, m, divisions) && motifInterdit(apres, m, divisions));
}

/** joueurs mutés alignés au plus par rencontre */
export const MAX_MUTES = 2;

/** garde au plus MAX_MUTES joueurs mutés, les meilleurs ; les autres restent sur le banc */
export function limiterMutes<T extends { mute?: boolean }>(joueurs: readonly T[], valeur: (j: T) => number): T[] {
  const mutes = joueurs.filter(j => j.mute).sort((a, b) => valeur(b) - valeur(a)).slice(0, MAX_MUTES);
  return joueurs.filter(j => !j.mute || mutes.includes(j));
}
