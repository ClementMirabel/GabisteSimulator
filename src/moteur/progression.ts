/**
 * Progression des attributs par l'entraînement et les matchs.
 *
 * Gain d'une séance sur un attribut :
 *   taux × effet × durée^0,8 × pratique × qualité × rendement × variété × quota × coach
 *
 * - pratique : efficacité du type de pratique selon le niveau de l'attribut
 *   (BWF L2 : la pratique bloquée sert surtout au début de l'apprentissage,
 *   la pratique aléatoire aux stades avancés) ;
 * - qualité : on travaille mal quand on est fatigué (forme sous 45) ; la
 *   vitesse y est plus sensible (BWF : arrêter dès que la qualité baisse) ;
 * - rendement : plus l'attribut approche du potentiel, plus il progresse
 *   lentement ;
 * - variété : refaire la même séance dans la semaine rapporte de moins en moins ;
 * - quota : au-delà de la fréquence hebdomadaire conseillée par la BWF pour
 *   une filière (lactique 3, vitesse 4, force 3), la séance ne rapporte presque plus ;
 * - coach : séance encadrée par un coach, plus efficace ; et qualité du
 *   créneau (niveau de l'entraîneur, nombre de joueurs), propre à chaque club.
 *
 * Double séance : la 2e séance d'une journée se fait avec la forme entamée
 * par la 1re (fatigue du jour sans la nuit de récupération).
 *
 * Niveaux : la charge de travail, pondérée par la qualité de la séance,
 * donne de l'expérience ; chaque niveau donne un point à placer sur
 * l'attribut de son choix. Les séances et les matchs gardent une part de
 * progression automatique (un tiers), selon leur contenu.
 *
 * Désentraînement : sans entretien pendant 2 semaines, les attributs
 * physiques (explosivité, endurance, récupération) redescendent lentement.
 * Toute séance d'intensité 5 ou plus entretient l'explosivité et l'endurance,
 * toute séance entretient la récupération. La technique se conserve.
 */
import { ATTRIBUTS, ATTRIBUTS_PHYSIQUES, type Attribut, type Attributs } from "./attributs.ts";
import { ETAT_FORME_REPOS, ajouterCharge, avancerJour, chargeSeance, lireForme, type EtatForme, type LectureForme } from "./forme.ts";
import { chargeDe, typeSeance, type Filiere, type Pratique, type SeanceProgrammee } from "./seances.ts";
import { POIDS_DISCIPLINES } from "./niveau.ts";

/** part de la progression qui reste automatique (le contenu des séances et des matchs) ; le reste passe par les points */
export const PART_AUTOMATIQUE = 1 / 3;
/** expérience par unité de charge (UA), avant qualité */
export const XP_PAR_UA = 0.0054;
/** une séance encadrée par un coach, un match de compétition : plus d'expérience */
export const BONUS_XP_COACH = 1.25;
export const BONUS_XP_MATCH = 1.5;
/** points gagnés à chaque niveau (un succès en donne autant, ou le double s'il est difficile) */
export const POINTS_PAR_NIVEAU = 5;
/** coût d'un +1 sur un attribut encore bas et loin du plafond (voir coutPoint) */
export const COUT_POINT = 5;
/** expérience pour passer du niveau n au suivant */
export const xpPourNiveau = (n: number) => 25 + 2 * (n - 1);
/** écart de plafond d'un talent (point fort) ou d'un point faible */
export const ECART_TALENT = 8;

export interface ParametresProgression {
  /** points gagnés par heure, pour un effet 1, à efficacité 1 */
  taux: number;
  exposantDuree: number;
  /** plafond de progression (deviendra un attribut caché du profil) */
  potentiel: number;
  /** niveau sous lequel on ne descend pas, et origine du rendement */
  plancher: number;
  /** multiplicateur par répétition de la même séance dans les 7 jours */
  monotonie: number;
  maxParFiliere: Partial<Record<Filiere, number>>;
  /** multiplicateur d'une séance au-delà du quota de sa filière */
  horsQuota: number;
  bonusCoach: number;
  /** jours sans stimulation avant que le désentraînement commence */
  delaiDesentrainement: number;
  /** part de l'écart au plancher perdue chaque jour de désentraînement */
  tauxDesentrainement: number;
}

export const PARAMETRES_PROGRESSION: ParametresProgression = {
  taux: 0.11,
  exposantDuree: 0.8,
  potentiel: 80,
  plancher: 30,
  monotonie: 0.85,
  maxParFiliere: { lactique: 3, vitesse: 4, force: 3 },
  horsQuota: 0.3,
  bonusCoach: 1.5,
  delaiDesentrainement: 14,
  tauxDesentrainement: 0.001,
};

