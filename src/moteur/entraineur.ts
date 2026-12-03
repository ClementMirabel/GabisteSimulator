/**
 * La relation avec l'entraîneur. La confiance (0 à 100) monte avec la
 * présence aux séances encadrées et les retours du joueur, baisse quand il
 * manque une séance de sa semaine type. Elle module ce que le joueur tire
 * des séances encadrées (l'entraîneur conseille davantage ceux qu'il suit)
 * et, à partir d'un seuil, l'entraîneur accepte de lui préparer un plan
 * d'entraînement autour de ses tournois.
 */
import { ATTRIBUTS, type Attribut, type Attributs } from "./attributs.ts";
import { plusJours, jourSemaine } from "./calendrier.ts";
import { THEMES_SEANCE } from "./club.ts";
import { CATALOGUE, EXERCICES_PERSO, type SeanceProgrammee } from "./seances.ts";

export interface SuiviEntraineur {
  /** 0 à 100 */
  confiance: number;
  /** séances encadrées suivies, et manquées alors qu'elles étaient dans la semaine type */
  presences: number;
  absences: number;
  /** absences d'affilée (l'entraîneur s'en inquiète à partir de deux) */
  absencesDeSuite?: number;
  /** retours donnés après une séance */
  retours: number;
  /** thème demandé par le joueur, travaillé plus souvent jusqu'à la date indiquée */
  souhait?: { theme: string; jusquau: string };
  /** date du dernier plan demandé */
  dernierPlan?: string;
}

export const SUIVI_INITIAL: SuiviEntraineur = { confiance: 30, presences: 0, absences: 0, retours: 0 };
export const GAIN_PRESENCE = 5;
/** la confiance s'érode chaque semaine : il faut l'entretenir */
export const EROSION_HEBDO = 2;
/** chaque gain rapporte moins quand la confiance est déjà haute (plus rien à 100) */
const rendement = (confiance: number) => Math.max(0, 1 - confiance / 100);
export const PERTE_ABSENCE = 4;
export const GAIN_RETOUR = 5;
/** confiance à partir de laquelle l'entraîneur prépare un plan d'entraînement */
export const SEUIL_PLAN = 50;
/** délai entre deux plans */
export const DELAI_PLAN = 28;
/** durée pendant laquelle un thème demandé revient plus souvent, et sa probabilité */
export const DUREE_SOUHAIT = 28;
export const CHANCE_THEME_SOUHAITE = 0.5;

const borner = (x: number) => Math.max(0, Math.min(100, x));

/** effet de la confiance sur la qualité d'encadrement : ×0,9 à ×1,1 */
export const effetConfiance = (confiance: number) => 0.9 + borner(confiance) / 500;

export const tauxPresence = (s: SuiviEntraineur): number | null =>
  s.presences + s.absences ? s.presences / (s.presences + s.absences) : null;

export function noterSeance(s: SuiviEntraineur, presente: boolean): SuiviEntraineur {
  return presente
    ? { ...s, presences: s.presences + 1, absencesDeSuite: 0, confiance: borner(s.confiance + GAIN_PRESENCE * rendement(s.confiance)) }
    : { ...s, absences: s.absences + 1, absencesDeSuite: (s.absencesDeSuite ?? 0) + 1, confiance: borner(s.confiance - PERTE_ABSENCE) };
}

/**
 * gain de confiance d'un retour : sincère après une bonne séance (« top »),
 * constructif après une séance ratée (« trop facile », « trop dur ») ; la
 * flatterie après une séance ratée rapporte peu, une demande de thème
 * toujours un peu
 */
export function gainRetour(choix: string, qualite: number): number {
  if (choix === "theme") return GAIN_RETOUR;
  const bonne = qualite >= 1.1, ratee = qualite <= 0.9;
  if (choix === "top") return bonne ? 9 : ratee ? 1.5 : 5;
  return ratee ? 9 : bonne ? 2 : 5;
}

/** l'entraîneur laisse deviner comment s'est passée la séance */
export const ressentiSeance = (qualite: number): "bonne" | "moyenne" | "ratee" => (qualite >= 1.1 ? "bonne" : qualite <= 0.9 ? "ratee" : "moyenne");

