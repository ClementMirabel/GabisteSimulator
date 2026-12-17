/**
 * L'effectif du club (GAB38) : les vrais membres et leurs classements
 * (données publiques myffbad, voir donnees.ts), ou à défaut un effectif
 * généré à partir de la répartition réelle des niveaux, avec des noms fictifs.
 */
import { CLASSEMENTS, rangClassement, type Classement } from "./classements.ts";
import type { Genre } from "./club.ts";
import type { Cotes } from "./cote.ts";
import { choisir, entier, gaussienne, type Hasard } from "./hasard.ts";
import { DONNEES_CLUB, type MembreReel } from "./donnees.ts";
import { DISCIPLINES, classementDeCote, type Discipline } from "./niveau.ts";
import { coteDansSerie, nomAleatoire } from "./tournoi.ts";

export interface MembreClub {
  id: string;
  nom: string;
  genre: Genre;
  categorie: string;
  jeune: boolean;
  /** cotes officielles par discipline */
  cotes: Cotes;
  /** niveau réel par discipline (cote de niveau), qui s'écarte un peu de la cote */
  niveau: Cotes;
  /** équipe d'interclubs (1 = la première), null si aucune */
  equipe: number | null;
  /** créneaux du club suivis (voir relations.ts) */
  creneaux?: string[];
  /** capitaine de son équipe d'interclubs */
  capitaine?: boolean;
  /** partenaire habituel de double ou de mixte (identifiant d'un membre) */
  partenaireHabituel?: string;
  /** part des tournois joués hors région (historique, ou estimée) */
  horsRegion?: number;
  /** joueur muté (a changé de club) : au plus deux par rencontre d'interclubs */
  mute?: boolean;
}

/** [sexe, jeune, meilleur classement, nombre de joueurs] : répartition réelle du club, sans les noms */
const REPARTITION: readonly [Genre, boolean, Classement, number][] = [
  ["homme", false, "N1", 4], ["homme", false, "N2", 10], ["homme", false, "N3", 10], ["homme", false, "R4", 6],
  ["homme", false, "R5", 5], ["homme", false, "R6", 6], ["homme", false, "D7", 7], ["homme", false, "D8", 2],
  ["homme", false, "D9", 18], ["homme", false, "P10", 12], ["homme", false, "P11", 25], ["homme", false, "P12", 96],
  ["homme", true, "N2", 1], ["homme", true, "N3", 1], ["homme", true, "R4", 1], ["homme", true, "R5", 1],
  ["homme", true, "R6", 2], ["homme", true, "D7", 3], ["homme", true, "D8", 3], ["homme", true, "D9", 4],
  ["homme", true, "P10", 4], ["homme", true, "P11", 9], ["homme", true, "P12", 49],
  ["femme", false, "N1", 4], ["femme", false, "N2", 4], ["femme", false, "N3", 11], ["femme", false, "R4", 5],
  ["femme", false, "R5", 2], ["femme", false, "R6", 4], ["femme", false, "D7", 2], ["femme", false, "D8", 5],
  ["femme", false, "D9", 7], ["femme", false, "P10", 6], ["femme", false, "P11", 12], ["femme", false, "P12", 39],
  ["femme", true, "N2", 1], ["femme", true, "N3", 1], ["femme", true, "R5", 1], ["femme", true, "R6", 1],
  ["femme", true, "D7", 1], ["femme", true, "D8", 1], ["femme", true, "D9", 2], ["femme", true, "P11", 4], ["femme", true, "P12", 18],
];

const CATEGORIES_JEUNES = ["Benjamin", "Minime", "Cadet", "Junior"];

export function genererEffectif(h: Hasard): MembreClub[] {
  const membres: MembreClub[] = [];
  for (const [genre, jeune, meilleur, nombre] of REPARTITION) {
    for (let i = 0; i < nombre; i++) {
      // la meilleure discipline au meilleur classement, les autres d'une à deux séries en dessous
      const fort = choisir(h, DISCIPLINES);
      const cotes = {} as Cotes, niveau = {} as Cotes;
      for (const d of DISCIPLINES) {
        const rang = d === fort ? rangClassement(meilleur) : Math.max(rangClassement("P12"), rangClassement(meilleur) - entier(h, 0, 2));
        const cote = coteDansSerie(h, CLASSEMENTS[rang], genre, d);
        cotes[d] = cote;
        niveau[d] = Math.max(400, Math.round(cote + gaussienne(h, 0, 100)));
      }
      membres.push({
        id: `m${membres.length + 1}`,
        nom: nomAleatoire(h, genre),
        genre,
        categorie: jeune ? choisir(h, CATEGORIES_JEUNES) : h.suivant() < 0.2 ? "Vétéran" : "Senior",
        jeune,
        cotes, niveau,
        equipe: null,
      });
    }
  }
  return membres;
}

