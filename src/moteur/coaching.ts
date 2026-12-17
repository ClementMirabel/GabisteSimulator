/**
 * Plan de jeu, repérage des adversaires et coaching entre les sets.
 *
 * Plan de jeu : trois curseurs (rythme, zone, prise de risque), de -2 à +2.
 * Pousser un curseur vers un pôle, c'est s'appuyer sur certains de ses
 * attributs et viser certains attributs de l'adversaire : jouer au filet
 * rapporte si l'on est bon au filet et si lui ne l'est pas. Au neutre, rien
 * ne change ; à fond dans la mauvaise direction, on se met en difficulté.
 *
 * Repérage : chaque adversaire a sa fiche (un style et des attributs, tirés
 * de son nom et de sa cote). Elle se dévoile au fil des matchs joués contre
 * lui et de ce que les coéquipiers en savent : son style d'abord, puis ses
 * points forts et faibles, puis toute sa fiche.
 *
 * Coaching : à la fin d'un set, un coéquipier, le partenaire ou l'entraîneur
 * dit ce qu'il a vu (un attribut de l'adversaire, juste ou non selon sa
 * vision du jeu) et suggère d'ajuster un curseur ; seul, le joueur se fie à
 * sa propre lecture du jeu. À la pause, il sent si son plan fonctionne.
 */
import { profilRegional } from "./regional.ts";
import { ATTRIBUTS, INFOS_ATTRIBUTS, attributsUniformes, type Attribut, type Attributs } from "./attributs.ts";
import { aleaDeCle, type Genre } from "./club.ts";
import { coteDeNote, type Discipline } from "./niveau.ts";
import { STYLES, styleDeNom, type StyleJeu } from "./styles.ts";

// ---------------------------------------------------------------- plan de jeu

export type Curseur = "rythme" | "zone" | "risque";
/** les trois curseurs ; en double, `cible` : -1 insister sur le premier adversaire, 1 sur le second, 0 neutre */
export type PlanDeJeu = Record<Curseur, number> & { cible?: number; /** énergie mise dans le match : -1 gérer, 0 normal, 1 à fond */ effort?: number };
export const PLAN_NEUTRE: PlanDeJeu = { rythme: 0, zone: 0, risque: 0, cible: 0 };
export const CURSEURS_PLAN: Curseur[] = ["rythme", "zone", "risque"];

/**
 * l'énergie que le joueur met dans un match : gérer fait jouer un peu moins
 * bien et fatigue bien moins (pour les matchs suivants et les jours d'après),
 * jouer à fond fait l'inverse
 */
export const EFFORTS = [
  { valeur: -1, nom: "Gérer", points: -50, fatigue: 0.5 },
  { valeur: 0, nom: "Normal", points: 0, fatigue: 1 },
  { valeur: 1, nom: "À fond", points: 25, fatigue: 1.8 },
] as const;
export const effortDuPlan = (plan: Pick<PlanDeJeu, "effort">) => EFFORTS.find(e => e.valeur === plan.effort) ?? EFFORTS[1];

interface Pole { nom: string; moi: Attribut[]; lui: Attribut[] }
/** chaque curseur : le pôle négatif, puis le pôle positif */
export const CURSEURS: Record<Curseur, { libelle: string; poles: [Pole, Pole] }> = {
  rythme: { libelle: "Rythme", poles: [
    { nom: "patient", moi: ["endurance", "defense"], lui: ["endurance", "defense"] },
    { nom: "rapide", moi: ["explosivite", "reflexes"], lui: ["reflexes", "explosivite"] },
  ] },
  zone: { libelle: "Zone", poles: [
    { nom: "fond de court", moi: ["coupDroit", "revers", "deplacement"], lui: ["revers", "deplacement"] },
    { nom: "filet", moi: ["filet", "finesse"], lui: ["filet", "deplacement"] },
  ] },
  risque: { libelle: "Prise de risque", poles: [
    { nom: "prudent", moi: ["defense", "sangFroid"], lui: ["sangFroid", "finesse"] },
    { nom: "agressif", moi: ["attaque", "finesse"], lui: ["defense", "reflexes"] },
  ] },
};

