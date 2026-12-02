/**
 * Modèle physique : condition, fatigue, forme (« fitness – fatigue »).
 *
 * Banister et al. (1975) : chaque jour, la charge d'entraînement et de match
 * nourrit une CONDITION qui se construit et se perd lentement (constante de
 * 42 jours) et une FATIGUE qui monte et se dissipe vite (7 jours). La forme
 * du jour est condition − fatigue.
 *
 * Busso (2003) : la fatigue n'est pas linéaire. Son poids grossit avec la
 * charge des 3 dernières semaines (USURE) : au-delà d'un certain volume,
 * s'entraîner plus fait baisser la forme au lieu de la monter.
 *
 * Charge d'une séance (Foster, 2001, « session RPE ») : durée en minutes ×
 * intensité ressentie de 0 à 10. Une séance de club de 2 h à intensité 5 vaut
 * 600 UA (unités arbitraires).
 *
 * L'état décrit le joueur LE MATIN, avant les séances du jour : c'est cet état
 * qui compte pour un match joué ce jour-là.
 */

export interface Seance {
  type: "entrainement" | "match";
  /** minutes */
  duree: number;
  /** intensité ressentie (RPE), de 0 à 10 */
  intensite: number;
}

export const chargeSeance = (s: Seance): number => s.duree * s.intensite;

export interface ParametresForme {
  /** jours : vitesse à laquelle la condition se construit et se perd */
  tauCondition: number;
  /** jours : vitesse à laquelle la fatigue se dissipe */
  tauFatigue: number;
  /** jours : fenêtre de charge qui alourdit la fatigue (usure) */
  tauUsure: number;
  /** poids de la condition */
  k1: number;
  /** poids de base de la fatigue, avant usure */
  k2: number;
  /** charge accumulée sur la fenêtre d'usure (UA) qui double le poids de la fatigue */
  usureRef: number;
  /**
   * charge hebdomadaire optimale (UA) : tenue dans la durée, elle donne
   * condition = 100 et la meilleure forme possible à rythme régulier
   */
  chargeRefHebdo: number;
}

export const PARAMETRES_FORME: ParametresForme = {
  tauCondition: 42,
  tauFatigue: 7,
  tauUsure: 21,
  k1: 1,
  k2: 2,
  // réglé pour que l'optimum de forme à rythme régulier tombe sur chargeRefHebdo
  usureRef: 8000,
  // ~5 h par semaine à intensité 6 : la charge optimale d'un joueur de club
  // (plus tard : selon le profil et l'attribut Récupération)
  chargeRefHebdo: 3000,
};

/** accumulateurs bruts (UA), le matin */
export interface EtatForme {
  condition: number;
  fatigue: number;
  usure: number;
  /** charges des 28 derniers jours (la plus récente en dernier), pour le ratio aigu / chronique */
  historique: number[];
}

export const ETAT_FORME_REPOS: EtatForme = { condition: 0, fatigue: 0, usure: 0, historique: [] };

const decroissance = (tau: number) => Math.exp(-1 / tau);

/** état du lendemain matin, après la charge (UA) du jour */
export function avancerJour(e: EtatForme, charge: number, p: ParametresForme = PARAMETRES_FORME): EtatForme {
  const e1 = decroissance(p.tauCondition), e2 = decroissance(p.tauFatigue), e3 = decroissance(p.tauUsure);
  return {
    condition: (e.condition + charge) * e1,
    fatigue: (e.fatigue + charge) * e2,
    usure: (e.usure + charge) * e3,
    historique: [...e.historique, charge].slice(-28),
  };
}

/**
 * état juste après une séance dans la journée (sans la nuit de récupération) :
 * sert à lire la forme avant une 2e séance ou un 2e match le même jour
 */
export const ajouterCharge = (e: EtatForme, charge: number): EtatForme =>
  ({ ...e, condition: e.condition + charge, fatigue: e.fatigue + charge, usure: e.usure + charge });

/** condition brute (UA) d'un joueur qui tient la charge de référence depuis longtemps */
function conditionRef(p: ParametresForme): number {
  const e1 = decroissance(p.tauCondition);
  return (p.chargeRefHebdo / 7) * e1 / (1 - e1);
}

export interface LectureForme {
  /** 0-100 : 100 = charge de référence tenue dans la durée */
  condition: number;
  /** même échelle que la condition */
  fatigue: number;
  /** 0-100 : 50 + condition − fatigue ; 50 = frais mais sans entraînement */
  forme: number;
  /**
   * charge des 7 derniers jours / charge hebdomadaire moyenne des 28 derniers
   * (Gabbett, 2016) ; null sans charge de fond. Indicateur de jeu : au-delà de
   * ~1,5, le risque de blessure monte (relation discutée, Impellizzeri 2020).
   */
  ratioCharge: number | null;
}

/** charge de fond hebdomadaire minimale (UA) pour que le ratio aigu / chronique ait un sens */
const CHRONIQUE_MIN = 350;
const somme = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function lireForme(e: EtatForme, p: ParametresForme = PARAMETRES_FORME): LectureForme {
  const ref = conditionRef(p);
  const condition = (100 * p.k1 * e.condition) / ref;
  const poidsFatigue = p.k2 * (1 + e.usure / p.usureRef);
  const fatigue = (100 * poidsFatigue * e.fatigue) / ref;
  const forme = Math.max(0, Math.min(100, 50 + condition - fatigue));
  const chronique = somme(e.historique) / 4, aigu = somme(e.historique.slice(-7));
  const ratioCharge = e.historique.length >= 28 && chronique >= CHRONIQUE_MIN ? aigu / chronique : null;
  return { condition, fatigue, forme, ratioCharge };
}

export interface JourSimule extends LectureForme {
  /** AAAA-MM-JJ */
  date: string;
  /** charge du jour (UA) */
  charge: number;
  seances: Seance[];
}

const plusJours = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Simule jour par jour de `debut` à `fin` inclus. `programme` donne les
 * séances de chaque jour ; chaque jour rapporte l'état du matin.
 */
export function simulerPeriode(
  debut: string,
  fin: string,
  programme: (date: string) => Seance[],
  depart: EtatForme = ETAT_FORME_REPOS,
  p: ParametresForme = PARAMETRES_FORME,
): JourSimule[] {
  const jours: JourSimule[] = [];
  let etat = depart;
  for (let d = debut; d <= fin; d = plusJours(d, 1)) {
    const seances = programme(d);
    const charge = seances.reduce((s, x) => s + chargeSeance(x), 0);
    jours.push({ date: d, charge, seances, ...lireForme(etat, p) });
    etat = avancerJour(etat, charge, p);
  }
  return jours;
}