/**
 * l'effectif réel : noms, classements, cotes et équipes d'interclubs ; un
 * membre non classé reçoit une cote tirée dans sa série ; un profil privé
 * garde un nom fictif. Le niveau réel s'écarte un peu de la cote.
 */
export function effectifReel(h: Hasard, membres: readonly MembreReel[] = DONNEES_CLUB.membres): MembreClub[] {
  const ids = new Map(membres.flatMap((m, i) => (m.anonyme ? [] : [[m.nom, `m${i + 1}`] as const])));
  // un profil privé ne reçoit pas d'équipe (ni réelle, ni départementale)
  const publics = new Set(membres.flatMap((m, i) => (m.anonyme ? [] : [`m${i + 1}`])));
  return completerEquipesDepartementales(membres.map((m, i) => {
    const cotes = {} as Cotes, niveau = {} as Cotes;
    DISCIPLINES.forEach((d, j) => {
      const serie = CLASSEMENTS.includes(m.classements[j]) ? m.classements[j] : "P12";
      const connue = m.anonyme ? 0 : m.cotes[j];
      cotes[d] = connue > 0 ? connue : coteDansSerie(h, serie, m.genre, d);
      niveau[d] = Math.max(400, Math.round(cotes[d] + gaussienne(h, 0, 100)));
    });
    return {
      id: `m${i + 1}`,
      nom: m.anonyme ? nomAleatoire(h, m.genre) : m.nom,
      genre: m.genre,
      categorie: m.anonyme ? "Senior" : m.categorie,
      jeune: m.anonyme ? false : m.jeune,
      cotes, niveau,
      equipe: m.anonyme ? null : m.equipe,
      ...(!m.anonyme && m.capitaine ? { capitaine: true } : {}),
      ...(!m.anonyme && m.mute ? { mute: true } : {}),
      ...(!m.anonyme && m.partenaire && ids.has(m.partenaire) ? { partenaireHabituel: ids.get(m.partenaire)! } : {}),
      ...(!m.anonyme && m.habitudes ? { horsRegion: m.habitudes.horsRegion } : {}),
    };
  }), m => publics.has(m.id));
}

export const classementsMembre = (m: { cotes: Cotes; genre: Genre }): Record<Discipline, Classement> =>
  Object.fromEntries(DISCIPLINES.map(d => [d, classementDeCote(m.cotes[d], m.genre, d)])) as Record<Discipline, Classement>;

/** valeur d'un joueur pour les interclubs : moyenne de ses deux meilleures cotes */
export function valeurIC(m: { cotes: Cotes }): number {
  const [a, b] = DISCIPLINES.map(d => m.cotes[d]).sort((x, y) => y - x);
  return (a + b) / 2;
}

/** joueurs par équipe d'interclubs (rencontres de 8 matchs) : 6 hommes et 5 femmes */
export const EFFECTIF_EQUIPE: Record<Genre, number> = { homme: 6, femme: 5 };
/** au départemental (rencontres de 5 matchs) : 4 hommes et 4 femmes */
export const EFFECTIF_EQUIPE_DEPARTEMENTALE: Record<Genre, number> = { homme: 4, femme: 4 };
/** les équipes du club : de la N2 (1) à la D4 (9 et 10) ; à partir de la 7e, le départemental */
export const NOMBRE_EQUIPES = 10;
export const PREMIERE_DEPARTEMENTALE = 7;
export const effectifDeLEquipe = (n: number, genre: Genre) => (n >= PREMIERE_DEPARTEMENTALE ? EFFECTIF_EQUIPE_DEPARTEMENTALE : EFFECTIF_EQUIPE)[genre];

