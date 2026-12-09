/**
 * Le réseau social : un graphe pondéré entre joueurs, puis des groupes
 * d'amis (cercles) détectés dans ce graphe (communautés). Deux graphes : celui
 * du club (membres de l'effectif) et celui de la région (tous les profils
 * publics, liés par leurs matchs ensemble), pour les joueurs d'autres clubs.
 * Aucun groupe n'est écrit à la main : tout vient des données.
 *
 * Les liens, du plus fort au plus faible :
 * - les matchs joués ensemble en tournoi (base régionale), d'autant plus
 *   forts qu'ils sont nombreux et récents (le partenaire habituel attribué au
 *   hasard en début de partie ne compte pas : ce n'est pas une donnée réelle) ;
 * - les coéquipiers d'interclubs ;
 * - chez les jeunes, la même génération à un niveau proche (une cohorte).
 * Les créneaux ne comptent pas : ils sont tirés à chaque partie, ce ne sont
 * pas des données réelles (ce sont plutôt les groupes qui devront les
 * guider). Les membres au profil privé n'ont que les liens d'équipe.
 *
 * Les groupes sont trouvés par la méthode de Louvain (maximisation de la
 * modularité, avec un paramètre de résolution), déterministe pour une même
 * graine ; un groupe trop grand est redécoupé, un groupe de moins de trois
 * membres n'en est pas un. Puis les groupes se chevauchent : un membre
 * rejoint aussi un groupe voisin s'il a des liens forts avec plusieurs de
 * ses membres (on a souvent plusieurs cercles d'amis).
 */
import { aleaDeCle } from "./club.ts";
import { valeurIC, type MembreClub } from "./effectif.ts";
import { PROFILS_REGIONAUX, SAISON_DES_DONNEES, profilRegional } from "./regional.ts";


export const POIDS = {
  /** matchs joués ensemble en tournoi : facteur × √matchs (20 matchs ≈ 3,6 ; 60 ≈ 6,2) */
  match: 0.8,
  /** pour rejoindre aussi un groupe voisin : somme des liens vers ses membres, lien solide, et part des membres liés solidement */
  rejoindreSomme: 6, lienSolide: 1.5, rejoindrePart: 0.4,
  /** part de membres communs (du plus petit des deux) au-delà de laquelle deux cercles fusionnent */
  fusionPart: 0.6,
  /** somme minimale des liens d'un membre vers le reste de son groupe */
  attacheMin: 2,
  /** groupes par membre au plus */
  groupesParMembre: 3,
  equipe: 0.4,
  cohorte: 0.6,
  /** écart de niveau (valeur d'interclubs) toléré dans une cohorte de jeunes */
  ecartCohorte: 300,
};

/** taille d'un groupe d'amis */
export const TAILLE_MIN = 3, TAILLE_MAX = 10;

export type Graphe = Map<string, Map<string, number>>;

/** âge approché d'après la catégorie FFBaD */
function age(categorie: string): number {
  const [nom, rang] = categorie.split(" ");
  const jeunes: Record<string, number> = { Minibad: 8, Poussin: 10, Benjamin: 12, Minime: 14, Cadet: 16, Junior: 18 };
  return nom in jeunes ? jeunes[nom] - (rang === "1" ? 1 : 0) : 30;
}

/** les matchs anciens comptent moins : pleinement cette saison, puis de moins en moins (un partenariat arrêté s'efface) */
const recence = (saison?: number) => [1, 0.75, 0.45, 0.25][SAISON_DES_DONNEES - (saison ?? SAISON_DES_DONNEES)] ?? 0.15;

const ajouterA = (g: Graphe) => (a: string, b: string, w: number) => {
  if (a === b || w <= 0) return;
  g.get(a)!.set(b, (g.get(a)!.get(b) ?? 0) + w);
  g.get(b)!.set(a, (g.get(b)!.get(a) ?? 0) + w);
};

/**
 * les liens des matchs joués ensemble entre des joueurs (identifiant, nom) : la paire peut n'apparaître que
 * dans la liste d'un des deux (chacun ne garde que ses principaux partenaires) ; on retient le plus fort des deux côtés
 */
function lierParMatchs(g: Graphe, joueurs: readonly { id: string; nom: string }[]) {
  const parNom = new Map(joueurs.map(m => [m.nom, m.id]));
  const matchs = new Map<string, { a: string; b: string; w: number }>();
  for (const m of joueurs) {
    for (const q of profilRegional(m.nom)?.partenaires ?? []) {
      const autre = parNom.get(PROFILS_REGIONAUX[q.index]?.nom ?? "");
      if (!autre || autre === m.id) continue;
      const [a, b] = m.id < autre ? [m.id, autre] : [autre, m.id];
      const w = POIDS.match * Math.sqrt(q.matchs) * recence(q.saison);
      if (w > (matchs.get(`${a}|${b}`)?.w ?? 0)) matchs.set(`${a}|${b}`, { a, b, w });
    }
  }
  const ajouter = ajouterA(g);
  for (const { a, b, w } of matchs.values()) ajouter(a, b, w);
}