const borne = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

/** efficacité d'un type de pratique pour un attribut de niveau `x` */
export function efficacitePratique(pratique: Pratique, x: number): number {
  switch (pratique) {
    case "bloquee": return borne(1.3 - (x - 40) / 40, 0.25, 1.4);   // 40 → 1,3 ; 52 → 1,0 ; 70 → 0,55
    case "aleatoire": return borne(0.6 + (x - 40) / 50, 0.5, 1.5);  // 40 → 0,6 ; 60 → 1,0 ; 80 → 1,4
    case "hors-terrain": return 0.5;  // regarder ou analyser apprend moins que faire, mais ne fatigue pas
    default: return 1;
  }
}

/** qualité du travail selon la forme du matin (0-100) */
export function qualiteDuJour(forme: number, filiere?: Filiere): number {
  const q = borne(0.3 + (0.7 * (forme - 25)) / 25, 0.3, 1);  // 1 dès 50, 0,3 à 25
  return filiere === "vitesse" ? q * q : q;
}

export function rendement(x: number, p: ParametresProgression = PARAMETRES_PROGRESSION, ecartPlafond = 0): number {
  const plafond = p.potentiel + ecartPlafond;
  return borne((plafond - x) / (plafond - p.plancher), 0, 1);
}

export interface EtatJoueur {
  attributs: Attributs;
  forme: EtatForme;
  /** séances des 7 derniers jours (pour la variété et les quotas) */
  semaine: { jour: number; id: string; filiere?: Filiere }[];
  /** dernier jour où chaque attribut physique a été entretenu */
  dernierStimulus: Partial<Record<Attribut, number>>;
  /** numéro du jour courant depuis le début de la simulation */
  jour: number;
  /** talents : plafond plus haut (points forts) ou plus bas (point faible) selon l'attribut */
  talents?: Partial<Record<Attribut, number>>;
  /** niveau, expérience vers le niveau suivant, et points à placer */
  niveau?: number;
  xp?: number;
  points?: number;
  /** unité des points (5 par niveau) : absente dans les parties d'avant les succès qui rapportent */
  unitePoints?: number;
}

export const nouveauJoueur = (attributs: Attributs, forme: EtatForme = ETAT_FORME_REPOS): EtatJoueur =>
  ({ attributs: { ...attributs }, forme, semaine: [], dernierStimulus: {}, jour: 0 });

/**
 * effets d'une séance programmée : ceux du catalogue, avec l'attribut choisi
 * pour une séance à cible libre, ou le thème du jour d'une séance de club
 * (le reste du jeu est moins travaillé, le thème beaucoup plus)
 */
export function effetsDe(sp: SeanceProgrammee): Partial<Record<Attribut, number>> {
  const t = typeSeance(sp.id);
  // un match fait progresser dans la discipline jouée : ses attributs, selon leur poids
  if (sp.discipline) {
    const effets: Partial<Record<Attribut, number>> = { lectureJeu: 0.5, sangFroid: 0.6 };
    for (const [a, w] of Object.entries(POIDS_DISCIPLINES[sp.discipline]) as [Attribut, number][]) effets[a] = (effets[a] ?? 0) + w * 3;
    return effets;
  }
  if (t.cibleLibre && sp.cible) return { ...t.effets, [sp.cible]: 2 };
  if (!sp.theme) return t.effets;
  const effets: Partial<Record<Attribut, number>> = Object.fromEntries(
    Object.entries(t.effets).map(([a, v]) => [a, v! * 0.6]));
  sp.theme.accent.forEach((a, i) => { effets[a] = (effets[a] ?? 0) + (i === 0 ? 1.5 : 1); });
  return effets;
}