/** le numéro d'équipe du i-ème joueur (par valeur décroissante) d'un genre */
function equipeDuRang(i: number, genre: Genre, premiere = 1): number | null {
  let reste = i;
  for (let n = premiere; n <= NOMBRE_EQUIPES; n++) {
    if (reste < effectifDeLEquipe(n, genre)) return n;
    reste -= effectifDeLEquipe(n, genre);
  }
  return null;
}

/** répartit les meilleurs joueurs du club dans les équipes, par valeur décroissante */
export function composerEquipes(effectif: MembreClub[]): MembreClub[] {
  const equipes = new Map<string, number>();
  for (const genre of ["homme", "femme"] as Genre[]) {
    const tri = effectif.filter(m => m.genre === genre).sort((a, b) => valeurIC(b) - valeurIC(a));
    tri.forEach((m, i) => { const n = equipeDuRang(i, genre); if (n != null) equipes.set(m.id, n); });
  }
  return effectif.map(m => ({ ...m, equipe: equipes.get(m.id) ?? null }));
}

/**
 * les équipes départementales (7 à 10) : parmi les adultes sans équipe, les meilleurs par valeur, 4 hommes
 * et 4 femmes par équipe (les vraies compositions d'ICBaD ne sont pas reprises) ; un membre plus fort que le
 * plus faible de l'équipe 6 ne joue pas les interclubs (il serait dans une équipe du dessus) : la hiérarchie
 * des valeurs d'équipes est respectée
 */
export function completerEquipesDepartementales(effectif: MembreClub[], admis: (m: MembreClub) => boolean = () => true): MembreClub[] {
  const equipes = new Map<string, number>();
  for (const genre of ["homme", "femme"] as Genre[]) {
    const plafond = Math.min(...effectif.filter(m => m.genre === genre && m.equipe != null && m.equipe < PREMIERE_DEPARTEMENTALE).map(valeurIC), Infinity);
    const libres = effectif.filter(m => m.genre === genre && m.equipe == null && !m.jeune && admis(m) && valeurIC(m) <= plafond).sort((a, b) => valeurIC(b) - valeurIC(a));
    // les équipes 7 et 8 : les meilleurs ; la D4 (9 et 10) : des joueurs classés P10 et moins, jusqu'aux non classés
    const pas = effectifDeLEquipe(PREMIERE_DEPARTEMENTALE, genre);
    libres.slice(0, 2 * pas).forEach((m, i) => equipes.set(m.id, PREMIERE_DEPARTEMENTALE + Math.floor(i / pas)));
    const meilleur = (m: MembreClub) => Math.max(...DISCIPLINES.map(d => rangClassement(classementDeCote(m.cotes[d], m.genre, d))));
    libres.slice(2 * pas).filter(m => meilleur(m) <= rangClassement("P10")).slice(0, 2 * pas)
      .forEach((m, i) => equipes.set(m.id, PREMIERE_DEPARTEMENTALE + 2 + Math.floor(i / pas)));
  }
  return equipes.size ? effectif.map(m => (equipes.has(m.id) ? { ...m, equipe: equipes.get(m.id)! } : m)) : effectif;
}

/** les catégories d'âge des jeunes, de la plus jeune à la plus âgée ; après Junior 2, Senior */
const AGES_JEUNES = ["Minibad", "Poussin 1", "Poussin 2", "Benjamin 1", "Benjamin 2", "Minime 1", "Minime 2", "Cadet 1", "Cadet 2", "Junior 1", "Junior 2"];

/** la catégorie de la saison suivante pour un jeune : un an de plus (Junior 2 devient Senior) */
export function categorieSuivante(categorie: string): string {
  const i = AGES_JEUNES.indexOf(categorie);
  return i >= 0 ? AGES_JEUNES[i + 1] ?? "Senior" : categorie;
}

/**
 * ce qu'un adulte gagne en une saison (cote moyenne, écart entre joueurs), d'après les vrais joueurs de la
 * région entre septembre 2025 et septembre 2026. Ceux qui jouent beaucoup (ici : en équipe) progressent, moins
 * quand ils sont déjà forts, et de moins en moins avec l'âge ; les autres s'érodent un peu. Les adversaires
 * des interclubs, eux, gardent leur niveau : la progression est réduite pour que les équipes du club ne
 * montent pas toutes seules (voir PART_PROGRESSION)
 */
