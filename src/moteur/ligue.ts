/**
 * La ligue des interclubs tenue d'une saison à l'autre, des divisions
 * nationales (ICN) aux régionales AURA (Pré-Nationale, R1, R2, R3) : les
 * vraies poules de 2026-2027 (ICBaD), puis, chaque fin de saison, les montées
 * et descentes. Seules les poules des équipes du GAB sont jouées match par
 * match dans le jeu ; les autres sont simulées d'après la force des équipes
 * (leurs joueurs dans la base régionale), avec les vrais résultats quand on
 * les connaît. Elles servent aux adversaires de barrage (le vrai 3e de l'autre
 * poule) et à composer les poules de la saison suivante.
 *
 * Passage aux ICN 2027-2028 (tableau de la FFBaD) : Top 12 → Élite 1 (les deux
 * premiers de chaque poule et les deux meilleurs des barrages Top 12/N1) ou
 * Élite 2 ; N1 → Élite 2 (le meilleur 2e) ou N1 ; N2 → N1 (les deux premiers et
 * les meilleurs 3es) ; N3 → N2 (le premier et les meilleurs 2es), N3, ou
 * Pré-Nationale (5e et 6e). Les phases de classement, dont le format n'est pas
 * publié, sont départagées par la force des équipes. Ensuite : le premier
 * monte, le dernier descend (les deux derniers en R2).
 */
import { aleaDeCle } from "./club.ts";
import { CLUBS_REGIONAUX, equipesDesClubs, type EquipeDeClub } from "./regional.ts";
import interclubsReels from "../donnees/interclubs-reels.json" with { type: "json" };

/** les divisions régionales, au format fixe */
export type DivisionLigue = "PN" | "R1" | "R2" | "R3";
export const DIVISIONS_LIGUE: readonly DivisionLigue[] = ["PN", "R1", "R2", "R3"];
/** poules par division et équipes par poule (ICR AURA 2026-2027) */
export const FORMAT_LIGUE: Record<DivisionLigue, { poules: number; taille: number }> = {
  PN: { poules: 2, taille: 8 }, R1: { poules: 2, taille: 8 }, R2: { poules: 2, taille: 8 }, R3: { poules: 4, taille: 6 },
};
/** le comité de l'Isère, sous la R3 : PR1 et PR2 (deux poules de 4, puis montée et maintien), D1 */
export type DivisionComite = "PR1" | "PR2" | "D1";
export const DIVISIONS_COMITE: readonly DivisionComite[] = ["PR1", "PR2", "D1"];
const FORMAT_COMITE: Record<DivisionComite, { poules: number; taille: number }> = { PR1: { poules: 2, taille: 4 }, PR2: { poules: 2, taille: 4 }, D1: { poules: 3, taille: 6 } };
/** l'échelle des divisions de la ligue, de la plus haute à la plus basse */
export const echelleLigue = (saison: number): string[] => [...(saison === 0 ? ["Top 12", "N1", "N2", "N3"] : ["Élite 1", "Élite 2", "N1", "N2", "N3"]), ...DIVISIONS_LIGUE, ...DIVISIONS_COMITE];
const formatFixe = (d: string) => (FORMAT_LIGUE as Record<string, { poules: number; taille: number }>)[d] ?? (FORMAT_COMITE as Record<string, { poules: number; taille: number }>)[d];
const estComite = (d: string): d is DivisionComite => (DIVISIONS_COMITE as readonly string[]).includes(d);
/** équipes par poule en nationale */
const TAILLE_NATIONALE = 6;
/** départements de la région AURA : seules leurs équipes descendent de nationale en Pré-Nationale (les autres vont dans leur ligue) */
const DEPARTEMENTS_AURA = new Set(["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"]);
const deLaRegion = (e: EquipeLigue) => DEPARTEMENTS_AURA.has(e.code.split("-")[0]);
/** seules les équipes de l'Isère descendent de R3 en Pré-Régionale de l'Isère */
const deLIsere = (e: EquipeLigue) => e.code.startsWith("38-");
/** peut-elle entrer dans cette division ? (la PN pour la région, le comité pour l'Isère) */
const admise = (e: EquipeLigue, d: string) => (d === "PN" ? deLaRegion(e) : estComite(d) ? deLIsere(e) : true);