/** la confiance s'érode un peu chaque semaine */
export const eroder = (s: SuiviEntraineur): SuiviEntraineur => ({ ...s, confiance: borner(s.confiance - EROSION_HEBDO) });

export function donnerRetour(s: SuiviEntraineur, date: string, themeSouhaite?: string, gain = GAIN_RETOUR): SuiviEntraineur {
  return {
    ...s, retours: s.retours + 1, confiance: borner(s.confiance + gain * rendement(s.confiance)),
    ...(themeSouhaite ? { souhait: { theme: themeSouhaite, jusquau: plusJours(date, DUREE_SOUHAIT) } } : {}),
  };
}

/**
 * chances que le directeur sportif accepte une demande de changement de
 * créneaux : la confiance et l'assiduité aident, les demandes à répétition
 * agacent (chacune des deux derniers mois retire un quart des chances)
 */
export function chancesChangement(confiance: number, presence: number | null, demandesRecentes: number): number {
  const x = 0.25 + (borner(confiance) / 100) * 0.6 + ((presence ?? 0.8) - 0.8) * 1.2 - 0.25 * demandesRecentes;
  return Math.max(0.05, Math.min(0.95, x));
}

/** ce qui pèse le plus dans un refus */
export function raisonRefus(_confiance: number, presence: number | null, demandesRecentes: number): "frequence" | "assiduite" | "confiance" {
  if (demandesRecentes > 0) return "frequence";
  if (presence != null && presence < 0.75) return "assiduite";
  return "confiance";
}

/** fenêtre (jours) sur laquelle on compte les demandes de changement récentes */
export const FENETRE_DEMANDES = 60;

export const peutDemanderPlan = (s: SuiviEntraineur, date: string) =>
  s.confiance >= SEUIL_PLAN && (!s.dernierPlan || plusJours(s.dernierPlan, DELAI_PLAN) <= date);

/** le thème qui travaille le plus l'attribut le plus faible du joueur (hors attributs mentaux et physiques purs) */
export function themePourProgresser(attributs: Attributs): string {
  const faibles = [...ATTRIBUTS].sort((a, b) => attributs[a] - attributs[b]);
  for (const a of faibles) {
    const theme = THEMES_SEANCE.find(t => t.accent[0] === a) ?? THEMES_SEANCE.find(t => t.accent.includes(a));
    if (theme) return theme.nom;
  }
  return THEMES_SEANCE[0].nom;
}