export function progressionAdulte(m: Pick<MembreClub, "categorie" | "equipe" | "cotes">): { moyenne: number; ecart: number } {
  const rang = Number(/^V[ée]t[ée]ran (\d+)/.exec(m.categorie ?? "")?.[1] ?? 0);
  if (m.equipe == null) return { moyenne: rang >= 3 ? -13 : -8, ecart: 35 };
  const fort = valeurIC(m) >= 1600;
  if (rang >= 3) return { moyenne: fort ? -20 : 5, ecart: 70 };
  if (rang) return { moyenne: 40 * PART_PROGRESSION, ecart: 75 };
  return { moyenne: (fort ? 65 : 95) * PART_PROGRESSION, ecart: 90 };
}
const PART_PROGRESSION = 0.5;

/**
 * une saison passe : chacun prend un an (un junior 2 devient senior), les jeunes progressent nettement,
 * les adultes selon leur âge et leur activité ; la cote officielle rattrape à moitié le niveau réel
 */
export function evoluerEffectif(h: Hasard, effectif: readonly MembreClub[]): MembreClub[] {
  return effectif.map(m => {
    const niveau = {} as Cotes, cotes = {} as Cotes;
    // une bonne saison l'est dans les trois tableaux, à peu près
    const { moyenne, ecart } = progressionAdulte(m);
    const saison = m.jeune ? 0 : gaussienne(h, moyenne, ecart);
    for (const d of DISCIPLINES) {
      niveau[d] = Math.max(400, Math.round(m.niveau[d] + (m.jeune ? entier(h, 60, 220) : gaussienne(h, saison, 35))));
      cotes[d] = Math.max(400, Math.round(m.cotes[d] + (niveau[d] - m.cotes[d]) / 2));
    }
    // un jeune dont la catégorie est connue vieillit ; passé junior, il devient adulte
    if (!m.jeune || !AGES_JEUNES.includes(m.categorie)) return { ...m, niveau, cotes };
    const categorie = categorieSuivante(m.categorie);
    return { ...m, niveau, cotes, categorie, jeune: AGES_JEUNES.includes(categorie) };
  });
}

/** part des membres qui quittent le club à l'intersaison (ceux des équipes d'interclubs partent moins) */
export const DEPART_INTERSAISON = 0.1;
export const DEPART_EQUIPE = 0.04;

/**
 * l'intersaison : environ un membre sur dix s'en va (déménagement, arrêt, autre club), autant de nouveaux
 * arrivent, surtout des jeunes débutants et des adultes classés P, quelques mutés plus forts ; les membres
 * à garder (proches du joueur) restent. Chaque place libérée en équipe est reprise par le meilleur sans équipe.
 */
