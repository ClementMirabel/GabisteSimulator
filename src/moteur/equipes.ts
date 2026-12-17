/**
 * Tournois par équipes : des équipes de 2 à 6 joueurs, mixtes ou non, avec
 * un capitaine qui inscrit l'équipe et compose les rencontres. N'importe qui
 * peut être capitaine : le joueur monte son équipe (ses coéquipiers
 * acceptent selon l'affinité) et choisit lui-même sa composition, ou un ami
 * l'invite dans la sienne. Les équipes adverses se forment aussi entre amis.
 *
 * Formats (deux matchs par joueur au plus) :
 *  - duo : deux joueurs du même genre, deux simples et le double ;
 *  - duo mixte : un homme et une femme, simple homme, simple dame et mixte ;
 *  - trio mixte : deux joueurs d'un genre et un de l'autre, le double des
 *    deux premiers et deux mixtes ;
 *  - 2 gars 2 filles : 4 à 6 joueurs (deux hommes et deux femmes au moins),
 *    DH, DD et deux mixtes, ou SH, SD et deux mixtes. À 2-2, la rencontre se
 *    décide aux sets, puis aux points.
 *
 * Déroulé : avec 4 ou 5 équipes, une poule unique (chacun contre chacun)
 * sur une journée. Au-delà, des poules de 4 le samedi, puis les deux premiers
 * de chaque poule en tableau final (quarts, demies, finale) le dimanche :
 * à 8 équipes, 3 rencontres le samedi et 2 le dimanche pour les finalistes.
 */