/** une équipe de la ligue : « 69-BACLY-1 », le club (sigle du jeu, « BACLY69 ») et son numéro */
export interface EquipeLigue { code: string; nom: string; club?: string; numero?: number }

export interface Ligue {
  /** saison du jeu (0 = 2026-2027) */
  saison: number;
  /** graine de la partie (classements simulés toujours les mêmes) */
  graine?: number;
  /** les poules de chaque division (« Top 12 », « N3 », « PN », « R1 »…) */
  divisions: Record<string, EquipeLigue[][]>;
}

interface RencontreReelle { domicile: string; exterieur: string; score?: [number, number] }
type PouleDonnees = { titre: string; equipes: EquipeLigue[]; rencontres: RencontreReelle[] };
const REELS = interclubsReels as unknown as { saison: number; region?: PouleDonnees[]; national?: PouleDonnees[]; comite?: PouleDonnees[] };

const divisionDuTitre = (titre: string): string | null =>
  /TOP12|Top 12/i.test(titre) ? "Top 12" : /Nationaux N1\b/.test(titre) ? "N1" : /Nationaux N2\b/.test(titre) ? "N2" : /Nationaux N3\b/.test(titre) ? "N3"
    : /PR1 - Phase 1/.test(titre) ? "PR1" : /PR2 - Phase 1/.test(titre) ? "PR2" : /Comité 38 D1 - /.test(titre) ? "D1"
    : /Pré-National/i.test(titre) ? "PN" : /\bR1\b/.test(titre) ? "R1" : /\bR2\b/.test(titre) ? "R2" : /\bR3\b/.test(titre) ? "R3" : null;

/** le code d'une équipe du GAB */
export const codeGab = (equipe: number) => `38-GAB-${equipe}`;
export const numeroGab = (code: string): number | null => { const m = code.match(/^38-GAB-(\d+)$/); return m ? Number(m[1]) : null; };

/** la ligue de 2026-2027, d'après ICBaD ; null sans données */
export function ligueInitiale(graine = 0): Ligue | null {
  if (!REELS.region?.length) return null;
  const divisions: Record<string, EquipeLigue[][]> = {};
  // un même code dans deux divisions (ICBaD : deux équipes distinctes) : celle de la division la plus basse est distinguée
  const vus = new Set<string>();
  for (const p of [...(REELS.national ?? []), ...REELS.region, ...(REELS.comite ?? [])]) {
    const d = divisionDuTitre(p.titre);
    if (!d) continue;
    (divisions[d] ??= []).push(p.equipes.map(e => {
      const code = vus.has(e.code) ? `${e.code}·${d}` : e.code;
      vus.add(e.code);
      return { code, nom: e.nom, ...(e.club ? { club: e.club } : {}), ...(e.numero ? { numero: e.numero } : {}) };
    }));
  }
  return { saison: REELS.saison - 2026, graine, divisions };
}

/** l'équipe de la base régionale qui correspond (même club, numéro le plus proche) */
export function equipeDuClub(e: EquipeLigue): EquipeDeClub | undefined {
  return equipesDesClubs().filter(x => x.club === e.club).sort((a, b) => Math.abs(a.numero - (e.numero ?? 1)) - Math.abs(b.numero - (e.numero ?? 1)))[0];
}

/** force d'une équipe : moyenne des meilleures cotes de ses 4 premiers hommes et 3 premières femmes ; null si on ne la connaît pas */
function force(e: EquipeLigue): number | null {
  const x = equipeDuClub(e);
  if (!x) return null;
  const meilleure = (c: { simple: number; double: number; mixte: number }) => Math.max(c.simple, c.double, c.mixte);
  const cotes = [...x.hommes.slice(0, 4), ...x.femmes.slice(0, 3)].map(p => meilleure(p.cotes));
  return cotes.reduce((a, b) => a + b, 0) / cotes.length;
}

/**
 * le classement simulé d'une poule (aller-retour) : les vrais résultats
 * quand on les connaît (la saison des données), sinon une victoire d'autant
 * plus probable que l'équipe est forte ; toujours le même pour une même partie
 */