/** gains (par attribut) d'une séance, selon la forme au moment de la séance */
export function gainsSeance(
  e: EtatJoueur, sp: SeanceProgrammee, lecture: LectureForme, p: ParametresProgression = PARAMETRES_PROGRESSION,
): Partial<Attributs> {
  const t = typeSeance(sp.id);
  const effets = effetsDe(sp);
  const heures = (sp.duree ?? t.duree) / 60;
  // contenu varié (matchs, jeu libre…) : seule la répétition dans la même journée use
  const repetitions = e.semaine.filter(s => s.id === t.id && (!t.contenuVarie || s.jour === e.jour)).length;
  const max = t.filiere ? p.maxParFiliere[t.filiere] : undefined;
  const auQuota = max != null && e.semaine.filter(s => s.filiere === t.filiere).length >= max;
  const commun = PART_AUTOMATIQUE * p.taux * Math.pow(heures, p.exposantDuree) * qualiteDuJour(lecture.forme, t.filiere)
    * Math.pow(p.monotonie, repetitions) * (auQuota ? p.horsQuota : 1) * (t.encadrement === "coach" ? p.bonusCoach : 1) * (sp.qualiteEncadrement ?? 1) * (sp.variation ?? 1);
  const gains: Partial<Attributs> = {};
  for (const [a, effet] of Object.entries(effets) as [Attribut, number][]) {
    const x = e.attributs[a];
    gains[a] = commun * effet * efficacitePratique(t.pratique, x) * rendement(x, p, e.talents?.[a] ?? 0);
  }
  return gains;
}

/**
 * expérience d'une séance : sa charge, pondérée par sa qualité (forme du
 * moment, variété, quota de la filière, coach, encadrement du créneau) ; un
 * match de compétition en rapporte plus. Un jeune en gagne plus vite (vitesse
 * et potentiel du profil).
 */
export function xpSeance(e: EtatJoueur, sp: SeanceProgrammee, lecture: LectureForme, p: ParametresProgression = PARAMETRES_PROGRESSION): number {
  const t = typeSeance(sp.id);
  const repetitions = e.semaine.filter(s => s.id === t.id && (!t.contenuVarie || s.jour === e.jour)).length;
  const max = t.filiere ? p.maxParFiliere[t.filiere] : undefined;
  const auQuota = max != null && e.semaine.filter(s => s.filiere === t.filiere).length >= max;
  // un profil à fort potentiel (un jeune) apprend plus de chaque séance
  const potentiel = Math.pow(p.potentiel / PARAMETRES_PROGRESSION.potentiel, 5);
  return XP_PAR_UA * chargeSeance(chargeDe(sp)) * (p.taux / PARAMETRES_PROGRESSION.taux) * potentiel * qualiteDuJour(lecture.forme, t.filiere)
    * Math.pow(p.monotonie, repetitions) * (auQuota ? p.horsQuota : 1)
    * (t.encadrement === "coach" ? BONUS_XP_COACH : 1) * (sp.qualiteEncadrement ?? 1) * (t.famille === "competition" ? BONUS_XP_MATCH : 1);
}

/** plafond d'un attribut : le potentiel du joueur, déplacé par ses talents */
export const plafondDe = (e: EtatJoueur, a: Attribut, p: ParametresProgression = PARAMETRES_PROGRESSION) => p.potentiel + (e.talents?.[a] ?? 0);

/**
 * à partir de ces valeurs, un +1 coûte une, deux, trois fois COUT_POINT de plus : plus un attribut est haut,
 * plus il est dur à améliorer. Réglé sur les vrais joueurs (saison 2025-2026, hommes seniors à 40 matchs et
 * plus) : la moitié gagne plus de 85 points de cote vers D7, plus de 45 seulement vers N3.
 */
export const SEUILS_COUT = [60, 67, 73] as const;

/** coût en points d'un +1 sur un attribut : 5, puis davantage quand il est déjà haut ou proche du plafond ; null au plafond */
export function coutPoint(e: EtatJoueur, a: Attribut, p: ParametresProgression = PARAMETRES_PROGRESSION): number | null {
  const reste = plafondDe(e, a, p) - e.attributs[a];
  if (reste < 1) return null;
  // un joueur déjà fort ne rattrape pas ses points faibles au rabais : son niveau moyen compte aussi
  const moyenne = ATTRIBUTS.reduce((t, x) => t + e.attributs[x], 0) / ATTRIBUTS.length;
  const palier = 1 + SEUILS_COUT.filter(s => Math.max(e.attributs[a], moyenne) >= s).length;
  return COUT_POINT * Math.max(palier, reste <= 4 ? 3 : reste <= 12 ? 2 : 1);
}

/** place des points sur un attribut (+1 par achat) */
export function placerPoint(e: EtatJoueur, a: Attribut, p: ParametresProgression = PARAMETRES_PROGRESSION): EtatJoueur {
  const cout = coutPoint(e, a, p);
  if (cout == null) throw new Error("Cet attribut est à son plafond.");
  if ((e.points ?? 0) < cout) throw new Error(`Il faut ${cout} points pour progresser sur cet attribut.`);
  return { ...e, points: (e.points ?? 0) - cout, attributs: { ...e.attributs, [a]: Math.min(plafondDe(e, a, p), e.attributs[a] + 1) } };
}