/** points de cote d'un curseur poussé à fond, pour un avantage maximal (ou un désavantage) */
export const POINTS_CURSEUR = 80;

const moyenne = (a: Attributs, xs: readonly Attribut[]) => xs.reduce((s, x) => s + a[x], 0) / xs.length;
const borne = (x: number) => Math.max(-1, Math.min(1, x));

/**
 * avantage d'un pôle, de -1 à 1 : mes points forts dans ce qu'il demande, et les
 * points faibles de l'adversaire dans ce qu'il vise. Chacun est comparé à son
 * propre niveau moyen : l'écart de niveau entre les deux compte déjà dans les
 * chances du match, un joueur plus faible a donc aussi un plan qui lui va.
 */
export function avantagePole(pole: Pole, moi: Attributs, lui: Attributs): number {
  return borne(((moyenne(moi, pole.moi) - moyenne(moi, ATTRIBUTS)) + (moyenne(lui, ATTRIBUTS) - moyenne(lui, pole.lui))) / 12);
}

// ---------------------------------------------------------------- l'adversaire s'adapte

/** à quel point l'adversaire s'est habitué à chaque jeu (« zone+ » : au filet), de 0 à 1 (il l'a compris, ce jeu ne rapporte plus) */
export type Habitudes = Partial<Record<string, number>>;
const cleDuJeu = (c: Curseur | "cible", v: number) => `${c}${v > 0 ? "+" : "-"}`;
/** ce qui reste d'une habitude après une étape jouée autrement */
const OUBLI = 0.3;
/** en une étape d'un jeu poussé à fond, l'habitude que prend l'adversaire : il apprend plus vite s'il lit bien le jeu */
export const vitesseAdaptation = (lectureJeu: number) => Math.max(0.12, Math.min(0.4, 0.05 + lectureJeu / 250));

/** les habitudes prises par l'adversaire, d'après les plans des étapes déjà jouées (une étape : environ un demi-set) */
export function habitudesPrises(plans: readonly PlanDeJeu[], lectureJeu: number): Habitudes {
  const h: Record<string, number> = {};
  for (const plan of plans) {
    for (const cle of Object.keys(h)) h[cle] *= OUBLI;
    for (const c of [...CURSEURS_PLAN, "cible"] as const) {
      const v = plan[c] ?? 0;
      if (!v) continue;
      const cle = cleDuJeu(c, v);
      // ce jeu-là continue : pas d'oubli, l'habitude se renforce
      h[cle] = Math.min(1.5, (h[cle] ?? 0) / OUBLI + vitesseAdaptation(lectureJeu) * (c === "cible" ? 1 : Math.abs(v) / 2));
    }
  }
  return h;
}
/** l'habitude prise par l'adversaire face à ce réglage d'un curseur */
export const habitudeDe = (h: Habitudes, c: Curseur | "cible", v: number) => (v ? h[cleDuJeu(c, v)] ?? 0 : 0);
/** à partir de là, on voit que l'adversaire s'habitue, puis qu'il a compris */
export const SEUILS_HABITUDE = { remarque: 0.45, compris: 0.8 } as const;

const jeuDuPole = (pole: string) => (pole === "fond de court" ? "en fond de court" : pole === "filet" ? "au filet" : pole);

/** ce que le joueur remarque : l'adversaire s'est habitué au jeu qui lui rapportait */
export function reactionAdverse(plan: PlanDeJeu, h: Habitudes, moi: Attributs, lui: Attributs, plusieurs: boolean): string | undefined {
  const lu = CURSEURS_PLAN.map(c => ({ c, v: plan[c], h: habitudeDe(h, c, plan[c]) }))
    .filter(x => x.h >= SEUILS_HABITUDE.remarque && bonusPlan({ ...PLAN_NEUTRE, [x.c]: x.v }, moi, lui) > 0).sort((a, b) => b.h - a.h)[0];
  if (!lu) return undefined;
  const jeu = jeuDuPole(CURSEURS[lu.c].poles[lu.v > 0 ? 1 : 0].nom);
  return lu.h >= SEUILS_HABITUDE.compris
    ? `${plusieurs ? "Tes adversaires ont" : "Ton adversaire a"} compris ton jeu ${jeu} : il ne rapporte presque plus rien, change quelque chose.`
    : `${plusieurs ? "Tes adversaires s'habituent" : "Ton adversaire s'habitue"} à ton jeu ${jeu}.`;
}