export function classementSimule(poule: readonly EquipeLigue[], saison: number, graine: number, reelles: readonly RencontreReelle[] = []): EquipeLigue[] {
  const forces = poule.map(force);
  const connues = forces.filter((f): f is number => f != null);
  const moyenne = connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : 1500;
  const f = (i: number) => forces[i] ?? moyenne - 50;
  const points = poule.map(() => 0);
  for (let i = 0; i < poule.length; i++) for (let j = 0; j < poule.length; j++) {
    if (i === j) continue;
    const reel = reelles.find(r => r.domicile === poule[i].code && r.exterieur === poule[j].code && r.score);
    const gagneDomicile = reel ? reel.score![0] > reel.score![1] : aleaDeCle(`${graine}|${saison}|${poule[i].code}|${poule[j].code}|ligue`) < 1 / (1 + 10 ** (-(f(i) - f(j)) / 250));
    points[gagneDomicile ? i : j] += 1;
  }
  return poule.map((e, i) => ({ e, p: points[i], f: f(i) })).sort((a, b) => b.p - a.p || b.f - a.f).map(x => x.e);
}

/** une ligne du classement d'une poule de la ligue */
export interface LigneLigue { equipe: EquipeLigue; joues: number; victoires: number; defaites: number }

/**
 * le classement d'une poule à un moment de la saison : les journées jouées
 * dans l'ordre d'un calendrier aller-retour (`part` : la part des journées
 * déjà jouées, de 0 à 1), avec les vrais résultats quand on les connaît et,
 * sinon, le même tirage que le classement de fin de saison
 */
export function classementPartiel(poule: readonly EquipeLigue[], saison: number, graine: number, reelles: readonly RencontreReelle[], part: number): LigneLigue[] {
  const forces = poule.map(force);
  const connues = forces.filter((f): f is number => f != null);
  const moyenne = connues.length ? connues.reduce((a, b) => a + b, 0) / connues.length : 1500;
  const f = (i: number) => forces[i] ?? moyenne - 50;
  // les tours d'un calendrier aller-retour (méthode du cercle)
  const ids = poule.map((_, i) => i);
  if (ids.length % 2) ids.push(-1);
  const tours: [number, number][][] = [];
  const ordre = [...ids];
  for (let r = 0; r < ordre.length - 1; r++) {
    const tour: [number, number][] = [];
    for (let i = 0; i < ordre.length / 2; i++) {
      const a = ordre[i], b = ordre[ordre.length - 1 - i];
      if (a >= 0 && b >= 0) tour.push(r % 2 ? [b, a] : [a, b]);
    }
    tours.push(tour);
    ordre.splice(1, 0, ordre.pop()!);
  }
  const tous = [...tours, ...tours.map(t => t.map(([a, b]) => [b, a] as [number, number]))];
  const joues = Math.round(Math.max(0, Math.min(1, part)) * tous.length);
  const lignes = poule.map(equipe => ({ equipe, joues: 0, victoires: 0, defaites: 0 }));
  for (const tour of tous.slice(0, joues)) for (const [i, j] of tour) {
    const reel = reelles.find(r => r.domicile === poule[i].code && r.exterieur === poule[j].code && r.score);
    const gagneDomicile = reel ? reel.score![0] > reel.score![1] : aleaDeCle(`${graine}|${saison}|${poule[i].code}|${poule[j].code}|ligue`) < 1 / (1 + 10 ** (-(f(i) - f(j)) / 250));
    lignes[i].joues++; lignes[j].joues++;
    lignes[gagneDomicile ? i : j].victoires++; lignes[gagneDomicile ? j : i].defaites++;
  }
  return lignes.map((l, i) => ({ l, f: f(i) })).sort((a, b) => b.l.victoires - a.l.victoires || b.f - a.f).map(x => x.l);
}

/** les vrais résultats connus (saison des données) */
export const resultatsReels = (ligue: Ligue): RencontreReelle[] =>
  (ligue.saison === REELS.saison - 2026 ? [...(REELS.national ?? []), ...(REELS.region ?? []), ...(REELS.comite ?? [])].flatMap(p => p.rencontres) : []);

/**
 * le classement de chaque poule de la ligue : celui du jeu pour les poules
 * des équipes du GAB (fourni par `classementJoue`), simulé pour les autres
 */