export interface PlanEntrainement {
  /** semaine type proposée */
  creneaux: string[];
  perso: Partial<Record<number, SeanceProgrammee[]>>;
  /** jours aménagés autour des tournois */
  exceptions: Record<string, { creneaux: string[]; perso: SeanceProgrammee[] }>;
  /** explication lisible, une ligne par point */
  lignes: string[];
}

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourEnClair = (iso: string) => `${JOURS[jourSemaine(iso)]} ${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

/** la séance perso du catalogue qui travaille le mieux un attribut, sans être trop lourde */
function seancePour(a: Attribut): SeanceProgrammee | null {
  // parmi les exercices courts qu'on peut faire seul
  const s = EXERCICES_PERSO.map(e => ({ e, s: CATALOGUE.find(x => x.id === e.id)! })).filter(({ s }) => (s.effets[a] ?? 0) > 0)
    .sort((x, y) => (y.s.effets[a] ?? 0) - (x.s.effets[a] ?? 0))[0];
  return s ? { id: s.e.id, duree: s.e.duree } : null;
}

/**
 * plan sur quatre semaines : les séances encadrées accessibles, deux midis,
 * une séance perso sur le point faible, et un affûtage avant chaque
 * week-end de compétition, tournoi ou interclubs (veille au repos,
 * avant-veille sans séance perso, récupération le lundi). Quand les
 * week-ends de compétition s'enchaînent, on allège : un seul midi, pas de
 * séance perso en plus.
 */
export function proposerPlan(args: {
  date: string;
  attributs: Attributs;
  creneauxEncadres: string[];
  creneauxActuels: string[];
  /** jours de compétition à venir (tableaux de tournoi, rencontres d'interclubs), avec leur nom */
  tournois: { date: string; nom: string }[];
  nomsAttributs: Record<Attribut, string>;
}): PlanEntrainement {
  const { date, attributs, creneauxEncadres, creneauxActuels, tournois, nomsAttributs } = args;
  const fin = plusJours(date, 28);
  const aVenir = tournois.filter(t => t.date > date && t.date <= fin);
  // les compétitions par week-end (un samedi et son dimanche ; un jour de semaine compte seul)
  const cleWeekEnd = (d: string) => (jourSemaine(d) === 0 ? plusJours(d, -1) : d);
  const weekEnds = new Map<string, { date: string; nom: string }[]>();
  for (const t of [...aVenir].sort((a, b) => a.date.localeCompare(b.date))) weekEnds.set(cleWeekEnd(t.date), [...(weekEnds.get(cleWeekEnd(t.date)) ?? []), t]);
  const cles = [...weekEnds.keys()].sort();
  // des week-ends de compétition qui s'enchaînent : on allège la semaine
  const enchaines = cles.some((k, i) => i >= 2 && plusJours(cles[i - 2], 14) === k) || cles.length >= 4;
  const midis = creneauxActuels.filter(c => c.startsWith("midi-"));
  const midisPlan = enchaines ? (midis.length ? midis.slice(0, 1) : ["midi-1"])
    : midis.length >= 2 ? midis : [...new Set([...midis, "midi-1", "midi-4"])].slice(0, Math.max(2, midis.length));
  const creneaux = [...new Set([...creneauxEncadres, ...midisPlan])];
  const faible = [...ATTRIBUTS].filter(a => seancePour(a)).sort((a, b) => attributs[a] - attributs[b])[0];
  const seance = seancePour(faible)!;
  const nomSeance = CATALOGUE.find(x => x.id === seance.id)!.nom;
  const lignes = [
    `Séances encadrées : ${creneauxEncadres.length ? "toutes celles auxquelles tu as accès, on ne les rate pas" : "aucune pour l'instant"}.`,
    `Jeu libre le midi : ${midisPlan.length} fois par semaine, ${enchaines ? "pas plus : il faut garder du jus pour les week-ends" : "pour le volume de jeu"}.`,
    enchaines
      ? "Pas de séance perso en plus : avec ces week-ends de compétition à la suite, la priorité c'est la récupération."
      : `Le jeudi, en plus : ${nomSeance.toLowerCase()} (${seance.duree} min), pour travailler ${nomsAttributs[faible].toLowerCase()}.`,
  ];
  if (enchaines) lignes.push(`${cles.length} week-ends de compétition sur quatre semaines, dont plusieurs d'affilée : c'est beaucoup, écoute ton corps et n'hésite pas à lever le pied.`);
  const exceptions: PlanEntrainement["exceptions"] = {};
  for (const k of cles) {
    const compets = weekEnds.get(k)!;
    const premier = compets[0].date;
    const veille = plusJours(premier, -1), avantVeille = plusJours(premier, -2);
    if (veille > date) exceptions[veille] = { creneaux: [], perso: [] };
    if (avantVeille > date) exceptions[avantVeille] = { creneaux: creneaux.filter(c => !c.startsWith("midi-")), perso: [] };
    const dernier = compets.at(-1)!.date;
    const lundi = plusJours(dernier, jourSemaine(dernier) === 6 ? 2 : 1);
    exceptions[lundi] = { creneaux, perso: [{ id: "recup-active", duree: 30 }] };
    const noms = [...new Set(compets.map(c => c.nom))];
    const deuxJours = new Set(compets.map(c => c.date)).size > 1;
    lignes.push(`${noms.join(" puis ")}${deuxJours ? " (deux jours de compétition)" : ""} : pas de midi ni de séance perso le ${jourEnClair(avantVeille)}, repos complet le ${jourEnClair(veille)}, récupération active le ${jourEnClair(lundi)}.`);
  }
  if (!cles.length) lignes.push("Pas de compétition dans les quatre semaines : on charge un peu plus, c'est le moment de progresser.");
  return { creneaux, perso: enchaines ? {} : { 4: [seance] }, exceptions, lignes };
}