/** effet du plan sur le niveau du joueur, en points de cote ; ce qui rapporte rapporte moins si l'adversaire s'y est habitué */
export function bonusPlan(plan: PlanDeJeu, moi: Attributs, lui: Attributs, habitudes: Habitudes = {}): number {
  let total = 0;
  for (const c of CURSEURS_PLAN) {
    const v = Math.max(-2, Math.min(2, Math.round(plan[c] ?? 0)));
    if (!v) continue;
    const avantage = avantagePole(CURSEURS[c].poles[v > 0 ? 1 : 0], moi, lui);
    total += (Math.abs(v) / 2) * POINTS_CURSEUR * avantage * (avantage > 0 ? 1 - habitudeDe(habitudes, c, v) : 1);
  }
  return Math.round(total);
}

/** en double, part du joueur visé dans ce que vise le plan (le reste : son partenaire) */
export const PART_CIBLE = 0.7;
/** points de cote à viser le plus faible des deux (ou à perdre en visant le plus fort), pour 300 points d'écart et plus */
export const POINTS_CIBLE = 30;

/** en double : les attributs que vise le plan (ceux du joueur ciblé surtout, ou la moyenne de la paire) et l'effet du ciblage lui-même */
export function cibleDuPlan(plan: PlanDeJeu, fiches: FicheAdversaire[], cotes: number[]): { lui: Attributs; bonus: number } {
  const c = Math.max(-1, Math.min(1, Math.round(plan.cible ?? 0)));
  if (fiches.length < 2 || !c) {
    const lui = Object.fromEntries(ATTRIBUTS.map(x => [x, fiches.reduce((s, f) => s + f.attributs[x], 0) / fiches.length])) as Attributs;
    return { lui, bonus: 0 };
  }
  const vise = c < 0 ? 0 : 1, autre = 1 - vise;
  const lui = Object.fromEntries(ATTRIBUTS.map(x => [x, PART_CIBLE * fiches[vise].attributs[x] + (1 - PART_CIBLE) * fiches[autre].attributs[x]])) as Attributs;
  return { lui, bonus: Math.round(POINTS_CIBLE * Math.max(-1, Math.min(1, (cotes[autre] - cotes[vise]) / 300))) };
}

// ---------------------------------------------------------------- fiche d'un adversaire

/** note (niveau moyen des attributs) qui donne cette cote dans ce tableau */
function noteDeCote(cote: number, genre: Genre, d: Discipline): number {
  let bas = 0, haut = 110;
  for (let i = 0; i < 30; i++) { const m = (bas + haut) / 2; if (coteDeNote(m, genre, d) < cote) bas = m; else haut = m; }
  return (bas + haut) / 2;
}

export interface FicheAdversaire {
  style: StyleJeu;
  attributs: Attributs;
  /** ce que tout le monde sait de son jeu (joueur de la région) : « Simpleur pur », « Solide dans les moments chauds »… */
  etiquettes?: string[];
}

/**
 * la fiche d'un adversaire : toujours la même pour un même nom, à son niveau ;
 * un joueur de la région a ses vrais points forts et faibles (écarts tirés de ses résultats)
 */
export function ficheAdversaire(nom: string, cote: number, genre: Genre, d: Discipline): FicheAdversaire {
  const style = styleDeNom(nom);
  const base = noteDeCote(cote, genre, d);
  const a = attributsUniformes(base);
  const profil = profilRegional(nom);
  if (profil) {
    for (const x of ATTRIBUTS) a[x] = Math.round(base + (profil.ecarts[x] ?? 0) + (aleaDeCle(`attribut|${nom}|${x}`) - 0.5) * 4);
    return { style, attributs: a, etiquettes: profil.etiquettes };
  }
  for (const x of ATTRIBUTS) a[x] = Math.round(base + (aleaDeCle(`attribut|${nom}|${x}`) - 0.5) * 10);
  for (const x of STYLES[style].forts) a[x] += 7;
  a[STYLES[style].faible] -= 7;
  return { style, attributs: a };
}