export function classementsLigue(ligue: Ligue, graine: number, classementJoue: (equipeGab: number) => string[] | null): Record<string, EquipeLigue[][]> {
  const reelles = resultatsReels(ligue);
  const res: Record<string, EquipeLigue[][]> = {};
  for (const [d, poules] of Object.entries(ligue.divisions)) {
    res[d] = poules.map(poule => {
      const gab = poule.map(e => numeroGab(e.code)).find((n): n is number => n != null);
      const joue = gab != null ? classementJoue(gab) : null;
      if (joue?.length) {
        const ordre = joue.map(code => poule.find(e => e.code === code)).filter((e): e is EquipeLigue => !!e);
        if (ordre.length === poule.length) return ordre;
      }
      return classementSimule(poule, ligue.saison, graine, reelles);
    });
  }
  return res;
}

/**
 * un adversaire de barrage réel : l'équipe à ce rang d'une poule de cette
 * division (une autre que celle du club si `saufCode` y est), toujours la même
 * pour une même partie ; null si la ligue ne la connaît pas
 */
export function equipeAuRang(classements: Record<string, EquipeLigue[][]>, division: string, rang: number, saufCode: string | null, cle: string, exclus: ReadonlySet<string> = new Set()): EquipeLigue | null {
  const poules = (classements[division] ?? []).filter(p => !saufCode || !p.some(e => e.code === saufCode));
  const candidates = poules.map(p => p[rang - 1]).filter((e): e is EquipeLigue => !!e && numeroGab(e.code) == null && !exclus.has(e.code));
  return candidates.length ? candidates[Math.floor(aleaDeCle(cle) * candidates.length)] : null;
}

// ---------------------------------------------------------------- géographie (poules nationales)

/** préfectures des départements de métropole : pour composer des poules nationales proches */
const PREFECTURES: Record<string, [number, number]> = {
  "01": [46.2, 5.22], "02": [49.56, 3.62], "03": [46.57, 3.33], "04": [44.09, 6.24], "05": [44.56, 6.08], "06": [43.7, 7.27], "07": [44.74, 4.6], "08": [49.77, 4.72],
  "09": [42.97, 1.61], "10": [48.3, 4.08], "11": [43.21, 2.35], "12": [44.35, 2.57], "13": [43.3, 5.37], "14": [49.18, -0.37], "15": [44.93, 2.44], "16": [45.65, 0.16],
  "17": [46.16, -1.15], "18": [47.08, 2.4], "19": [45.27, 1.77], "21": [47.32, 5.04], "22": [48.51, -2.76], "23": [46.17, 1.87], "24": [45.18, 0.72], "25": [47.24, 6.02],
  "26": [44.93, 4.89], "27": [49.02, 1.15], "28": [48.45, 1.49], "29": [48.0, -4.1], "30": [43.84, 4.36], "31": [43.6, 1.44], "32": [43.65, 0.59], "33": [44.84, -0.58],
  "34": [43.61, 3.88], "35": [48.11, -1.68], "36": [46.81, 1.69], "37": [47.39, 0.69], "38": [45.19, 5.72], "39": [46.67, 5.55], "40": [43.89, -0.5], "41": [47.59, 1.33],
  "42": [45.44, 4.39], "43": [45.04, 3.88], "44": [47.22, -1.55], "45": [47.9, 1.9], "46": [44.45, 1.44], "47": [44.2, 0.62], "48": [44.52, 3.5], "49": [47.47, -0.55],
  "50": [49.12, -1.09], "51": [48.96, 4.36], "52": [48.11, 5.14], "53": [48.07, -0.77], "54": [48.69, 6.18], "55": [48.77, 5.16], "56": [47.66, -2.76], "57": [49.12, 6.18],
  "58": [46.99, 3.16], "59": [50.63, 3.06], "60": [49.43, 2.08], "61": [48.43, 0.09], "62": [50.29, 2.78], "63": [45.78, 3.08], "64": [43.3, -0.37], "65": [43.23, 0.08],
  "66": [42.7, 2.9], "67": [48.57, 7.75], "68": [48.08, 7.36], "69": [45.76, 4.84], "70": [47.62, 6.15], "71": [46.31, 4.83], "72": [48.0, 0.2], "73": [45.56, 5.92],
  "74": [45.9, 6.13], "75": [48.86, 2.35], "76": [49.44, 1.1], "77": [48.54, 2.66], "78": [48.8, 2.13], "79": [46.32, -0.46], "80": [49.89, 2.3], "81": [43.93, 2.15],
  "82": [44.02, 1.35], "83": [43.12, 5.93], "84": [43.95, 4.81], "85": [46.67, -1.43], "86": [46.58, 0.34], "87": [45.83, 1.26], "88": [48.17, 6.45], "89": [47.8, 3.57],
  "90": [47.64, 6.86], "91": [48.63, 2.44], "92": [48.89, 2.21], "93": [48.91, 2.44], "94": [48.79, 2.46], "95": [49.04, 2.08], "2A": [41.93, 8.74], "2B": [42.7, 9.45],
};
const position = (e: EquipeLigue): [number, number] => PREFECTURES[e.code.split("-")[0]] ?? [46.6, 2.5];
const distance2 = (a: [number, number], b: [number, number]) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) * 0.7) ** 2;

