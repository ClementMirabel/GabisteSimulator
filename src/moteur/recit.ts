/**
 * Le récit d'un match, tiré de ses points : le commentaire pendant que le
 * score défile (séries, retours, volants de set), et ce qu'on retient d'un
 * match terminé. Les mêmes points donnent toujours le même récit.
 */
import { aleaDeCle } from "./club.ts";
import type { PlanDeJeu } from "./coaching.ts";
import { FIN_DE_SET, scoreDe, volantDeSet } from "./match.ts";

/** comment le point se termine : le dernier à frapper, et ce que devient le volant (pour le mini-terrain, echange.ts) */
export interface FinDePoint {
  par: "moi" | "eux";
  type: "smash" | "kill" | "amorti" | "contrepied" | "ligne" | "dehors" | "filet";
  /** dans le filet : sur un smash, plutôt que sur un amorti */
  smash?: boolean;
}
interface Coup { texte: string; fin: FinDePoint }
const coupDe = (par: FinDePoint["par"], type: FinDePoint["type"], texte: string, smash?: boolean): Coup => ({ texte, fin: { par, type, ...(smash ? { smash } : {}) } });

const COUPS_GAGNANTS = {
  tous: [coupDe("moi", "contrepied", "Contre-pied parfait, personne sur le volant."), coupDe("moi", "amorti", "Long échange, et c'est toi qui conclus !"), coupDe("moi", "ligne", "Ton dégagement tombe pile sur la ligne."), coupDe("eux", "dehors", "Faute en face, le volant sort d'un rien.")],
  filet: [coupDe("moi", "amorti", "Ton contre-amorti roule sur la bande !"), coupDe("moi", "kill", "Tu montes au filet et tu tues le volant.")],
  attaque: [coupDe("moi", "smash", "Smash gagnant !"), coupDe("moi", "smash", "Tu smashes dans l'espace, imparable.")],
  defense: [coupDe("eux", "filet", "Tu remontes tout, et en face ça craque.", true), coupDe("eux", "dehors", "Quelle défense ! Le point te revient.")],
} as const;
const COUPS_PERDUS = {
  tous: [coupDe("moi", "dehors", "Ton dégagement sort de peu."), coupDe("eux", "amorti", "En face, l'amorti te prend de court."), coupDe("eux", "smash", "Le smash d'en face est trop rapide."), coupDe("eux", "contrepied", "Long échange, mais le point t'échappe.")],
  filet: [coupDe("moi", "filet", "Ton amorti reste dans le filet.")],
  attaque: [coupDe("moi", "filet", "Ton smash finit dans le filet.", true)],
  defense: [coupDe("eux", "smash", "Tu défends bien, mais le dernier smash passe.")],
} as const;

/** le coup qui a fait le dernier point, selon le jeu du joueur */
export function coupDuPoint(points: string, plan: Pick<PlanDeJeu, "zone" | "risque"> | undefined, cle: string): Coup {
  const liste = points.at(-1) === "1" ? COUPS_GAGNANTS : COUPS_PERDUS;
  const choix: Coup[] = [...liste.tous];
  if ((plan?.zone ?? 0) > 0) choix.push(...liste.filet, ...liste.filet);
  if ((plan?.risque ?? 0) > 0) choix.push(...liste.attaque, ...liste.attaque);
  if ((plan?.risque ?? 0) < 0) choix.push(...liste.defense, ...liste.defense);
  return choix[Math.floor(aleaDeCle(`${cle}|${points}`) * choix.length)];
}
const coup = (points: string, plan: Pick<PlanDeJeu, "zone" | "risque"> | undefined, cle: string) => coupDuPoint(points, plan, cle).texte;

const serieEnCours = (points: string) => {
  let n = 0;
  while (n < points.length && points[points.length - 1 - n] === points.at(-1)) n++;
  return n;
};

/**
 * ce qu'on dit du dernier point, s'il le mérite (sinon chaîne vide : le commentaire précédent reste).
 * `match` : le prochain volant de set de ce camp serait un volant de match.
 */
export function commentaireDuPoint(points: string, plan: Pick<PlanDeJeu, "zone" | "risque"> | undefined, cle: string, match: { moi: boolean; eux: boolean } = { moi: false, eux: false }): string {
  if (!points) return "";
  const gagne = points.at(-1) === "1", [a, b] = scoreDe(points), [a0, b0] = scoreDe(points.slice(0, -1));
  const volant = volantDeSet(a0, b0), serie = serieEnCours(points);
  if (volant === "eux" && gagne) return `Volant de ${match.eux ? "match" : "set"} sauvé ! ${coup(points, plan, cle)}`;
  if (volant === "moi" && !gagne) return `Volant de ${match.moi ? "match" : "set"} manqué. ${coup(points, plan, cle)}`;
  if (volant && Math.max(a, b) >= 15) return coup(points, plan, cle);
  if (serie >= 4 && a === b) return gagne ? `Tu recolles à ${a} partout !` : `En face, ils recollent à ${a} partout.`;
  if (serie === 4 || serie === 6 || serie === 8) return gagne ? `${serie} points d'affilée pour toi !` : `${serie} points d'affilée pour en face.`;
  if (Math.max(a, b) >= FIN_DE_SET) return coup(points, plan, cle);
  return "";
}