/** le graphe du club : matchs ensemble, coéquipiers d'interclubs, cohortes de jeunes */
export function grapheDuClub(effectif: readonly MembreClub[]): Graphe {
  const g: Graphe = new Map(effectif.map(m => [m.id, new Map()]));
  const ajouter = ajouterA(g);
  lierParMatchs(g, effectif);
  for (let i = 0; i < effectif.length; i++) {
    const a = effectif[i];
    for (let j = i + 1; j < effectif.length; j++) {
      const b = effectif[j];
      if (a.equipe != null && a.equipe === b.equipe) ajouter(a.id, b.id, POIDS.equipe);
      if (a.jeune && b.jeune && Math.abs(age(a.categorie) - age(b.categorie)) <= 1 && Math.abs(valeurIC(a) - valeurIC(b)) <= POIDS.ecartCohorte) ajouter(a.id, b.id, POIDS.cohorte);
    }
  }
  return g;
}

/**
 * méthode de Louvain : déplacements locaux des nœuds vers la communauté
 * voisine qui augmente le plus la modularité, puis agrégation, jusqu'à
 * stabilité. Renvoie la communauté de chaque nœud.
 */
export function louvain(g: Graphe, resolution = 1, graine = 0): Map<string, string> {
  // nœuds courants (au départ les membres) et leurs membres d'origine
  let noeuds = new Map<string, string[]>([...g.keys()].map(id => [id, [id]]));
  let aretes: Graphe = new Map([...g].map(([id, v]) => [id, new Map(v)]));
  const total = [...g.values()].reduce((s, v) => s + [...v.values()].reduce((a, b) => a + b, 0), 0) / 2;
  if (!total) return new Map([...g.keys()].map(id => [id, id]));
  for (let niveau = 0; niveau < 20; niveau++) {
    const degre = new Map([...aretes].map(([id, v]) => [id, [...v.entries()].reduce((s, [k, w]) => s + (k === id ? 2 * w : w), 0)]));
    const communaute = new Map([...aretes.keys()].map(id => [id, id]));
    const totCom = new Map(degre);
    const ordre = [...aretes.keys()].sort((a, b) => aleaDeCle(`${graine}|${niveau}|${a}`) - aleaDeCle(`${graine}|${niveau}|${b}`));
    let bouge = false;
    for (let passe = 0; passe < 50; passe++) {
      let mouvements = 0;
      for (const i of ordre) {
        const ki = degre.get(i)!, ci = communaute.get(i)!;
        const versCom = new Map<string, number>();
        for (const [j, w] of aretes.get(i)!) if (j !== i) versCom.set(communaute.get(j)!, (versCom.get(communaute.get(j)!) ?? 0) + w);
        totCom.set(ci, totCom.get(ci)! - ki);
        const gain = (c: string) => (versCom.get(c) ?? 0) - resolution * totCom.get(c)! * ki / (2 * total);
        let meilleure = ci, meilleurGain = gain(ci);
        for (const c of versCom.keys()) { const x = gain(c); if (x > meilleurGain + 1e-12) { meilleure = c; meilleurGain = x; } }
        totCom.set(meilleure, totCom.get(meilleure)! + ki);
        if (meilleure !== ci) { communaute.set(i, meilleure); mouvements++; bouge = true; }
      }
      if (!mouvements) break;
    }
    if (!bouge) break;
    // agrégation : une communauté devient un nœud
    const suivants = new Map<string, string[]>();
    for (const [id, c] of communaute) suivants.set(c, [...(suivants.get(c) ?? []), ...noeuds.get(id)!]);
    const agregees: Graphe = new Map([...suivants.keys()].map(c => [c, new Map()]));
    // convention : arête symétrique i↔j stockée dans les deux sens ; boucle i→i = poids interne (compté une fois)
    for (const [i, v] of aretes) for (const [j, w] of v) {
      const a = communaute.get(i)!, b = communaute.get(j)!;
      // une arête interne à la communauté est vue deux fois (i→j et j→i) : moitié chaque fois
      const part = i === j ? w : a === b ? w / 2 : w;
      agregees.get(a)!.set(b, (agregees.get(a)!.get(b) ?? 0) + part);
    }
    noeuds = suivants;
    aretes = agregees;
  }
  const res = new Map<string, string>();
  for (const [c, membres] of noeuds) for (const id of membres) res.set(id, c);
  return res;
}