/** une paire adverse : la moyenne des deux fiches (le style affiché est celui du mieux classé) */
export function fichePaire(noms: string[], cotes: number[], genres: Genre[], d: Discipline): FicheAdversaire {
  const fiches = noms.map((n, i) => ficheAdversaire(n, cotes[i], genres[i] ?? genres[0], d));
  const attributs = Object.fromEntries(ATTRIBUTS.map(x => [x, Math.round(fiches.reduce((s, f) => s + f.attributs[x], 0) / fiches.length)])) as Attributs;
  const meilleur = cotes.indexOf(Math.max(...cotes));
  return { style: fiches[meilleur].style, attributs };
}

// ---------------------------------------------------------------- repérage

/** ce que le joueur sait d'un adversaire : matchs joués contre lui, et attributs que des coéquipiers lui ont révélés */
export interface Reperage { matchs: number; reveles?: Attribut[] }

/** degré de connaissance : 1 = son style, 2 = ses points forts et faibles, 5 = toute sa fiche */
export const SEUILS_REPERAGE = { style: 1, forces: 2, complet: 5 } as const;

/** les attributs connus d'un adversaire, selon le degré de connaissance (matchs + ce que savent les coéquipiers) */
export function attributsConnus(fiche: FicheAdversaire, connaissance: number, reveles: readonly Attribut[] = []): Set<Attribut> {
  if (connaissance >= SEUILS_REPERAGE.complet) return new Set(ATTRIBUTS);
  const connus = new Set(reveles);
  if (connaissance >= SEUILS_REPERAGE.forces) {
    const tries = [...ATTRIBUTS].sort((x, y) => fiche.attributs[y] - fiche.attributs[x]);
    [tries[0], tries[1], tries[tries.length - 1]].forEach(x => connus.add(x));
  }
  return connus;
}

// ---------------------------------------------------------------- coaching entre les sets

/** la vision du jeu d'un coéquipier (0-1), d'après son niveau : un N lit mieux le jeu qu'un D */
export const visionDe = (cote: number) => Math.max(0.35, Math.min(0.95, 0.35 + (cote - 1000) / 3000));

/** en dessous de cette vision du jeu, un coéquipier encourage mais ne conseille pas */
export const VISION_POUR_CONSEILLER = 0.5;
/**
 * le banc d'une équipe : celui qui lit le mieux le jeu parle, et les autres l'aident à voir juste ;
 * null si personne n'a une assez bonne vision du jeu
 */
export function conseilDuBanc(banc: readonly { nom: string; cote: number }[]): { nom: string; cote: number; vision: number } | null {
  const lucides = banc.filter(x => visionDe(x.cote) >= VISION_POUR_CONSEILLER).sort((a, b) => b.cote - a.cote);
  if (!lucides.length) return null;
  return { ...lucides[0], vision: Math.min(0.95, 1 - lucides.reduce((r, x) => r * (1 - visionDe(x.cote)), 1)) };
}

/** ce que le joueur voit tout seul, d'après sa lecture du jeu */
export const visionPropre = (moi: Attributs) => Math.max(0.25, Math.min(0.9, moi.lectureJeu / 100));

/**
 * à la pause, ce que le joueur ressent de son plan : le curseur qui compte le
 * plus lui réussit, ou se retourne contre lui ; s'il lit mal le jeu, il ne sait pas
 */
export function sensationDuPlan(plan: PlanDeJeu, moi: Attributs, lui: Attributs, cle: string, habitudes: Habitudes = {}): string {
  const effets = CURSEURS_PLAN.filter(c => plan[c]).map(c => ({ c, effet: bonusPlan({ ...PLAN_NEUTRE, [c]: plan[c] }, moi, lui, habitudes) })).sort((x, y) => Math.abs(y.effet) - Math.abs(x.effet));
  if (!effets.length) return "Tu joues ton jeu habituel.";
  if (aleaDeCle(`${cle}|sensation`) > visionPropre(moi)) return "Difficile de dire si ton plan fonctionne.";
  const { c, effet } = effets[0];
  const pole = CURSEURS[c].poles[plan[c] > 0 ? 1 : 0].nom;
  const jeu = jeuDuPole(pole);
  return Math.abs(effet) < 5 ? "Ton plan ne change pas grand-chose." : effet > 0 ? `Jouer ${jeu} te réussit.` : `Jouer ${jeu} se retourne contre toi.`;
}