/**
 * des poules proches géographiquement (au moins `nombre`) : des centres de
 * départ les plus éloignés les uns des autres, puis chacun prend ses plus
 * proches, places limitées, et les centres se recalent
 */
export function poulesGeographiques(equipes: EquipeLigue[], nombre = 0): EquipeLigue[][] {
  if (!equipes.length) return [];
  const n = Math.min(equipes.length, Math.max(1, nombre, Math.round(equipes.length / TAILLE_NATIONALE)));
  const capacite = Math.ceil(equipes.length / n);
  // le premier centre au nord, puis chaque fois l'équipe la plus loin des centres déjà pris
  const parLatitude = [...equipes].sort((a, b) => position(b)[0] - position(a)[0] || a.code.localeCompare(b.code));
  let centres: [number, number][] = [position(parLatitude[0])];
  while (centres.length < n) {
    const loin = parLatitude.map(e => ({ e, d: Math.min(...centres.map(c => distance2(position(e), c))) })).sort((a, b) => b.d - a.d)[0];
    centres.push(position(loin.e));
  }
  let poules: EquipeLigue[][] = [];
  for (let iteration = 0; iteration < 12; iteration++) {
    poules = Array.from({ length: n }, () => []);
    // les équipes les plus proches d'un centre d'abord
    const choix = equipes.map(e => ({ e, d: centres.map(c => distance2(position(e), c)) })).sort((a, b) => Math.min(...a.d) - Math.min(...b.d));
    for (const { e, d } of choix) {
      const k = d.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x).find(({ i }) => poules[i].length < capacite)!.i;
      poules[k].push(e);
    }
    centres = poules.map((p, k) => (p.length ? [p.reduce((s, e) => s + position(e)[0], 0) / p.length, p.reduce((s, e) => s + position(e)[1], 0) / p.length] : centres[k]) as [number, number]);
  }
  return poules.filter(p => p.length);
}

// ---------------------------------------------------------------- fin de saison

/**
 * la ligue de la saison suivante : où va chaque équipe (le règlement de sa
 * division ; les équipes du GAB, là où leur bilan les envoie), puis chaque
 * division est recomposée : en régionale, au format fixe (une division trop
 * courte est complétée par de vraies équipes de la région d'un niveau proche,
 * une trop longue renvoie ses plus faibles à la division du dessous, en
 * serpentin selon le classement) ; en nationale, en poules de 6 proches
 */