import type { Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import type { Cotes } from "./cote.ts";
import { choisir, entier, gaussienne, type Hasard } from "./hasard.ts";
import { bonusPaire, type Aligne } from "./interclubs.ts";
import { DISCIPLINES, classementDeCote, probaVictoire, type Discipline } from "./niveau.ts";
import { PROFILS_REGIONAUX, profilRegional, type ProfilRegional } from "./regional.ts";
import { amisRegionaux } from "./reseau.ts";
import { complementarite, styleDeNom } from "./styles.ts";
import { coteDansSerie, nomAleatoire, sigleClub, tirerMatch, type SetJoue } from "./tournoi.ts";

export type FormatEquipe = "duo" | "duo-mixte" | "trio-mixte" | "quatuor-doubles" | "quatuor-simples";

/** une place dans la composition : un match, sa discipline, le genre de chaque joueur (null : au choix, mais les deux d'un double sont du même genre) */
export interface PlaceCompo { code: string; discipline: Discipline; genres: (Genre | null)[] }

export const FORMATS_EQUIPE: Record<FormatEquipe, { libelle: string; min: number; max: number; description: string; places: PlaceCompo[] }> = {
  "duo": {
    libelle: "Équipes de 2 (même genre)", min: 2, max: 2, description: "deux simples et un double",
    places: [{ code: "S1", discipline: "simple", genres: [null] }, { code: "S2", discipline: "simple", genres: [null] }, { code: "D", discipline: "double", genres: [null, null] }],
  },
  "duo-mixte": {
    libelle: "Équipes de 2 (un homme, une femme)", min: 2, max: 2, description: "simple homme, simple dame et mixte",
    places: [{ code: "SH", discipline: "simple", genres: ["homme"] }, { code: "SD", discipline: "simple", genres: ["femme"] }, { code: "DX", discipline: "mixte", genres: ["homme", "femme"] }],
  },
  "trio-mixte": {
    libelle: "Équipes de 3 (mixtes)", min: 3, max: 3, description: "un double et deux mixtes",
    places: [{ code: "D", discipline: "double", genres: [null, null] }, { code: "DX1", discipline: "mixte", genres: ["homme", "femme"] }, { code: "DX2", discipline: "mixte", genres: ["homme", "femme"] }],
  },
  "quatuor-doubles": {
    libelle: "2 gars 2 filles (4 à 6 joueurs)", min: 4, max: 6, description: "double hommes, double dames et deux mixtes",
    places: [{ code: "DH", discipline: "double", genres: ["homme", "homme"] }, { code: "DD", discipline: "double", genres: ["femme", "femme"] },
      { code: "DX1", discipline: "mixte", genres: ["homme", "femme"] }, { code: "DX2", discipline: "mixte", genres: ["homme", "femme"] }],
  },
  "quatuor-simples": {
    libelle: "2 gars 2 filles (4 à 6 joueurs)", min: 4, max: 6, description: "simple homme, simple dame et deux mixtes",
    places: [{ code: "SH", discipline: "simple", genres: ["homme"] }, { code: "SD", discipline: "simple", genres: ["femme"] },
      { code: "DX1", discipline: "mixte", genres: ["homme", "femme"] }, { code: "DX2", discipline: "mixte", genres: ["homme", "femme"] }],
  },
};

/** une composition : pour chaque match, les identifiants des joueurs alignés */
export type Composition = Record<string, string[]>;

/** une équipe est-elle conforme au format ? (genres des joueurs, capitaine compris) */
export function compositionConforme(format: FormatEquipe, genres: readonly Genre[]): boolean {
  const h = genres.filter(g => g === "homme").length, f = genres.length - h;
  const { min, max } = FORMATS_EQUIPE[format];
  if (genres.length < min || genres.length > max) return false;
  if (format === "duo") return h === 2 || f === 2;
  if (format === "duo-mixte") return h === 1 && f === 1;
  if (format === "trio-mixte") return h >= 1 && f >= 1;
  return h >= 2 && f >= 2;
}

/** les genres qu'il faut au moins trouver pour compléter une équipe (le joueur en fait partie), selon les possibilités */
export function genresManquants(format: FormatEquipe, genre: Genre): Genre[][] {
  const autre: Genre = genre === "homme" ? "femme" : "homme";
  if (format === "duo") return [[genre]];
  if (format === "duo-mixte") return [[autre]];
  if (format === "trio-mixte") return [[genre, autre], [autre, autre]];
  return [[autre, genre, autre]];
}

/** les places numérotées d'un format (S1/S2, DX1/DX2) : le n°1 doit être au moins aussi fort que le n°2 */
function placesHierarchisees(format: FormatEquipe): [string, string, Discipline][] {
  const places = FORMATS_EQUIPE[format].places;
  return places.flatMap(p => {
    const m = /^(.*)1$/.exec(p.code);
    const deux = m && places.find(q => q.code === `${m[1]}2`);
    return deux ? [[p.code, deux.code, p.discipline] as [string, string, Discipline]] : [];
  });
}

/** la cote moyenne des joueurs d'une place (comme en interclubs) */
const coteDeLaPlace = (joueurs: readonly { id: string; cotes?: Cotes }[], ids: readonly string[], d: Discipline) =>
  moyenne(ids.map(id => joueurs.find(j => j.id === id)?.cotes?.[d] ?? 0));

/**
 * pourquoi une composition n'est pas valable (null si elle l'est) : chaque
 * match rempli, joueurs de l'équipe aux bons genres (les deux d'un double du
 * même genre), deux matchs au plus par joueur, pas deux fois la même paire,
 * et la hiérarchie : le n°1 (S1, DX1) au moins aussi fort que le n°2
 */
export function erreurComposition(format: FormatEquipe, joueurs: readonly { id: string; genre: Genre; cotes?: Cotes }[], compo: Composition): string | null {
  const genreDe = new Map(joueurs.map(j => [j.id, j.genre]));
  const nb = new Map<string, number>();
  const paires = new Set<string>();
  for (const place of FORMATS_EQUIPE[format].places) {
    const ids = compo[place.code] ?? [];
    if (ids.length !== place.genres.length || ids.some(id => !id)) return `${place.code} : composition incomplète`;
    if (new Set(ids).size !== ids.length) return `${place.code} : le même joueur deux fois`;
    for (const [i, id] of ids.entries()) {
      const g = genreDe.get(id);
      if (!g) return `${place.code} : ce joueur ne fait pas partie de l'équipe`;
      if (place.genres[i] && place.genres[i] !== g) return `${place.code} : il faut ${place.genres[i] === "homme" ? "un homme" : "une femme"}`;
      nb.set(id, (nb.get(id) ?? 0) + 1);
    }
    if (place.genres.length === 2 && place.genres.every(x => x === null) && genreDe.get(ids[0]) !== genreDe.get(ids[1])) return `${place.code} : un double se joue entre joueurs du même genre`;
    const cle = [...ids].sort().join("+");
    if (ids.length === 2 && paires.has(cle)) return `${place.code} : la même paire ne joue pas deux matchs`;
    paires.add(cle);
  }
  for (const [id, n] of nb) if (n > 2) return `${joueurs.find(j => j.id === id) ? "un joueur" : id} joue ${n} matchs (deux au plus)`;
  if (joueurs.every(j => j.cotes)) {
    for (const [un, deux, d] of placesHierarchisees(format)) {
      if (coteDeLaPlace(joueurs, compo[deux] ?? [], d) > coteDeLaPlace(joueurs, compo[un] ?? [], d)) return `${deux} devant ${un} : le n°1 doit avoir la meilleure cote (hiérarchie)`;
    }
  }
  return null;
}

/** remet les places numérotées dans l'ordre de la hiérarchie (le plus fort en n°1) */
export function ordonnerHierarchie(format: FormatEquipe, joueurs: readonly { id: string; cotes?: Cotes }[], compo: Composition): Composition {
  const res = { ...compo };
  for (const [un, deux, d] of placesHierarchisees(format)) {
    if (coteDeLaPlace(joueurs, res[deux] ?? [], d) > coteDeLaPlace(joueurs, res[un] ?? [], d)) [res[un], res[deux]] = [res[deux], res[un]];
  }
  return res;
}

const moyenne = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** toutes les combinaisons de k éléments */
function combinaisons<T>(xs: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (xs.length < k) return [];
  const [tete, ...reste] = xs;
  return [...combinaisons(reste, k - 1).map(c => [tete, ...c]), ...combinaisons(reste, k)];
}

/**
 * la composition d'un capitaine : la plus forte possible d'après les cotes
 * et la complémentarité des paires (essais de toutes les combinaisons
 * valables, il y en a peu)
 */
export function composerAuto(format: FormatEquipe, joueurs: readonly Aligne[]): Composition {
  const places = FORMATS_EQUIPE[format].places;
  const options = places.map(place => combinaisons(joueurs, place.genres.length).flatMap(js => {
    // les permutations utiles : l'homme d'abord dans un mixte
    const ordonnes = place.genres.every(g => g === null) ? [js] : [js, [...js].reverse()];
    return ordonnes.filter(o => o.every((j, i) => !place.genres[i] || place.genres[i] === j.genre) && (o.length < 2 || place.genres[0] !== null || o[0].genre === o[1].genre));
  }));
  const force = (place: PlaceCompo, js: Aligne[]) => moyenne(js.map(j => j.cotes[place.discipline])) + bonusPaire(js);
  let meilleure: { valeur: number; compo: Composition } | null = null;
  // essai de proche en proche, en coupant dès qu'un joueur dépasse deux matchs ou qu'une paire revient
  const nb = new Map<string, number>();
  const paires = new Set<string>();
  const essayer = (k: number, compo: Composition, valeur: number) => {
    if (k === places.length) {
      if (!meilleure || valeur > meilleure.valeur) meilleure = { valeur, compo: { ...compo } };
      return;
    }
    for (const js of options[k]) {
      const cle = js.length === 2 ? js.map(j => j.id).sort().join("+") : "";
      if (js.some(j => (nb.get(j.id) ?? 0) >= 2) || (cle && paires.has(cle))) continue;
      js.forEach(j => nb.set(j.id, (nb.get(j.id) ?? 0) + 1));
      if (cle) paires.add(cle);
      essayer(k + 1, { ...compo, [places[k].code]: js.map(j => j.id) }, valeur + force(places[k], js));
      js.forEach(j => nb.set(j.id, nb.get(j.id)! - 1));
      if (cle) paires.delete(cle);
    }
  };
  essayer(0, {}, 0);
  // échanger deux places de même discipline ne change pas la force de l'équipe : le plus fort en n°1
  return ordonnerHierarchie(format, joueurs, (meilleure as { compo: Composition } | null)?.compo ?? {});
}

export interface MatchEquipe {
  libelle: string;
  discipline: Discipline;
  joueurs: [Aligne[], Aligne[]];
  sets: SetJoue[];
  vainqueur: 0 | 1;
}

/**
 * une rencontre entre deux équipes, sur leurs compositions (celle du
 * capitaine, ou la meilleure possible) ; à égalité de matchs, les sets puis
 * les points départagent. `joues` : les sets d'un match déjà joué point par
 * point par le joueur (ceux de l'équipe a d'abord)
 */
export function jouerRencontreEquipes(
  h: Hasard, a: readonly Aligne[], b: readonly Aligne[], format: FormatEquipe, compoA?: Composition, compoB?: Composition, joues?: (code: string) => SetJoue[] | undefined,
): { matchs: MatchEquipe[]; score: [number, number]; vainqueur: 0 | 1 } {
  const [ca, cb] = [compoA ?? composerAuto(format, a), compoB ?? composerAuto(format, b)];
  const de = (equipe: readonly Aligne[], ids: string[]) => ids.map(id => equipe.find(j => j.id === id)!).filter(Boolean);
  const matchs = FORMATS_EQUIPE[format].places.map((place): MatchEquipe => {
    const nous = de(a, ca[place.code] ?? []), eux = de(b, cb[place.code] ?? []), d = place.discipline;
    // un match qu'une équipe ne peut pas présenter est perdu
    if (!nous.length || !eux.length) return { libelle: place.code, discipline: d, joueurs: [nous, eux], sets: [], vainqueur: nous.length ? 0 : 1 };
    const p = probaVictoire(moyenne(nous.map(j => j.niveau[d])) + bonusPaire(nous) + gaussienne(h, 0, 50), moyenne(eux.map(j => j.niveau[d])) + bonusPaire(eux) + gaussienne(h, 0, 50), d);
    const deja = joues?.(place.code);
    if (deja) return { libelle: place.code, discipline: d, joueurs: [nous, eux], sets: deja, vainqueur: deja.filter(s => s.a > s.b).length === 2 ? 0 : 1 };
    const { vainqueur, sets } = tirerMatch(h, p);
    return { libelle: place.code, discipline: d, joueurs: [nous, eux], sets, vainqueur: vainqueur === "a" ? 0 : 1 };
  });
  const score: [number, number] = [matchs.filter(m => m.vainqueur === 0).length, matchs.filter(m => m.vainqueur === 1).length];
  if (score[0] !== score[1]) return { matchs, score, vainqueur: score[0] > score[1] ? 0 : 1 };
  let sets = 0, pts = 0;
  for (const m of matchs) for (const s of m.sets) { sets += s.a > s.b ? 1 : -1; pts += s.a - s.b; }
  return { matchs, score, vainqueur: sets > 0 || (sets === 0 && pts >= 0) ? 0 : 1 };
}

export interface EquipeTournoi {
  id: string;
  nom: string;
  joueurs: Aligne[];
  /** composition imposée par le capitaine (sinon la meilleure possible) */
  composition?: Composition;
}

/** les genres d'une équipe adverse, selon le format */
function genresAdverses(h: Hasard, format: FormatEquipe): Genre[] {
  if (format === "duo") return h.suivant() < 0.5 ? ["homme", "homme"] : ["femme", "femme"];
  if (format === "duo-mixte") return ["homme", "femme"];
  if (format === "trio-mixte") return h.suivant() < 0.5 ? ["homme", "homme", "femme"] : ["homme", "femme", "femme"];
  const extra = entier(h, 0, 2);
  return [...["homme", "homme", "femme", "femme"] as Genre[], ...Array.from({ length: extra }, () => choisir<Genre>(h, ["homme", "femme"]))];
}

/** le total de complémentarité des paires qu'une équipe pourrait former */
const affiniteDeJeu = (js: readonly Aligne[]) => combinaisons(js, 2).reduce((s, [x, y]) => s + complementarite(x.style ?? styleDeNom(x.nom), y.style ?? styleDeNom(y.nom)), 0);

/**
 * une équipe adverse, formée entre amis d'un même club : des joueurs de
 * niveaux voisins dans les séries du tournoi, et parmi trois groupes
 * possibles, celui dont les jeux se complètent le mieux (on fait équipe avec
 * ceux avec qui on aime jouer)
 */
export function equipeAdverse(h: Hasard, format: FormatEquipe, series: readonly Classement[], k: number, departements: readonly string[] = []): EquipeTournoi {
  const genres = genresAdverses(h, format);
  // ceux qui montent une équipe font des tournois : rarement non classés ou P12 (cote plancher partout)
  const habitues = series.filter(s => s !== "NC" && s !== "P12");
  const plage = habitues.length ? habitues : series;
  const base = entier(h, 0, plage.length - 1);
  const club = sigleClub(h, choisir(h, departements.length ? departements : ["38", "38", "38", "73", "74", "26", "69"]));
  const groupe = (essai: number): Aligne[] => genres.map((genre, i): Aligne => {
    const niveauJoueur = base + entier(h, -1, 1);
    const cotes = {} as Cotes, niveau = {} as Cotes;
    for (const d of DISCIPLINES) {
      // un joueur n'a pas le même classement dans les trois disciplines
      const serie = plage[Math.max(0, Math.min(plage.length - 1, niveauJoueur + entier(h, -1, 1)))];
      cotes[d] = coteDansSerie(h, serie, genre, d);
      niveau[d] = Math.max(400, Math.round(cotes[d] + gaussienne(h, 0, 100)));
    }
    return { id: `eq${k}-${essai}-${i}`, nom: nomAleatoire(h, genre), genre, cotes, niveau };
  });
  const joueurs = [groupe(0), groupe(1), groupe(2)].sort((a, b) => affiniteDeJeu(b) - affiniteDeJeu(a))[0];
  return { id: `eq${k}`, nom: `${club} · ${joueurs.slice(0, 2).map(j => j.nom.split(" ").filter(x => x === x.toUpperCase()).join(" ") || j.nom).join(" / ")}`, joueurs };
}

/** départements proches de Grenoble : leurs équipes viennent aux tournois par équipes du coin */
const PROCHES_EQUIPES = new Set(["38", "73", "74", "26", "69"]);

/**
 * une vraie équipe de la région : un joueur qui fait des tournois, ses partenaires habituels (on monte
 * son équipe entre amis), complétée par des joueurs de son club d'un niveau voisin ; tous admis dans les
 * séries, jamais deux fois le même joueur (`pris`) ; null si le club n'a pas de quoi former l'équipe
 */
export function equipeReelle(h: Hasard, format: FormatEquipe, series: readonly Classement[], k: number, pris: Set<string>, local: boolean | ((club: string) => number)): EquipeTournoi | null {
  const genres = genresAdverses(h, format);
  const admis = (p: ProfilRegional) => p.club && p.club !== "GAB38" && !pris.has(p.nom)
    && DISCIPLINES.some(d => series.includes(classementDeCote(p.cotes[d], p.genre, d)));
  // `local` : l'attrait du tournoi pour chaque club (distance au lieu), ou un simple « clubs proches de Grenoble »
  const graines = PROFILS_REGIONAUX.filter(p => admis(p) && (local !== true || PROCHES_EQUIPES.has(p.departement ?? "")));
  if (!graines.length) return null;
  // plus on fait de tournois, plus on monte des équipes ; et plus le club est proche, plus on vient
  const poids = graines.map(p => p.tournoisParSaison * (typeof local === "function" ? local(p.club ?? "") : 1));
  let x = h.suivant() * poids.reduce((s, w) => s + w, 0);
  const graine = graines.find((_, i) => (x -= poids[i]) < 0) ?? graines[graines.length - 1];
  const manque = (g: Genre, equipe: ProfilRegional[]) => genres.filter(y => y === g).length - equipe.filter(p => p.genre === g).length;
  const equipe: ProfilRegional[] = [graine];
  // d'abord le cercle d'amis du meneur (base régionale), puis les partenaires habituels de l'équipe, de proche en proche
  for (const nom of amisRegionaux(graine.nom)) {
    const ami = profilRegional(nom);
    if (ami && admis(ami) && !equipe.includes(ami) && manque(ami.genre, equipe) > 0) equipe.push(ami);
  }
  for (let i = 0; i < equipe.length && equipe.length < genres.length; i++) {
    for (const q of equipe[i].partenaires) {
      const ami = PROFILS_REGIONAUX[q.index];
      if (ami && admis(ami) && !equipe.includes(ami) && manque(ami.genre, equipe) > 0) equipe.push(ami);
    }
  }
  // puis des joueurs du même club, du niveau le plus proche
  const niveau = (p: ProfilRegional) => Math.max(p.cotes.simple, p.cotes.double, p.cotes.mixte);
  const duClub = PROFILS_REGIONAUX.filter(p => p.club === graine.club && admis(p) && !equipe.includes(p))
    .sort((a, b) => Math.abs(niveau(a) - niveau(graine)) - Math.abs(niveau(b) - niveau(graine)));
  for (const p of duClub) if (manque(p.genre, equipe) > 0) equipe.push(p);
  if (equipe.length < genres.length) return null;
  for (const p of equipe) pris.add(p.nom);
  const joueurs = equipe.map((p, i): Aligne => {
    const niv = {} as Cotes;
    for (const d of DISCIPLINES) niv[d] = Math.max(400, Math.round(p.cotes[d] + gaussienne(h, 0, 100)));
    return { id: `eq${k}-r${i}`, nom: p.nom, genre: p.genre, cotes: { ...p.cotes }, niveau: niv };
  });
  return { id: `eq${k}`, nom: `${graine.club} · ${joueurs.slice(0, 2).map(j => j.nom.split(" ").filter(m => m === m.toUpperCase()).join(" ") || j.nom).join(" / ")}`, joueurs };
}

export interface RencontreTournoiEquipes {
  tour: string;
  /** jour du tournoi : 0 le premier (poules), 1 le lendemain (tableau final) */
  jour: 0 | 1;
  adversaire: string;
  /** l'équipe adverse (pour composer en fonction d'elle) */
  adversaireJoueurs: Aligne[];
  matchs: MatchEquipe[];
  score: [number, number];
  victoire: boolean;
}

export interface BilanTournoiEquipes {
  /** rencontres de l'équipe du joueur, dans l'ordre */
  rencontres: RencontreTournoiEquipes[];
  /** jusqu'où elle est allée */
  stade: "vainqueur" | "finale" | "demi-finale" | "quart de finale" | "poule";
  /** rang dans sa poule */
  rangPoule: number;
  equipes: number;
}

/** équipes jusqu'auxquelles le tournoi se joue en poule unique, sur une journée */
export const POULE_UNIQUE_MAX = 5;
/** le tournoi se joue-t-il sur deux jours (poules puis tableau final le lendemain) ? */
export const surDeuxJours = (equipes: number) => equipes > POULE_UNIQUE_MAX;
/** matchs joués par un joueur dans une rencontre (deux au plus par joueur, presque toujours deux) */
export const MATCHS_PAR_RENCONTRE = 2;
/** rencontres possibles de son équipe chaque jour (poule, puis tableau final si elle se qualifie) */
export function rencontresParJour(equipes: number): [number, number] {
  if (!surDeuxJours(equipes)) return [equipes - 1, 0];
  let nPoules = 2;
  while (nPoules * 2 * 4 <= equipes) nPoules *= 2;
  const parPoule = Math.ceil(equipes / nPoules);
  return [parPoule - 1, Math.log2(nPoules * 2)];
}

/**
 * le tournoi, de la première poule à la finale : l'équipe du joueur est
 * `equipes[0]` ; les autres rencontres se jouent aussi (classements de poule).
 * `compoNous(k)` : la composition choisie pour la k-ième rencontre de l'équipe
 * du joueur (sinon celle de la journée). Les tirages ne dépendent que de ce qui
 * précède : rejouer avec une composition de plus ne change pas les rencontres
 * déjà jouées. `joues(k, code)` : les sets d'un match de cette rencontre que
 * le joueur a joué point par point (les siens d'abord).
 */
export function simulerTournoiEquipes(h: Hasard, equipes: readonly EquipeTournoi[], format: FormatEquipe, compoNous?: (k: number) => Composition | undefined, joues?: (k: number, code: string) => [number, number][] | undefined): BilanTournoiEquipes {
  // une poule unique pour un petit tableau ; sinon un nombre de poules en puissance de 2, pour un tableau final complet (deux qualifiés par poule)
  const unique = !surDeuxJours(equipes.length);
  let nPoules = unique ? 1 : 2;
  while (!unique && nPoules * 2 * 4 <= equipes.length) nPoules *= 2;
  const poules: EquipeTournoi[][] = Array.from({ length: nPoules }, () => []);
  // répartition en serpentin (les équipes arrivent dans un ordre quelconque)
  equipes.forEach((e, i) => poules[Math.floor(i / nPoules) % 2 === 0 ? i % nPoules : nPoules - 1 - (i % nPoules)].push(e));
  // chaque capitaine compose une fois pour la journée
  const compos = new Map(equipes.map(e => [e.id, e.composition ?? composerAuto(format, e.joueurs)]));
  const miennes: RencontreTournoiEquipes[] = [];
  const compoDe = (e: EquipeTournoi) => (e.id === equipes[0].id ? compoNous?.(miennes.length) : undefined) ?? compos.get(e.id);
  const jouer = (a: EquipeTournoi, b: EquipeTournoi) => {
    const enA = a.id === equipes[0].id, k = miennes.length;
    const imposes = enA || b.id === equipes[0].id ? (code: string) => joues?.(k, code)?.map(([moi, eux]) => (enA ? { a: moi, b: eux } : { a: eux, b: moi })) : undefined;
    return jouerRencontreEquipes(h, a.joueurs, b.joueurs, format, compoDe(a), compoDe(b), imposes);
  };
  const noter = (tour: string, a: EquipeTournoi, b: EquipeTournoi, r: ReturnType<typeof jouerRencontreEquipes>) => {
    const jour: 0 | 1 = tour === "Poule" ? 0 : 1;
    if (a.id === equipes[0].id) miennes.push({ tour, jour, adversaire: b.nom, adversaireJoueurs: b.joueurs, matchs: r.matchs, score: r.score, victoire: r.vainqueur === 0 });
    else if (b.id === equipes[0].id) miennes.push({
      tour, jour, adversaire: a.nom, adversaireJoueurs: a.joueurs, score: [r.score[1], r.score[0]], victoire: r.vainqueur === 1,
      matchs: r.matchs.map(m => ({ ...m, joueurs: [m.joueurs[1], m.joueurs[0]], sets: m.sets.map(s => ({ a: s.b, b: s.a })), vainqueur: (1 - m.vainqueur) as 0 | 1 })),
    });
  };
  const qualifies: EquipeTournoi[][] = [];
  let rangPoule = 0;
  for (const poule of poules) {
    const bilan = new Map(poule.map(e => [e.id, { e, v: 0, m: 0 }]));
    for (let i = 0; i < poule.length; i++) for (let j = i + 1; j < poule.length; j++) {
      const r = jouer(poule[i], poule[j]);
      noter("Poule", poule[i], poule[j], r);
      bilan.get(poule[i].id)!.v += r.vainqueur === 0 ? 1 : 0; bilan.get(poule[j].id)!.v += r.vainqueur === 1 ? 1 : 0;
      bilan.get(poule[i].id)!.m += r.score[0] - r.score[1]; bilan.get(poule[j].id)!.m += r.score[1] - r.score[0];
    }
    const classement = [...bilan.values()].sort((a, b) => b.v - a.v || b.m - a.m).map(x => x.e);
    const ici = classement.findIndex(e => e.id === equipes[0].id);
    if (ici >= 0) rangPoule = ici + 1;
    qualifies.push(classement.slice(0, 2));
  }
  // poule unique : le classement de la poule fait le palmarès
  if (unique) return { rencontres: miennes, stade: rangPoule === 1 ? "vainqueur" : "poule", rangPoule, equipes: equipes.length };
  // tableau final : les premiers de poule contre les deuxièmes d'une autre poule
  let tableau: EquipeTournoi[] = [];
  for (let i = 0; i < qualifies.length; i++) tableau.push(qualifies[i][0], qualifies[(i + 1) % qualifies.length][1]);
  let stade: BilanTournoiEquipes["stade"] = "poule";
  if (tableau.some(e => e.id === equipes[0].id)) {
    while (tableau.length > 1) {
      const tour = tableau.length === 2 ? "Finale" : tableau.length === 4 ? "Demi-finale" : tableau.length === 8 ? "Quart de finale" : "Huitième de finale";
      if (tableau.some(e => e.id === equipes[0].id)) stade = tableau.length === 2 ? "finale" : tableau.length === 4 ? "demi-finale" : "quart de finale";
      const suivant: EquipeTournoi[] = [];
      for (let i = 0; i + 1 < tableau.length; i += 2) {
        const r = jouer(tableau[i], tableau[i + 1]);
        noter(tour, tableau[i], tableau[i + 1], r);
        suivant.push(r.vainqueur === 0 ? tableau[i] : tableau[i + 1]);
      }
      tableau = suivant;
    }
    if (tableau[0].id === equipes[0].id) stade = "vainqueur";
  }
  return { rencontres: miennes, stade, rangPoule, equipes: equipes.length };
}