/** le sous-graphe d'un ensemble de membres */
const sousGraphe = (g: Graphe, ids: Set<string>): Graphe =>
  new Map([...ids].map(id => [id, new Map([...g.get(id)!].filter(([j]) => ids.has(j)))]));

export interface GroupeAmis {
  id: string;
  membres: string[];
  /** poids moyen des liens à l'intérieur du groupe (sa cohésion) */
  cohesion: number;
}

/**
 * les groupes d'amis du club : communautés de Louvain, redécoupées tant
 * qu'elles dépassent la taille maximale ; les groupes trop petits sont
 * ignorés (leurs membres n'appartiennent à aucun groupe)
 */
export function groupesDAmis(g: Graphe, graine = 0, resolution = 1): GroupeAmis[] {
  let resultat: string[][] = [];
  const decouper = (ids: Set<string>, r: number, profondeur: number) => {
    const com = louvain(sousGraphe(g, ids), r, graine + profondeur);
    const parCom = new Map<string, string[]>();
    for (const [id, c] of com) parCom.set(c, [...(parCom.get(c) ?? []), id]);
    // en redécoupant un grand groupe, un morceau de moins de trois rejoint le morceau auquel il est le plus lié (s'il reste de la place)
    if (profondeur > 0) {
      const morceaux = [...parCom.values()];
      const grands = morceaux.filter(x => x.length >= TAILLE_MIN);
      const restes: string[] = [];
      for (const petit of morceaux.filter(x => x.length < TAILLE_MIN)) {
        const lien = (x: string[]) => petit.reduce((s, a) => s + x.reduce((t, b) => t + (g.get(a)!.get(b) ?? 0), 0), 0);
        const cible = grands.filter(x => x.length + petit.length <= TAILLE_MAX && lien(x) > 0).sort((x, y) => lien(y) - lien(x))[0];
        if (cible) cible.push(...petit); else restes.push(...petit);
      }
      // les morceaux restés seuls forment ensemble un ou plusieurs groupes, s'ils sont assez nombreux
      for (let k = 0, n = Math.ceil(restes.length / TAILLE_MAX); restes.length >= TAILLE_MIN && k < n; k++) morceaux.push(restes.filter((_, i) => i % n === k));
      parCom.clear();
      morceaux.filter(x => x.length >= TAILLE_MIN).forEach((x, i) => parCom.set(String(i), x));
      // un bloc sans structure (une cohorte où tous se valent) s'émiette : on le répartit en groupes équilibrés
      if (!parCom.size) {
        const ordre = [...ids].sort((a, b) => aleaDeCle(`${graine}|cohorte|${a}`) - aleaDeCle(`${graine}|cohorte|${b}`));
        const n = Math.ceil(ordre.length / TAILLE_MAX);
        for (let k = 0; k < n; k++) parCom.set(`bloc${k}`, ordre.filter((_, i) => i % n === k));
        for (const membres of parCom.values()) if (membres.length >= TAILLE_MIN) resultat.push(membres);
        return;
      }
    }
    for (const membres of parCom.values()) {
      if (membres.length > TAILLE_MAX && profondeur < 6) decouper(new Set(membres), r * 1.6, profondeur + 1);
      else if (membres.length >= TAILLE_MIN) resultat.push(membres);
    }
  };
  // les isolés (aucun lien) ne forment pas de groupe
  decouper(new Set([...g].filter(([, v]) => v.size > 0).map(([id]) => id)), resolution, 0);
  // un membre trop peu lié au reste de son groupe n'en fait pas partie (un vieux partenariat isolé, par exemple)
  const lienAuGroupe = (x: string, groupe: readonly string[]) => groupe.reduce((t, y) => t + (y === x ? 0 : g.get(x)!.get(y) ?? 0), 0);
  for (let k = 0; k < resultat.length; k++) {
    let groupe = resultat[k];
    for (let tour = 0; tour < 10; tour++) {
      const garde = groupe.filter(x => lienAuGroupe(x, groupe) >= POIDS.attacheMin);
      if (garde.length === groupe.length) break;
      groupe = garde;
    }
    resultat[k] = groupe;
  }
  resultat = resultat.filter(x => x.length >= TAILLE_MIN);
  // les cercles se chevauchent : on rejoint aussi un groupe où l'on a des liens forts avec plusieurs membres
  const coeurs = resultat.map(m => [...m]);
  const appartenances = new Map<string, number>();
  for (const m of coeurs.flat()) appartenances.set(m, (appartenances.get(m) ?? 0) + 1);
  coeurs.forEach((coeur, k) => {
    // les candidats : les voisins des membres du cercle
    const voisins = [...new Set(coeur.flatMap(y => [...g.get(y)!.keys()]))].sort();
    const ajouts = voisins
      .filter(x => !coeur.includes(x) && (appartenances.get(x) ?? 0) < POIDS.groupesParMembre)
      .map(x => {
        const liens = coeur.map(y => g.get(x)!.get(y) ?? 0);
        return { x, somme: liens.reduce((a, b) => a + b, 0), forts: liens.filter(w => w >= POIDS.lienSolide).length };
      })
      .filter(c => c.somme >= POIDS.rejoindreSomme && c.forts >= Math.max(2, Math.ceil(POIDS.rejoindrePart * coeur.length)))
      .sort((a, b) => b.somme - a.somme)
      .slice(0, Math.max(0, TAILLE_MAX - coeur.length));
    for (const { x } of ajouts) { resultat[k].push(x); appartenances.set(x, (appartenances.get(x) ?? 0) + 1); }
  });
  // deux cercles presque identiques n'en font qu'un (s'il reste de taille raisonnable) : on ne compare que des cercles qui se touchent
  const vivants = resultat.map(m => [...m] as string[] | null);
  for (let fusion = true; fusion;) {
    fusion = false;
    const parMembre = new Map<string, number[]>();
    vivants.forEach((m, i) => m?.forEach(x => parMembre.set(x, [...(parMembre.get(x) ?? []), i])));
    for (let i = 0; i < vivants.length; i++) {
      const a = vivants[i];
      if (!a) continue;
      for (const j of [...new Set(a.flatMap(x => parMembre.get(x) ?? []))].filter(j => j > i)) {
        const b = vivants[j];
        if (!b) continue;
        const communs = a.filter(x => b.includes(x)).length;
        const union = [...new Set([...a, ...b])];
        if (communs >= POIDS.fusionPart * Math.min(a.length, b.length) && union.length <= TAILLE_MAX) {
          vivants[i] = union; vivants[j] = null; fusion = true;
          break;
        }
      }
    }
  }
  resultat = vivants.filter((m): m is string[] => !!m);
  return resultat.map((membres, k) => {
    let somme = 0, paires = 0;
    for (let i = 0; i < membres.length; i++) for (let j = i + 1; j < membres.length; j++) { somme += g.get(membres[i])!.get(membres[j]) ?? 0; paires++; }
    return { id: `groupe-amis-${k + 1}`, membres, cohesion: paires ? somme / paires : 0 };
  }).sort((a, b) => b.cohesion - a.cohesion);
}

