/**
 * Interclubs simulés : les 6 équipes du GAB dans leurs divisions réelles
 * (saison 2026-2027), dans des poules d'équipes fictives, sur le calendrier
 * réel des journées. Chaque rencontre se joue en 8 matchs (SH1, SH2, SD1,
 * SD2, DH1, DD1, DX1, DX2) ; chaque joueur joue au plus 2 matchs, jamais deux
 * dans la même discipline. Victoire 3 points, nul 2, défaite 1.
 */
import { limiterMutes } from "./reglement.ts";
import type { Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import { pointsMatchDouble, pointsMatchSimple, type Cotes } from "./cote.ts";
import type { MembreClub } from "./effectif.ts";
import { choisir, entier, gaussienne, type Hasard } from "./hasard.ts";
import { plusJours } from "./calendrier.ts";
import { DISCIPLINES, probaVictoire, type Discipline } from "./niveau.ts";
import { coteDansSerie, nomAleatoire, sigleClub, tirerMatch, type SetJoue } from "./tournoi.ts";
import { complementarite, styleDeNom, type StyleJeu } from "./styles.ts";

export type CodeMatchIC = "SH1" | "SH2" | "SD1" | "SD2" | "DH1" | "DD1" | "DX1" | "DX2";
export const CODES_IC: readonly CodeMatchIC[] = ["SH1", "SH2", "SD1", "SD2", "DH1", "DD1", "DX1", "DX2"];

const DISCIPLINE_DU_CODE: Record<CodeMatchIC, Discipline> = {
  SH1: "simple", SH2: "simple", SD1: "simple", SD2: "simple", DH1: "double", DD1: "double", DX1: "mixte", DX2: "mixte",
};

/** un joueur d'une équipe adverse (ceux du GAB sont des membres de l'effectif) */
export interface JoueurAdverse {
  id: string;
  nom: string;
  genre: Genre;
  cotes: Cotes;
  niveau: Cotes;
}

export interface EquipeIC {
  id: string;
  nom: string;
  sigle: string;
  /** numéro d'équipe du GAB, null pour une équipe adverse */
  gab: number | null;
  joueurs: JoueurAdverse[];
}

export interface MatchIC {
  code: CodeMatchIC;
  /** identifiants des joueurs de chaque camp (domicile, extérieur) */
  joueurs: [string[], string[]];
  noms: [string[], string[]];
  cotes: [number[], number[]];
  sets: SetJoue[];
  /** 0 = domicile, 1 = extérieur */
  vainqueur: 0 | 1;
  /** points de cote gagnés ou perdus par les joueurs du GAB sur ce match */
  points?: Record<string, number>;
}

export interface RencontreIC {
  id: string;
  date: string;
  journee: number;
  domicile: string;
  exterieur: string;
  jouee: boolean;
  score?: [number, number];
  matchs?: MatchIC[];
}

export interface PouleIC {
  equipeGab: number;
  division: string;
  libelle: string;
  equipes: EquipeIC[];
  rencontres: RencontreIC[];
}

export interface Interclubs {
  poules: PouleIC[];
}

interface Division {
  equipe: number;
  division: string;
  libelle: string;
  nombre: number;
  dates: string[];
  /** séries des joueurs des équipes adverses, de la plus forte à la plus faible */
  series: Classement[];
  villes: string[];
}

const VILLES_REGION = ["Voiron", "Échirolles", "Meylan", "Crolles", "Vienne", "Bourgoin-Jallieu", "Villefontaine", "Chambéry",
  "Annecy", "Valence", "Romans-sur-Isère", "Lyon", "Saint-Étienne", "Aix-les-Bains", "Albertville", "Gap", "Montélimar",
  "Bourg-en-Bresse", "Villeurbanne", "Thonon-les-Bains", "Annemasse", "Roanne"];
const VILLES_NATIONALES = ["Marseille", "Toulouse", "Nice", "Montpellier", "Clermont-Ferrand", "Dijon", "Nîmes", "Avignon",
  "Lyon", "Saint-Étienne", "Aix-en-Provence", "Perpignan", "Toulon"];

/** département de chaque ville, pour le sigle des clubs */
const DEPARTEMENTS: Record<string, string> = {
  "Voiron": "38", "Échirolles": "38", "Meylan": "38", "Crolles": "38", "Vienne": "38", "Bourgoin-Jallieu": "38", "Villefontaine": "38",
  "Chambéry": "73", "Aix-les-Bains": "73", "Albertville": "73", "Annecy": "74", "Thonon-les-Bains": "74", "Annemasse": "74",
  "Valence": "26", "Romans-sur-Isère": "26", "Montélimar": "26", "Lyon": "69", "Villeurbanne": "69", "Saint-Étienne": "42",
  "Roanne": "42", "Gap": "05", "Bourg-en-Bresse": "01", "Marseille": "13", "Aix-en-Provence": "13", "Toulouse": "31",
  "Nice": "06", "Montpellier": "34", "Clermont-Ferrand": "63", "Dijon": "21", "Nîmes": "30", "Avignon": "84", "Perpignan": "66", "Toulon": "83",
};

const SAMEDIS_N2 = ["2026-09-19", "2026-10-03", "2026-11-07", "2026-11-28", "2026-12-19", "2027-01-16", "2027-01-30", "2027-03-20", "2027-04-03", "2027-04-17"];
const DIMANCHES_REGION = ["2026-10-04", "2026-11-08", "2026-11-29", "2026-12-20", "2027-01-31", "2027-03-21", "2027-04-04"];

/** divisions et calendriers réels des équipes du GAB (saison 2026-2027) */
export const DIVISIONS: readonly Division[] = [
  { equipe: 1, division: "N2", libelle: "Interclubs nationaux N2 · poule 4", nombre: 6, dates: SAMEDIS_N2, series: ["N2", "N3", "N3", "R4"], villes: VILLES_NATIONALES },
  { equipe: 2, division: "PN", libelle: "Interclubs régionaux AURA · Pré-Nationale B", nombre: 8, dates: DIMANCHES_REGION, series: ["N3", "R4", "R4", "R5"], villes: VILLES_REGION },
  { equipe: 3, division: "R1", libelle: "Interclubs régionaux AURA · Régionale 1 A", nombre: 8, dates: DIMANCHES_REGION, series: ["R4", "R5", "R5", "R6"], villes: VILLES_REGION },
  { equipe: 4, division: "R2", libelle: "Interclubs régionaux AURA · Régionale 2 B", nombre: 8, dates: DIMANCHES_REGION, series: ["R5", "R6", "R6", "D7"], villes: VILLES_REGION },
  { equipe: 5, division: "R3", libelle: "Interclubs régionaux AURA · Régionale 3 D", nombre: 6, dates: ["2026-10-04", "2026-11-08", "2026-12-20", "2027-01-31", "2027-04-04"], series: ["R6", "D7", "D7", "D8"], villes: VILLES_REGION },
  { equipe: 6, division: "PR", libelle: "Interclubs Comité 38 · Pré-Régionale PR2 · poule B", nombre: 4, dates: ["2026-10-04", "2026-11-08", "2026-12-20"], series: ["D7", "D8", "D8", "D9"], villes: VILLES_REGION.slice(0, 11) },
];

/** l'échelle des divisions, de la plus haute à la plus basse */
export const ECHELLE = ["Top 12", "N1", "N2", "N3", "PN", "R1", "R2", "R3", "PR", "D1"] as const;
export type NiveauIC = (typeof ECHELLE)[number];
export const rangDivision = (d: string) => ECHELLE.indexOf(d as NiveauIC);

const SAMEDIS_NATIONAUX = SAMEDIS_N2;
const DATES_R3 = ["2026-10-04", "2026-11-08", "2026-12-20", "2027-01-31", "2027-04-04"];
const DATES_COMITE = ["2026-10-04", "2026-11-08", "2026-12-20"];

/** format de chaque division (saison 2026-2027 ; décalé pour les saisons suivantes) */
const FORMATS: Record<NiveauIC, Omit<Division, "equipe" | "division">> = {
  "Top 12": { libelle: "Interclubs nationaux Top 12", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N1", "N1", "N2"], villes: VILLES_NATIONALES },
  N1: { libelle: "Interclubs nationaux N1", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N1", "N2", "N2", "N3"], villes: VILLES_NATIONALES },
  N2: { libelle: "Interclubs nationaux N2", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N2", "N3", "N3", "R4"], villes: VILLES_NATIONALES },
  N3: { libelle: "Interclubs nationaux N3", nombre: 6, dates: SAMEDIS_NATIONAUX, series: ["N3", "N3", "R4", "R4"], villes: VILLES_NATIONALES },
  PN: { libelle: "Interclubs régionaux AURA · Pré-Nationale", nombre: 8, dates: DIMANCHES_REGION, series: ["N3", "R4", "R4", "R5"], villes: VILLES_REGION },
  R1: { libelle: "Interclubs régionaux AURA · Régionale 1", nombre: 8, dates: DIMANCHES_REGION, series: ["R4", "R5", "R5", "R6"], villes: VILLES_REGION },
  R2: { libelle: "Interclubs régionaux AURA · Régionale 2", nombre: 8, dates: DIMANCHES_REGION, series: ["R5", "R6", "R6", "D7"], villes: VILLES_REGION },
  R3: { libelle: "Interclubs régionaux AURA · Régionale 3", nombre: 6, dates: DATES_R3, series: ["R6", "D7", "D7", "D8"], villes: VILLES_REGION },
  PR: { libelle: "Interclubs Comité 38 · Pré-Régionale", nombre: 4, dates: DATES_COMITE, series: ["D7", "D8", "D8", "D9"], villes: VILLES_REGION.slice(0, 11) },
  D1: { libelle: "Interclubs Comité 38 · Départementale 1", nombre: 4, dates: DATES_COMITE, series: ["D8", "D9", "D9", "P10"], villes: VILLES_REGION.slice(0, 11) },
};

/** la division d'une équipe du club pour une saison : format de l'échelle, dates décalées */
export function divisionPour(equipe: number, niveau: NiveauIC, saison: number): Division {
  const f = FORMATS[niveau];
  return { ...f, equipe, division: niveau, libelle: f.libelle, dates: f.dates.map(d => plusJours(d, 364 * saison)) };
}

export interface BilanEquipeIC {
  equipe: number;
  division: string;
  rang: number;
  nombre: number;
  evolution: "montée" | "descente" | "maintien";
  nouvelle: NiveauIC;
}

/**
 * fin de saison : le premier de chaque poule monte, le dernier descend ; une
 * équipe ne peut pas jouer au-dessus de celle qui la précède dans le club
 */
export function bilanInterclubs(ic: Interclubs): BilanEquipeIC[] {
  const bilan = ic.poules.map(poule => {
    const cl = classementPoule(poule);
    const rang = cl.findIndex(l => l.equipe.gab != null) + 1;
    const r = Math.max(0, rangDivision(poule.division));
    const monte = rang === 1 && r > 0, descend = rang === cl.length && r < ECHELLE.length - 1;
    return {
      equipe: poule.equipeGab, division: poule.division, rang, nombre: cl.length,
      evolution: (monte ? "montée" : descend ? "descente" : "maintien") as BilanEquipeIC["evolution"],
      nouvelle: ECHELLE[monte ? r - 1 : descend ? r + 1 : r],
    };
  }).sort((a, b) => a.equipe - b.equipe);
  for (let i = 1; i < bilan.length; i++) {
    if (rangDivision(bilan[i].nouvelle) < rangDivision(bilan[i - 1].nouvelle)) bilan[i] = { ...bilan[i], nouvelle: bilan[i - 1].nouvelle, evolution: bilan[i].evolution === "montée" ? "maintien" : bilan[i].evolution };
  }
  return bilan;
}

function equipeAdverse(h: Hasard, div: Division, ville: string, n: number): EquipeIC {
  // le niveau d'une équipe varie d'une série autour de celui de la division
  const decalage = entier(h, -1, 1);
  const serie = (i: number) => {
    const base = div.series[Math.min(div.series.length - 1, i)];
    const ordre = ["N1", "N2", "N3", "R4", "R5", "R6", "D7", "D8", "D9", "P10"];
    return ordre[Math.max(0, Math.min(ordre.length - 1, ordre.indexOf(base) - decalage))] as Classement;
  };
  const joueurs: JoueurAdverse[] = [];
  for (const [genre, nombre] of [["homme", 6], ["femme", 5]] as [Genre, number][]) {
    for (let i = 0; i < nombre; i++) {
      const cotes = {} as Cotes, niveau = {} as Cotes;
      for (const d of DISCIPLINES) {
        cotes[d] = coteDansSerie(h, serie(i), genre, d);
        niveau[d] = Math.max(400, Math.round(cotes[d] + gaussienne(h, 0, 100)));
      }
      joueurs.push({ id: `a${div.equipe}-${n}-${joueurs.length}`, nom: nomAleatoire(h, genre), genre, cotes, niveau });
    }
  }
  const forme = choisir(h, ["{v} Badminton", "BC {v}", "Volant {v}", "Badminton Club {v}", "Plumes de {v}"]);
  return { id: `e${div.equipe}-${n}`, nom: forme.replace("{v}", ville), sigle: sigleClub(h, DEPARTEMENTS[ville]), gab: null, joueurs };
}

/** rencontres aller-retour d'une poule (méthode du cercle), regroupées par date */
function calendrierPoule(div: Division, equipes: EquipeIC[]): RencontreIC[] {
  const n = equipes.length;
  const ordre = [...equipes.map(e => e.id)];
  const tours: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const tour: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ordre[i], b = ordre[n - 1 - i];
      tour.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    tours.push(tour);
    ordre.splice(1, 0, ordre.pop()!);
  }
  const allerRetour = [...tours, ...tours.map(t => t.map(([a, b]) => [b, a] as [string, string]))];
  const parDate = allerRetour.length / div.dates.length;
  return allerRetour.flatMap((tour, k) => tour.map(([domicile, exterieur], i) => ({
    id: `${div.equipe}-${k + 1}-${i}`, date: div.dates[Math.floor(k / parDate)], journee: k + 1, domicile, exterieur, jouee: false,
  })));
}

export function genererInterclubs(h: Hasard, niveaux?: Record<number, NiveauIC>, saison = 0): Interclubs {
  const divisions = niveaux ? DIVISIONS.map(d => divisionPour(d.equipe, niveaux[d.equipe] ?? (d.division as NiveauIC), saison)) : DIVISIONS;
  return {
    poules: divisions.map(div => {
      const gab: EquipeIC = { id: `gab-${div.equipe}`, nom: `Grenoble Alpes Badminton ${div.equipe}`, sigle: "GAB38", gab: div.equipe, joueurs: [] };
      // tirage des villes adverses (mélange de Fisher-Yates)
      const melange = [...div.villes];
      for (let i = melange.length - 1; i > 0; i--) { const j = entier(h, 0, i); [melange[i], melange[j]] = [melange[j], melange[i]]; }
      const villes = melange.slice(0, div.nombre - 1);
      const equipes = [gab, ...villes.map((v, i) => equipeAdverse(h, div, v, i))];
      return { equipeGab: div.equipe, division: div.division, libelle: div.libelle, equipes, rencontres: calendrierPoule(div, equipes) };
    }),
  };
}

/** un joueur tel qu'il apparaît dans une composition */
export interface Aligne { id: string; nom: string; genre: Genre; cotes: Cotes; niveau: Cotes; mute?: boolean; /** style de jeu (le joueur) ; sinon tiré de son nom */ style?: StyleJeu }

/** complémentarité des styles d'une paire, en points de cote (rien en simple) */
export const bonusPaire = (js: readonly Aligne[]) => (js.length === 2 ? complementarite(js[0].style ?? styleDeNom(js[0].nom), js[1].style ?? styleDeNom(js[1].nom)) : 0);

/** au plus deux mutés par rencontre : les meilleurs jouent, les autres restent sur le banc */
export const sansMutesEnTrop = (joueurs: readonly Aligne[]): Aligne[] =>
  limiterMutes(joueurs, j => { const [a, b] = DISCIPLINE_COTES(j.cotes); return (a + b) / 2; });
const DISCIPLINE_COTES = (c: Cotes) => [c.simple, c.double, c.mixte].sort((x, y) => y - x);

/** identifiant du joueur dans les compositions */
export const ID_JOUEUR = "joueur";

/** composition d'une équipe pour une rencontre : 8 matchs, 2 matchs au plus par joueur, jamais deux dans la même discipline */
export function composer(joueurs: Aligne[]): Record<CodeMatchIC, Aligne[]> {
  const nb = new Map<string, number>();
  const libre = (j: Aligne, deja: Aligne[]) => (nb.get(j.id) ?? 0) < 2 && !deja.includes(j);
  const prendre = (liste: Aligne[]) => { for (const j of liste) nb.set(j.id, (nb.get(j.id) ?? 0) + 1); return liste; };
  const par = (genre: Genre, d: Discipline) => joueurs.filter(j => j.genre === genre).sort((a, b) => b.cotes[d] - a.cotes[d]);
  const hommesS = par("homme", "simple"), femmesS = par("femme", "simple");
  const c = {} as Record<CodeMatchIC, Aligne[]>;
  c.SH1 = prendre(hommesS.slice(0, 1)); c.SH2 = prendre(hommesS.slice(1, 2));
  c.SD1 = prendre(femmesS.slice(0, 1)); c.SD2 = prendre(femmesS.slice(1, 2));
  // une paire incomplète n'est pas alignée (le match sera perdu par forfait)
  const paire = (liste: Aligne[]) => (liste.length === 2 ? prendre(liste) : []);
  c.DH1 = paire(par("homme", "double").filter(j => libre(j, [])).slice(0, 2));
  c.DD1 = paire(par("femme", "double").filter(j => libre(j, [])).slice(0, 2));
  const mixtes: Aligne[] = [];
  for (const code of ["DX1", "DX2"] as const) {
    const h = par("homme", "mixte").find(j => libre(j, mixtes));
    const f = par("femme", "mixte").find(j => libre(j, mixtes));
    if (!h || !f) { c[code] = []; continue; }
    mixtes.push(h, f);
    c[code] = prendre([h, f]);
  }
  return c;
}

const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** points de cote d'un camp sur un match joué (recalculés d'après les cotes du match) */
export function pointsDuMatch(m: MatchIC, k: 0 | 1): Record<string, number> {
  const d = DISCIPLINE_DU_CODE[m.code];
  const [moi, adv] = [m.cotes[k], m.cotes[1 - k]], gagne = m.vainqueur === k;
  if (!m.sets.length || !moi.length || !adv.length) return {};
  if (d === "simple") return { [m.joueurs[k][0]]: pointsMatchSimple(moi[0], adv[0], gagne) };
  if (moi.length !== 2 || adv.length !== 2) return {};
  const pts = pointsMatchDouble([moi[0], moi[1]], [adv[0], adv[1]], gagne);
  return { [m.joueurs[k][0]]: pts[0], [m.joueurs[k][1]]: pts[1] };
}

/** bonus de temps de jeu par rencontre manquée (en matchs gagnés espérés), plafonné */
export const BONUS_TEMPS_DE_JEU = 0.12;
const PLAFOND_TEMPS_DE_JEU = 0.3;

/**
 * l'envie de faire jouer chacun : plus un joueur a manqué de rencontres de son
 * équipe cette saison, plus le capitaine pense à lui
 */
export function tempsDeJeuDansLaPoule(poule: PouleIC, equipe: EquipeIC, joueurs: readonly Aligne[]): Map<string, number> {
  const jouees = poule.rencontres.filter(r => r.jouee && (r.domicile === equipe.id || r.exterieur === equipe.id));
  const res = new Map<string, number>();
  for (const j of joueurs) {
    const presences = jouees.filter(r => (r.matchs ?? []).some(m => m.joueurs[r.domicile === equipe.id ? 0 : 1].includes(j.id))).length;
    res.set(j.id, Math.min(PLAFOND_TEMPS_DE_JEU, BONUS_TEMPS_DE_JEU * (jouees.length - presences)));
  }
  return res;
}

/** toutes les combinaisons de k éléments d'une liste */
function combinaisons<T>(xs: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (xs.length < k) return [];
  const [tete, ...reste] = xs;
  return [...combinaisons(reste, k - 1).map(c => [tete, ...c]), ...combinaisons(reste, k)];
}

/**
 * la composition du capitaine : il cherche à gagner le plus de matchs possible
 * face à la composition probable de l'adversaire, d'après les cotes. Il peut
 * donc économiser un joueur sur le simple pour le garder pour un mixte serré,
 * ou lui faire jouer les deux doubles, ce qui ouvre des places aux autres.
 * Les règles restent celles de la composition : 2 matchs au plus par joueur,
 * jamais deux dans la même discipline, n°1 devant n°2 (cotes).
 */
export function composerPourGagner(
  nous: Aligne[], eux: Record<CodeMatchIC, Aligne[]>, tempsDeJeu: ReadonlyMap<string, number> = new Map(),
): Record<CodeMatchIC, Aligne[]> {
  const hommes = nous.filter(j => j.genre === "homme"), femmes = nous.filter(j => j.genre === "femme");
  // le capitaine sait quelles paires se complètent
  const cote = (js: Aligne[], d: Discipline) => moyenne(js.map(j => j.cotes[d])) + bonusPaire(js);
  // un match qu'il n'aligne pas est perdu ; un match que l'adversaire ne peut pas présenter est gagné
  // le capitaine tient aussi au temps de jeu : celui qui a peu joué passe devant, à valeur proche
  const envie = (js: Aligne[]) => js.reduce((a, j) => a + (tempsDeJeu.get(j.id) ?? 0), 0);
  const chance = (code: CodeMatchIC, js: Aligne[]) => {
    const d = DISCIPLINE_DU_CODE[code];
    if (!js.length) return 0;
    return (eux[code].length ? probaVictoire(cote(js, d), cote(eux[code], d), d) : 1) + envie(js);
  };
  const ordre = (js: Aligne[], d: Discipline) => [...js].sort((a, b) => b.cotes[d] - a.cotes[d]);
  // les simples et le double d'un genre, pour ceux qui restent disponibles après les mixtes
  const meilleursSimplesEtDouble = (joueurs: Aligne[], codes: [CodeMatchIC, CodeMatchIC, CodeMatchIC], dejaMixte: Set<string>) => {
    let meilleur = { valeur: -1, simples: [] as Aligne[], double: [] as Aligne[] };
    const nbSimples = Math.min(2, joueurs.length);
    for (const simples of combinaisons(joueurs, nbSimples)) {
      const s = ordre(simples, "simple");
      const vSimples = chance(codes[0], s.slice(0, 1)) + chance(codes[1], s.slice(1, 2));
      // le double : jamais plus de deux matchs (un simple et un mixte déjà joués interdisent le double)
      const libres = joueurs.filter(j => !(simples.includes(j) && dejaMixte.has(j.id)));
      const paires = libres.length >= 2 ? combinaisons(libres, 2) : [[]];
      for (const paire of paires) {
        const v = vSimples + chance(codes[2], paire);
        if (v > meilleur.valeur) meilleur = { valeur: v, simples: s, double: paire };
      }
    }
    return meilleur;
  };
  let meilleure: { valeur: number; c: Record<CodeMatchIC, Aligne[]> } | null = null;
  const nbMixtes = Math.min(2, hommes.length, femmes.length);
  for (const h of combinaisons(hommes, nbMixtes)) for (const f of combinaisons(femmes, nbMixtes)) {
    const appariements = nbMixtes === 2 ? [[[h[0], f[0]], [h[1], f[1]]], [[h[0], f[1]], [h[1], f[0]]]] : nbMixtes === 1 ? [[[h[0], f[0]]]] : [[]];
    for (const paires of appariements) {
      const triees = [...paires].sort((a, b) => cote(b, "mixte") - cote(a, "mixte"));
      const vMixtes = chance("DX1", triees[0] ?? []) + chance("DX2", triees[1] ?? []);
      const enMixte = new Set(triees.flat().map(j => j.id));
      const mh = meilleursSimplesEtDouble(hommes, ["SH1", "SH2", "DH1"], enMixte);
      const mf = meilleursSimplesEtDouble(femmes, ["SD1", "SD2", "DD1"], enMixte);
      const valeur = vMixtes + mh.valeur + mf.valeur;
      if (!meilleure || valeur > meilleure.valeur + 1e-9) {
        meilleure = {
          valeur,
          c: {
            SH1: mh.simples.slice(0, 1), SH2: mh.simples.slice(1, 2), SD1: mf.simples.slice(0, 1), SD2: mf.simples.slice(1, 2),
            DH1: mh.double, DD1: mf.double, DX1: triees[0] ?? [], DX2: triees[1] ?? [],
          },
        };
      }
    }
  }
  return meilleure?.c ?? composer(nous);
}

/**
 * joue les rencontres d'interclubs d'une date ; renvoie les interclubs mis à
 * jour et les points de cote gagnés ou perdus par les joueurs du GAB
 */
export function jouerRencontres(
  h: Hasard, ic: Interclubs, effectif: MembreClub[], date: string, joueur?: { equipe: number; aligne: Aligne },
): { interclubs: Interclubs; points: Map<string, Partial<Cotes>>; jouees: { poule: PouleIC; rencontre: RencontreIC }[] } {
  const points = new Map<string, Partial<Cotes>>();
  const jouees: { poule: PouleIC; rencontre: RencontreIC }[] = [];
  const ajouter = (id: string, d: Discipline, v: number) => {
    const p = points.get(id) ?? {};
    p[d] = (p[d] ?? 0) + v;
    points.set(id, p);
  };
  const poules = ic.poules.map(poule => {
    if (!poule.rencontres.some(r => r.date === date && !r.jouee)) return poule;
    const joueursDe = (id: string): Aligne[] => {
      const e = poule.equipes.find(x => x.id === id)!;
      if (e.gab == null) return e.joueurs;
      const membres: Aligne[] = effectif.filter(m => m.equipe === e.gab);
      return sansMutesEnTrop(joueur?.equipe === e.gab ? [...membres, joueur.aligne] : membres);
    };
    const rencontres = poule.rencontres.map(r => {
      if (r.date !== date || r.jouee) return r;
      const temps = (id: string) => tempsDeJeuDansLaPoule(poule, poule.equipes.find(e => e.id === id)!, joueursDe(id));
      // chaque capitaine du GAB compose pour gagner face à la composition probable de l'adversaire
      const probables = [composer(joueursDe(r.domicile)), composer(joueursDe(r.exterieur))];
      const estGab = (id: string) => poule.equipes.find(e => e.id === id)!.gab != null;
      const compo = [
        estGab(r.domicile) ? composerPourGagner(joueursDe(r.domicile), probables[1], temps(r.domicile)) : probables[0],
        estGab(r.exterieur) ? composerPourGagner(joueursDe(r.exterieur), probables[0], temps(r.exterieur)) : probables[1],
      ];
      const gab = [poule.equipes.find(e => e.id === r.domicile)!.gab != null, poule.equipes.find(e => e.id === r.exterieur)!.gab != null];
      const matchs: MatchIC[] = [];
      for (const code of CODES_IC) {
        const [a, b] = [compo[0][code], compo[1][code]];
        if (!a.length && !b.length) continue;
        const d = DISCIPLINE_DU_CODE[code];
        // une équipe qui ne peut pas présenter le match le perd par forfait (sans points de cote)
        if (!a.length || !b.length) {
          matchs.push({
            code, joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.length ? a.map(j => j.nom) : ["forfait"], b.length ? b.map(j => j.nom) : ["forfait"]],
            cotes: [a.map(j => j.cotes[d]), b.map(j => j.cotes[d])], sets: [], vainqueur: a.length ? 0 : 1,
          });
          continue;
        }
        // en double, la complémentarité des styles de chaque paire compte
        const p = probaVictoire(moyenne(a.map(j => j.niveau[d])) + bonusPaire(a) + gaussienne(h, 0, 50), moyenne(b.map(j => j.niveau[d])) + bonusPaire(b) + gaussienne(h, 0, 50), d);
        const { vainqueur, sets } = tirerMatch(h, p);
        const v: 0 | 1 = vainqueur === "a" ? 0 : 1;
        const parMatch: Record<string, number> = {};
        // points de cote des joueurs du GAB (interclubs : coefficient 1)
        [a, b].forEach((camp, k) => {
          if (!gab[k]) return;
          const adv = k === 0 ? b : a, gagne = v === k;
          if (d === "simple") parMatch[camp[0].id] = pointsMatchSimple(camp[0].cotes[d], adv[0].cotes[d], gagne);
          else if (camp.length === 2 && adv.length === 2) {
            const pts = pointsMatchDouble([camp[0].cotes[d], camp[1].cotes[d]], [adv[0].cotes[d], adv[1].cotes[d]], gagne);
            parMatch[camp[0].id] = pts[0]; parMatch[camp[1].id] = pts[1];
          }
        });
        for (const [id, pts] of Object.entries(parMatch)) ajouter(id, d, pts);
        matchs.push({
          code, joueurs: [a.map(j => j.id), b.map(j => j.id)], noms: [a.map(j => j.nom), b.map(j => j.nom)],
          cotes: [a.map(j => j.cotes[d]), b.map(j => j.cotes[d])], sets, vainqueur: v, ...(Object.keys(parMatch).length ? { points: parMatch } : {}),
        });
      }
      const score: [number, number] = [matchs.filter(m => m.vainqueur === 0).length, matchs.filter(m => m.vainqueur === 1).length];
      const jouee: RencontreIC = { ...r, jouee: true, score, matchs };
      jouees.push({ poule, rencontre: jouee });
      return jouee;
    });
    return { ...poule, rencontres };
  });
  return { interclubs: { poules }, points, jouees };
}

export interface LigneClassementIC {
  equipe: EquipeIC;
  joues: number; victoires: number; nuls: number; defaites: number;
  points: number; matchsGagnes: number; matchsPerdus: number;
}

/** classement d'une poule : points (victoire 3, nul 2, défaite 1), puis écart de matchs */
export function classementPoule(poule: PouleIC): LigneClassementIC[] {
  const lignes = new Map(poule.equipes.map(e => [e.id, { equipe: e, joues: 0, victoires: 0, nuls: 0, defaites: 0, points: 0, matchsGagnes: 0, matchsPerdus: 0 }]));
  for (const r of poule.rencontres.filter(x => x.jouee && x.score)) {
    const [sa, sb] = r.score!;
    for (const [id, pour, contre] of [[r.domicile, sa, sb], [r.exterieur, sb, sa]] as [string, number, number][]) {
      const l = lignes.get(id)!;
      l.joues++; l.matchsGagnes += pour; l.matchsPerdus += contre;
      if (pour > contre) { l.victoires++; l.points += 3; } else if (pour === contre) { l.nuls++; l.points += 2; } else { l.defaites++; l.points += 1; }
    }
  }
  return [...lignes.values()].sort((a, b) => b.points - a.points || (b.matchsGagnes - b.matchsPerdus) - (a.matchsGagnes - a.matchsPerdus));
}

export const nomEquipe = (poule: PouleIC, id: string) => poule.equipes.find(e => e.id === id)?.nom ?? id;