/** volants de match que le joueur a sauvés (l'adversaire avait déjà un set, et un volant pour le deuxième) */
export function volantsDeMatchSauves(deroules: readonly string[]): number {
  let sauves = 0, setsEux = 0;
  for (const points of deroules) {
    for (let k = 1; k <= points.length; k++) {
      const volant = volantDeSet(...scoreDe(points.slice(0, k - 1)));
      if (setsEux === 1 && (volant === "eux" || volant === "deux") && points[k - 1] === "1") sauves++;
    }
    const [a, b] = scoreDe(points);
    if (b > a) setsEux++;
  }
  return sauves;
}

/** les faits marquants d'un match terminé, du plus fort au plus anodin (deux au plus) */
export function recitDuMatch(deroules: readonly string[], sets: readonly [number, number][]): string {
  if (!sets.length || deroules.length !== sets.length) return "";
  const gagne = sets.filter(([a, b]) => a > b).length === 2;
  const faits: { poids: number; texte: string }[] = [];
  const sauves = volantsDeMatchSauves(deroules);
  let manques = 0, setsMoi = 0, record = { n: 0, moi: true, set: 0 };
  deroules.forEach((points, i) => {
    let pireRetard = { ecart: 0, a: 0, b: 0 }, meilleureAvance = { ecart: 0, a: 0, b: 0 };
    for (let k = 1; k <= points.length; k++) {
      const [a0, b0] = scoreDe(points.slice(0, k - 1)), [a, b] = scoreDe(points.slice(0, k));
      const volant = volantDeSet(a0, b0), moi = points[k - 1] === "1";
      if (setsMoi === 1 && (volant === "moi" || volant === "deux") && !moi) manques++;
      if (b - a > pireRetard.ecart) pireRetard = { ecart: b - a, a, b };
      if (a - b > meilleureAvance.ecart) meilleureAvance = { ecart: a - b, a, b };
      const n = serieEnCours(points.slice(0, k));
      if (n > record.n) record = { n, moi, set: i + 1 };
    }
    const [a, b] = sets[i], nom = `${["premier", "deuxième", "troisième"][i]} set`;
    if (a > b) setsMoi++;
    if (a > b && pireRetard.ecart >= 5) faits.push({ poids: 5 + pireRetard.ecart, texte: `Mené ${pireRetard.a}-${pireRetard.b} au ${nom}, tu renverses le set.` });
    if (a < b && meilleureAvance.ecart >= 5) faits.push({ poids: 5 + meilleureAvance.ecart, texte: `Tu menais ${meilleureAvance.a}-${meilleureAvance.b} au ${nom}, mais il t'échappe.` });
    if (Math.max(a, b) > 15) faits.push({ poids: 5, texte: `Le ${nom} se joue au bout du suspense, ${a}-${b}.` });
  });
  if (sauves) faits.push({ poids: gagne ? 20 : 7, texte: gagne ? `Tu sauves ${sauves > 1 ? `${sauves} volants` : "un volant"} de match avant de t'imposer !` : `Tu sauves ${sauves > 1 ? `${sauves} volants` : "un volant"} de match, sans pouvoir inverser la fin.` });
  if (manques) faits.push({ poids: gagne ? 7 : 20, texte: gagne ? `Il t'a fallu ${manques + 1} volants de match pour conclure.` : `Tu as eu ${manques > 1 ? `${manques} volants` : "un volant"} de match, sans conclure.` });
  if (sets.length === 3) faits.push({ poids: 4, texte: gagne && sets[0][0] < sets[0][1] ? "Après un premier set perdu, tu retournes le match." : !gagne && sets[0][0] > sets[0][1] ? "Le premier set en poche, tu te fais remonter." : gagne ? "Tu fais la différence au troisième set." : "Le troisième set t'échappe." });
  if (record.n >= 6) faits.push({ poids: record.n, texte: record.moi ? `Tu enchaînes ${record.n} points d'affilée au set ${record.set}.` : `En face, ${record.n} points d'affilée au set ${record.set}.` });
  const ecartMoyen = sets.reduce((s, [a, b]) => s + Math.abs(a - b), 0) / sets.length;
  if (!faits.length) return ecartMoyen >= 6 ? (gagne ? "Un match maîtrisé de bout en bout." : "Trop solide en face aujourd'hui.") : (gagne ? "Un match sérieux, sans trembler." : "Un match accroché, qui se joue à peu de chose.");
  return faits.sort((x, y) => y.poids - x.poids).slice(0, 2).map(f => f.texte).join(" ");
}