// ---------------------------------------------------------------- cercles de la région

let cerclesDeLaRegion: { cercles: GroupeAmis[]; parId: Map<string, GroupeAmis[]> } | null = null;

/** le graphe de la région : tous les profils publics, liés par leurs matchs ensemble */
export function grapheRegional(): Graphe {
  const g: Graphe = new Map(PROFILS_REGIONAUX.map(p => [p.id, new Map()]));
  lierParMatchs(g, PROFILS_REGIONAUX);
  return g;
}

/** les cercles de la région (calculés une fois) */
export function cerclesRegionaux(): GroupeAmis[] {
  if (!cerclesDeLaRegion) {
    const cercles = groupesDAmis(grapheRegional(), 0);
    const parId = new Map<string, GroupeAmis[]>();
    for (const c of cercles) for (const id of c.membres) parId.set(id, [...(parId.get(id) ?? []), c]);
    cerclesDeLaRegion = { cercles, parId };
  }
  return cerclesDeLaRegion.cercles;
}

/** les autres membres des cercles d'un joueur de la région (d'après son nom), du plus lié au moins lié */
export function amisRegionaux(nom: string): string[] {
  const p = profilRegional(nom);
  if (!p) return [];
  cerclesRegionaux();
  const noms = new Map(PROFILS_REGIONAUX.map(x => [x.id, x.nom]));
  return [...new Set((cerclesDeLaRegion!.parId.get(p.id) ?? []).flatMap(c => c.membres))].filter(id => id !== p.id).map(id => noms.get(id)!);
}

// ---------------------------------------------------------------- cercles du club, dans une partie

/** les cercles du club pour un effectif : listes d'identifiants de membres */
export const cerclesDuClub = (effectif: readonly MembreClub[], graine: number): string[][] =>
  groupesDAmis(grapheDuClub(effectif), graine).map(c => c.membres);

/** les amis d'un membre : les autres membres de ses cercles */
export const amisDans = (cercles: readonly (readonly string[])[], id: string): string[] =>
  [...new Set(cercles.filter(c => c.includes(id)).flat())].filter(x => x !== id);