export function renouvelerEffectif(h: Hasard, effectif: readonly MembreClub[], saison: number, garder: ReadonlySet<string>): { effectif: MembreClub[]; partis: MembreClub[]; arrives: MembreClub[] } {
  const partis = effectif.filter(m => !garder.has(m.id) && h.suivant() < (m.equipe != null ? DEPART_EQUIPE : DEPART_INTERSAISON));
  const ids = new Set(partis.map(m => m.id));
  const restent = effectif.filter(m => !ids.has(m.id));
  const arrives = partis.map((_, k): MembreClub => {
    const jeune = h.suivant() < 0.55;
    const genre: Genre = h.suivant() < 0.32 ? "femme" : "homme";
    const serie: Classement = jeune ? choisir(h, ["P12", "P12", "P12", "P11"] as Classement[]) : choisir(h, ["P12", "P12", "P11", "P10", "D9", "D8", "D7"] as Classement[]);
    const cotes = {} as Cotes, niveau = {} as Cotes;
    for (const d of DISCIPLINES) {
      cotes[d] = coteDansSerie(h, serie, genre, d);
      niveau[d] = Math.max(400, Math.round(cotes[d] + gaussienne(h, 0, 100)));
    }
    return {
      id: `n${saison}-${k + 1}`, nom: nomAleatoire(h, genre), genre, cotes, niveau, equipe: null,
      categorie: jeune ? choisir(h, ["Minibad", "Poussin 1", "Poussin 2", "Benjamin 1", "Minime 1"]) : "Senior", jeune,
      // un adulte déjà classé D arrive d'un autre club : muté
      ...(!jeune && serie.startsWith("D") ? { mute: true } : {}),
    };
  });
  // les liens vers ceux qui sont partis disparaissent ; les places libérées en équipe sont reprises
  let suite: MembreClub[] = [...restent.map(m => (m.partenaireHabituel && ids.has(m.partenaireHabituel) ? { ...m, partenaireHabituel: undefined } : m)), ...arrives];
  const places = new Map<string, number>();
  for (let n = 1; n <= NOMBRE_EQUIPES; n++) for (const genre of ["homme", "femme"] as Genre[]) {
    const dans = (x: MembreClub) => (places.get(x.id) ?? x.equipe);
    // chaque départ d'une équipe est remplacé (l'équipe garde sa taille)
    const manque = partis.filter(m => m.equipe === n && m.genre === genre).length;
    if (manque <= 0) continue;
    const plafond = Math.min(...suite.filter(m => m.genre === genre && dans(m) != null && dans(m)! < n).map(valeurIC), Infinity);
    suite.filter(m => m.genre === genre && dans(m) == null && (n < PREMIERE_DEPARTEMENTALE || !m.jeune) && valeurIC(m) <= plafond)
      .sort((a, b) => valeurIC(b) - valeurIC(a)).slice(0, manque).forEach(m => places.set(m.id, n));
  }
  suite = suite.map(m => (places.has(m.id) ? { ...m, equipe: places.get(m.id)! } : m));
  return { effectif: suite, partis, arrives };
}

/**
 * à l'intersaison, les équipes restent les mêmes à un échange près : pour
 * chaque genre, le meilleur d'une équipe prend la place du moins bon de
 * l'équipe du dessus s'il le dépasse
 */
export function ajusterEquipes(effectif: readonly MembreClub[]): MembreClub[] {
  const equipes = new Map(effectif.map(m => [m.id, m.equipe]));
  for (let n = 1; n < NOMBRE_EQUIPES; n++) {
    for (const genre of ["homme", "femme"] as Genre[]) {
      const de = (e: number) => effectif.filter(m => m.genre === genre && equipes.get(m.id) === e);
      const moinsBon = de(n).sort((a, b) => valeurIC(a) - valeurIC(b))[0];
      const meilleur = de(n + 1).sort((a, b) => valeurIC(b) - valeurIC(a))[0];
      if (moinsBon && meilleur && valeurIC(meilleur) > valeurIC(moinsBon)) {
        equipes.set(meilleur.id, n);
        equipes.set(moinsBon.id, n + 1);
      }
    }
  }
  return effectif.map(m => ({ ...m, equipe: equipes.get(m.id) ?? null }));
}

/**
 * partenaires habituels : ceux connus par les données du club, et pour la
 * moitié des autres adultes un partenaire de niveau proche croisé aux mêmes
 * créneaux (double ou mixte), réciproque
 */
export function completerPartenairesHabituels(effectif: readonly MembreClub[], alea: (cle: string) => number): MembreClub[] {
  const partenaire = new Map<string, string>();
  for (const m of effectif) if (m.partenaireHabituel) { partenaire.set(m.id, m.partenaireHabituel); partenaire.set(m.partenaireHabituel, m.id); }
  const candidats = effectif.filter(m => !m.jeune && (m.creneaux?.length ?? 0) > 0);
  for (const m of candidats) {
    if (partenaire.has(m.id) || alea(`${m.id}|habituel`) >= 0.5) continue;
    const mixte = alea(`${m.id}|habituel-mixte`) < 0.4;
    const libre = candidats
      .filter(x => x.id !== m.id && !partenaire.has(x.id) && (mixte ? x.genre !== m.genre : x.genre === m.genre) && x.creneaux!.some(c => m.creneaux!.includes(c)))
      .sort((a, b) => Math.abs(valeurIC(a) - valeurIC(m)) - Math.abs(valeurIC(b) - valeurIC(m)))[0];
    if (libre) { partenaire.set(m.id, libre.id); partenaire.set(libre.id, m.id); }
  }
  return effectif.map(m => (partenaire.has(m.id) ? { ...m, partenaireHabituel: partenaire.get(m.id)! } : m));
}