const prenomDe = (nom: string) => nom.split(" ").find(x => x !== x.toUpperCase()) ?? nom;

export interface Coaching {
  coach: string;
  /** l'attribut de l'adversaire qu'il a repéré */
  revele: Attribut;
  /** le curseur qu'il conseille de bouger, et dans quel sens */
  conseil?: { curseur: Curseur; sens: 1 | -1 };
  texte: string;
}

/**
 * le coéquipier a observé le set : avec une probabilité égale à sa vision,
 * il repère le vrai point faible de l'adversaire (sinon un attribut moins
 * utile), et conseille le changement de curseur qui rapporterait le plus
 */
export function coacher(
  coach: { nom: string; cote: number; vision?: number } | null, fiche: FicheAdversaire, moi: Attributs, plan: PlanDeJeu, dejaConnus: Set<Attribut>, cle: string, genre: Genre = "homme",
  /** en double : de qui l'on parle */
  nomVise?: string,
  /** ce à quoi l'adversaire s'est habitué : le coéquipier en tient compte */
  habitudes: Habitudes = {},
): Coaching {
  // personne au bord du terrain : c'est au joueur de lire le jeu
  const vision = coach ? coach.vision ?? visionDe(coach.cote) : visionPropre(moi);
  const juste = aleaDeCle(`${cle}|lecture`) < vision;
  const inconnus = ATTRIBUTS.filter(x => !dejaConnus.has(x));
  const parFaiblesse = [...(inconnus.length ? inconnus : ATTRIBUTS)].sort((x, y) => fiche.attributs[x] - fiche.attributs[y]);
  const revele = juste ? parFaiblesse[0] : parFaiblesse[Math.floor(aleaDeCle(`${cle}|autre`) * parFaiblesse.length)];
  // le meilleur ajustement d'un cran, d'après la vraie fiche s'il lit bien le jeu, au hasard sinon
  const options = CURSEURS_PLAN.flatMap(c => ([-1, 1] as const).filter(s => Math.abs(plan[c] + s) <= 2).map(sens => ({ curseur: c, sens })));
  const gain = (o: { curseur: Curseur; sens: 1 | -1 }) => bonusPlan({ ...plan, [o.curseur]: plan[o.curseur] + o.sens }, moi, fiche.attributs, habitudes) - bonusPlan(plan, moi, fiche.attributs, habitudes);
  const meilleur = juste ? [...options].sort((a, b) => gain(b) - gain(a))[0] : options[Math.floor(aleaDeCle(`${cle}|conseil`) * options.length)];
  const conseil = meilleur && (!juste || gain(meilleur) > 0) ? meilleur : undefined;
  const v = fiche.attributs[revele], il = nomVise ? prenomDe(nomVise) : genre === "femme" ? "elle" : "il";
  const vu = `${il} est ${v < 50 ? "faible" : v < 60 ? (genre === "femme" ? "moyenne" : "moyen") : "solide"} en ${INFOS_ATTRIBUTS[revele].nom.toLowerCase()} (${v})`;
  const pole = conseil ? CURSEURS[conseil.curseur].poles[conseil.sens > 0 ? 1 : 0].nom : null;
  const jeu = pole && jeuDuPole(pole);
  if (!coach) {
    return {
      coach: "", revele, ...(conseil ? { conseil } : {}),
      texte: `Personne au bord du terrain, à toi de lire le jeu : ${vu}.${jeu ? ` Jouer plus ${jeu} semble une bonne idée.` : " Ton plan semble le bon."}`,
    };
  }
  const prenom = prenomDe(coach.nom);
  return {
    coach: coach.nom, revele, ...(conseil ? { conseil } : {}),
    texte: `${prenom} vient te voir : « J'ai regardé, ${vu}.${jeu ? ` Je jouerais plus ${jeu}.` : " Garde ton plan, ça marche."} »`,
  };
}