export function ligueSuivante(ligue: Ligue, classements: Record<string, EquipeLigue[][]>, divisionsGab: Record<number, string>, graine: number): Ligue {
  const echelle = echelleLigue(ligue.saison), suivanteEchelle = echelleLigue(ligue.saison + 1);
  const destination = new Map<string, { e: EquipeLigue; d: string; rang: number }>();
  // le rang qui ordonne la division d'arrivée : ceux qui descendent d'au-dessus d'abord, puis ceux qui montent, puis ceux qui restent selon leur classement
  // (une division trop pleine renvoie ainsi les moins bien classés de ceux qui y étaient)
  const placer = (e: EquipeLigue, d: string | null, rang: number, depuis?: string) => {
    if (!d || !suivanteEchelle.includes(d)) return;
    const avant = depuis ? suivanteEchelle.indexOf(depuis) : -1, apres = suivanteEchelle.indexOf(d);
    destination.set(e.code, { e, d, rang: avant < 0 || avant === apres ? rang : avant < apres ? -2 : -1 });
  };
  // les phases de classement et barrages du passage aux ICN, départagés par la force : les meilleurs d'un même rang montent
  const meilleurs = (equipes: EquipeLigue[], nombre: number) => new Set([...equipes].sort((a, b) => (force(b) ?? 0) - (force(a) ?? 0)).slice(0, nombre).map(e => e.code));
  const auRang = (d: string, rang: number) => (classements[d] ?? []).map(p => p[rang - 1]).filter((e): e is EquipeLigue => !!e);
  const passage = ligue.saison === 0 ? {
    top12n1: meilleurs([...auRang("Top 12", 3), ...auRang("Top 12", 4), ...auRang("N1", 1)], 2),
    n1: meilleurs(auRang("N1", 2), 1), n2: meilleurs(auRang("N2", 3), Math.ceil(auRang("N2", 3).length / 3)), n3: meilleurs(auRang("N3", 2), Math.ceil(auRang("N3", 2).length / 3)),
  } : null;
  // PR1 et PR2 : deux poules de 4, puis une poule de montée (les deux premiers de chacune) et de maintien : un classement sur 8
  const enDeuxPhases = (poules: EquipeLigue[][]) => {
    const parForce = (xs: EquipeLigue[]) => [...xs].sort((a, b) => (force(b) ?? 0) - (force(a) ?? 0));
    return [[...parForce(poules.flatMap(p => p.slice(0, 2))), ...parForce(poules.flatMap(p => p.slice(2)))]];
  };
  echelle.forEach((d, k) => {
    for (const poule of (d === "PR1" || d === "PR2" ? enDeuxPhases(classements[d] ?? []) : classements[d] ?? [])) poule.forEach((e, i) => {
      const gab = numeroGab(e.code);
      if (gab != null) { placer(e, divisionsGab[gab] ?? d, i, d); return; }
      const rang = i + 1;
      if (passage && !formatFixe(d)) {
        // le passage aux ICN 2027-2028
        const vers = d === "Top 12" ? (rang <= 2 || ((rang === 3 || rang === 4) && passage.top12n1.has(e.code)) ? "Élite 1" : "Élite 2")
          : d === "N1" ? (rang === 1 && passage.top12n1.has(e.code) ? "Élite 1" : rang === 1 || (rang === 2 && passage.n1.has(e.code)) ? "Élite 2" : "N1")
          : d === "N2" ? (rang <= 2 || (rang === 3 && passage.n2.has(e.code)) ? "N1" : "N2")
          : (rang === 1 || (rang === 2 && passage.n3.has(e.code)) ? "N2" : rang >= 5 ? "PN" : "N3");
        // la Pré-Nationale n'accueille que les équipes de la région (celles qu'on connaît)
        placer(e, admise(e, vers) ? vers : null, i, d);
        return;
      }
      // en PR2, les deux premiers montent ; en R2, PR1 et PR2, les deux derniers descendent
      const montee = rang === 1 || (d === "PR2" && rang === 2);
      const descend = rang === poule.length || ((d === "R2" || d === "PR1" || d === "PR2") && rang === poule.length - 1);
      const dessous = echelle[k + 1] ?? null;
      const monte = suivanteEchelle[suivanteEchelle.indexOf(d) - 1] ?? null;
      placer(e, montee ? (monte ?? d) : descend ? (dessous && admise(e, dessous) ? dessous : null) : d, i, d);
    });
  });
  // les équipes du GAB qui arrivent dans la ligue (de départementale)
  for (const [n, d] of Object.entries(divisionsGab)) if (!destination.has(codeGab(Number(n)))) placer({ code: codeGab(Number(n)), nom: "Grenoble Alpes Badminton", club: "GAB38", numero: Number(n) }, d, 0);
  // la hiérarchie du club : une équipe ne finit jamais au-dessus de l'équipe de numéro inférieur de son club (même niveau permis) ;
  // si elle devait monter au-dessus d'elle, ou si celle-ci descend sous elle, elle se retrouve à son niveau
  const parClub = new Map<string, { e: EquipeLigue; d: string; rang: number }[]>();
  for (const x of destination.values()) if (x.e.club && x.e.club !== "GAB38" && x.e.numero != null) parClub.set(x.e.club, [...(parClub.get(x.e.club) ?? []), x]);
  for (const equipes of parClub.values()) {
    equipes.sort((a, b) => (a.e.numero ?? 0) - (b.e.numero ?? 0));
    for (let i = 1; i < equipes.length; i++) {
      const dessus = equipes[i - 1], x = equipes[i];
      if (rangCommun(x.d) < rangCommun(dessus.d) && admise(x.e, dessus.d)) {
        destination.set(x.e.code, { ...x, d: dessus.d, rang: suivanteEchelle.indexOf(dessus.d) > suivanteEchelle.indexOf(x.d) ? -2 : x.rang });
        equipes[i] = { ...x, d: dessus.d };
      }
    }
  }
  const parDivision = new Map<string, { e: EquipeLigue; rang: number }[]>(suivanteEchelle.map(d => [d, []]));
  for (const { e, d, rang } of destination.values()) parDivision.get(d)!.push({ e, rang });
  const dansLaLigue = new Set([...destination.values()].map(x => x.e.club && `${x.e.club}|${x.e.numero}`));
  const codesPris = new Set([...destination.values()].map(x => x.e.code));
  const divisions: Record<string, EquipeLigue[][]> = {};
  suivanteEchelle.forEach((d, k) => {
    const equipes = parDivision.get(d)!.sort((a, b) => a.rang - b.rang).map(x => x.e);
    // en nationale, autant de poules qu'avant (les montants des autres régions, qu'on ne connaît pas, complètent dans le jeu)
    if (!formatFixe(d)) { divisions[d] = poulesGeographiques(equipes, d === "Élite 1" ? 1 : d === "Élite 2" ? 2 : ligue.divisions[d]?.length ?? 0); return; }
    const { poules, taille } = formatFixe(d);
    const dessous = suivanteEchelle[k + 1];
    // trop d'équipes : les dernières descendent (jamais celles du GAB, déjà placées par leur bilan, ni une équipe qui laisserait
    // au-dessus d'elle une équipe de numéro plus élevé de son club)
    while (equipes.length > poules * taille) {
      const laisse = (e: EquipeLigue) => equipes.some(x => x !== e && x.club && x.club === e.club && (x.numero ?? 0) > (e.numero ?? 0));
      let i = equipes.map(e => numeroGab(e.code) == null && !laisse(e)).lastIndexOf(true);
      if (i < 0) i = equipes.map(e => numeroGab(e.code) == null).lastIndexOf(true);
      const [sortie] = equipes.splice(i, 1);
      // elle ne descend que si elle y a sa place (une équipe hors de l'Isère quitte la ligue au lieu d'aller en Pré-Régionale)
      if (dessous && admise(sortie, dessous)) parDivision.get(dessous)!.push({ e: sortie, rang: -1 });
    }
    // pas assez : les meilleures équipes de la division du dessous montent en plus (repêchage), dans l'ordre de leur classement ;
    // ni celles du GAB (placées par leur bilan) ni celles qui viennent d'y descendre
    // (la R3 ne repêche pas dans la Pré-Régionale de l'Isère : seul le champion d'Isère y monte, les autres comités envoient les leurs)
    if (equipes.length < poules * taille && dessous && d !== "R3") {
      // une équipe ne monte pas au-dessus de l'équipe de numéro inférieur de son club (restée en dessous)
      const audessous = (e: EquipeLigue) => [...parDivision.entries()].some(([dd, liste]) => suivanteEchelle.indexOf(dd) > k
        && liste.some(y => y.e !== e && y.e.club && y.e.club === e.club && (y.e.numero ?? 0) < (e.numero ?? 0)));
      const candidates = parDivision.get(dessous)!.filter(x => x.rang >= 0 && numeroGab(x.e.code) == null && admise(x.e, d) && !audessous(x.e)).sort((a, b) => a.rang - b.rang);
      for (const x of candidates) {
        if (equipes.length >= poules * taille) break;
        equipes.push(x.e);
        parDivision.set(dessous, parDivision.get(dessous)!.filter(y => y !== x));
      }
    }
    // ce qui manque encore : en R3, les champions des autres comités (de vraies équipes de la région hors de l'Isère, d'un niveau proche) ;
    // au comité, des équipes de l'Isère ; jamais une équipe déjà engagée
    if (equipes.length < poules * taille) {
      const forces = equipes.map(force).filter((f): f is number => f != null);
      const cible = forces.length ? forces.reduce((a, b) => a + b, 0) / forces.length : 1500;
      const departement = (club: string) => club.match(/(\d\w)$/)?.[1] ?? "";
      // jamais à contre-sens de la hiérarchie du club (sous une équipe de numéro plus élevé, au-dessus d'une de numéro inférieur)
      const contreSens = (club: string, numero: number) => [...parDivision.entries()].some(([dd, liste]) => liste.some(y => y.e.club === club
        && ((y.e.numero ?? 0) < numero && suivanteEchelle.indexOf(dd) > k || (y.e.numero ?? 0) > numero && suivanteEchelle.indexOf(dd) < k)));
      const libres = equipesDesClubs().filter(x => x.club !== "GAB38" && !dansLaLigue.has(`${x.club}|${x.numero}`) && !contreSens(x.club, x.numero)
        && (estComite(d) ? departement(x.club) === "38" : d === "R3" ? departement(x.club) !== "38" && DEPARTEMENTS_AURA.has(departement(x.club)) : DEPARTEMENTS_AURA.has(departement(x.club))))
        .map(x => ({ x, ecart: Math.abs((force({ code: "", nom: "", club: x.club, numero: x.numero }) ?? 0) - cible) + aleaDeCle(`${graine}|${ligue.saison}|${x.club}|${x.numero}|complete`) * 30 }))
        .sort((a, b) => a.ecart - b.ecart);
      for (const { x } of libres) {
        if (equipes.length >= poules * taille) break;
        dansLaLigue.add(`${x.club}|${x.numero}`);
        // un code unique (une équipe renumérotée garde son ancien code)
        let code = `${departement(x.club)}-${x.club.replace(/\d\w$/, "")}-${x.numero}`;
        while (codesPris.has(code)) code += "·";
        codesPris.add(code);
        equipes.push({ code, nom: CLUBS_REGIONAUX[x.club]?.nom ?? x.club, club: x.club, numero: x.numero });
      }
    }
    // la division est arrêtée : sa liste reflète désormais ses vraies équipes (pour les vérifications des divisions suivantes)
    parDivision.set(d, equipes.map((e, i) => ({ e, rang: i })));
    // en serpentin : chaque poule reçoit des équipes de tous les niveaux
    divisions[d] = Array.from({ length: poules }, () => [] as EquipeLigue[]);
    equipes.forEach((e, i) => divisions[d][Math.floor(i / poules) % 2 === 0 ? i % poules : poules - 1 - (i % poules)].push(e));
  });
  return { saison: ligue.saison + 1, graine: ligue.graine, divisions };
}