/** ajoute de l'expérience ; chaque niveau franchi donne des points */
export function gagnerXp(e: EtatJoueur, xp: number): EtatJoueur {
  let niveau = e.niveau ?? 1, reste = (e.xp ?? 0) + xp, points = e.points ?? 0;
  while (reste >= xpPourNiveau(niveau)) { reste -= xpPourNiveau(niveau); niveau++; points += POINTS_PAR_NIVEAU; }
  return { ...e, niveau, xp: reste, points };
}

/** applique une journée : séances dans l'ordre, puis désentraînement et forme du lendemain */
export function avancerJourJoueur(
  e: EtatJoueur, seances: SeanceProgrammee[], p: ParametresProgression = PARAMETRES_PROGRESSION, multiplicateurXp = 1,
): EtatJoueur {
  const attributs = { ...e.attributs };
  const dernierStimulus = { ...e.dernierStimulus };
  let semaine = e.semaine.filter(s => s.jour > e.jour - 7);
  let charge = 0, xp = 0;
  for (const sp of seances) {
    const lecture = lireForme(ajouterCharge(e.forme, charge));
    const gains = gainsSeance({ ...e, attributs, semaine }, sp, lecture, p);
    xp += xpSeance({ ...e, attributs, semaine }, sp, lecture, p);
    for (const [a, g] of Object.entries(gains) as [Attribut, number][]) {
      attributs[a] = Math.min(100, attributs[a] + g);
      if (g > 0) dernierStimulus[a] = e.jour;
    }
    const t = typeSeance(sp.id);
    dernierStimulus.recuperation = e.jour;
    if (t.intensite >= 5) dernierStimulus.explosivite = dernierStimulus.endurance = e.jour;
    semaine = [...semaine, { jour: e.jour, id: t.id, filiere: t.filiere }];
    charge += chargeSeance(chargeDe(sp));
  }
  for (const a of ATTRIBUTS_PHYSIQUES) {
    const depuis = e.jour - (dernierStimulus[a] ?? -Infinity);
    if (depuis > p.delaiDesentrainement && attributs[a] > p.plancher)
      attributs[a] -= p.tauxDesentrainement * (attributs[a] - p.plancher);
  }
  return { ...gagnerXp(e, xp * multiplicateurXp), attributs, forme: avancerJour(e.forme, charge), semaine, dernierStimulus, jour: e.jour + 1 };
}

export interface JourProgression extends LectureForme {
  date: string;
  seances: SeanceProgrammee[];
  /** attributs le matin */
  attributs: Attributs;
}

const plusJours = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * un joueur qui place ses points là où il travaille : sur l'attribut que ses
 * séances ont le plus fait progresser jusque-là (s'il peut se le payer)
 */
export function placerSelonTravail(e: EtatJoueur, travail: Partial<Record<Attribut, number>>, p: ParametresProgression = PARAMETRES_PROGRESSION): EtatJoueur {
  const ordre = (Object.entries(travail) as [Attribut, number][]).filter(([, g]) => g > 0).sort((a, b) => b[1] - a[1]).map(([a]) => a);
  for (;;) {
    const a = ordre.find(x => { const c = coutPoint(e, x, p); return c != null && c <= (e.points ?? 0); });
    if (!a) return e;
    e = placerPoint(e, a, p);
  }
}

export function simulerProgression(
  debut: string, fin: string, programme: (date: string) => SeanceProgrammee[], depart: EtatJoueur,
  p: ParametresProgression = PARAMETRES_PROGRESSION, placerAuto = false,
): { jours: JourProgression[]; fin: EtatJoueur } {
  const jours: JourProgression[] = [];
  const travail: Partial<Record<Attribut, number>> = {};
  let e = depart;
  for (let d = debut; d <= fin; d = plusJours(d, 1)) {
    const seances = programme(d);
    jours.push({ date: d, seances, attributs: e.attributs, ...lireForme(e.forme) });
    const avant = e.attributs;
    e = avancerJourJoueur(e, seances, p);
    if (placerAuto) {
      for (const a of ATTRIBUTS) if (e.attributs[a] > avant[a]) travail[a] = (travail[a] ?? 0) + e.attributs[a] - avant[a];
      e = placerSelonTravail(e, travail, p);
    }
  }
  return { jours, fin: e };
}

/** écart d'attributs entre deux états */
export const ecarts = (avant: Attributs, apres: Attributs): Attributs =>
  Object.fromEntries(ATTRIBUTS.map(a => [a, apres[a] - avant[a]])) as Attributs;