/** le rang d'une division dans l'échelle commune aux deux formules (le Top 12 au niveau de l'Élite 1) */
export const rangCommun = (d: string): number => (d === "Top 12" ? 0 : ["Élite 1", "Élite 2", "N1", "N2", "N3", "PN", "R1", "R2", "R3", "PR1", "PR2", "D1", "D2", "D3", "D4"].indexOf(d));

/** le passage d'une saison à l'autre, division par division : celles qui restent, montent, descendent, sortent de la ligue, et celles qui arrivent */
export interface BilanDivision { division: string; avant: number; restent: number; montent: number; descendent: number; sortent: number; apres: number; arrivent: number }

export function bilanPassage(avant: Ligue, apres: Ligue): BilanDivision[] {
  const ou = (l: Ligue) => new Map(Object.entries(l.divisions).flatMap(([d, ps]) => ps.flat().map(e => [e.code, d] as const)));
  const ouAvant = ou(avant), ouApres = ou(apres);
  const divisions = [...new Set([...Object.keys(avant.divisions), ...Object.keys(apres.divisions)])];
  return divisions.map(d => {
    const parti = [...ouAvant].filter(([, x]) => x === d).map(([c]) => ouApres.get(c));
    const arrive = [...ouApres].filter(([, x]) => x === d).map(([c]) => ouAvant.get(c));
    return {
      division: d, avant: parti.length,
      // au même niveau (le Top 12 devenu l'Élite 1, par exemple) : elle reste
      restent: parti.filter(x => x != null && rangCommun(x) === rangCommun(d)).length,
      montent: parti.filter(x => x != null && rangCommun(x) < rangCommun(d)).length,
      descendent: parti.filter(x => x != null && rangCommun(x) > rangCommun(d)).length,
      sortent: parti.filter(x => x == null).length,
      apres: arrive.length, arrivent: arrive.filter(x => x == null || rangCommun(x) !== rangCommun(d)).length,
    };
  }).sort((a, b) => rangCommun(a.division) - rangCommun(b.division));
}
