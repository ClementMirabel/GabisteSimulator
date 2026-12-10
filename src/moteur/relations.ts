/**
 * Relations au sein du club. Chaque membre suit les créneaux que son niveau
 * lui ouvre (mêmes règles que pour le joueur). À chaque séance, le joueur
 * joue avec quelques membres présents et l'affinité monte ; elle s'estompe
 * lentement sans contact. À partir d'un seuil, un membre accepte de jouer
 * en double ou en mixte avec lui ; et une paire qui joue souvent ensemble
 * gagne en efficacité (synergie), alors qu'un partenaire trouvé « au choix »
 * pénalise la paire.
 */
import { aleaDeCle, creneauxAccessibles, CRENEAUX_GAB, MAX_CRENEAUX_ENCADRES } from "./club.ts";
import { classementsMembre, valeurIC, type MembreClub } from "./effectif.ts";
import type { Classement } from "./classements.ts";
import { rangClassement } from "./classements.ts";
import { DISCIPLINES } from "./niveau.ts";

export interface Relation {
  /** 0 à 100 */
  affinite: number;
  /** séances partagées et matchs joués ensemble */
  seances: number;
  matchs: number;
  /** matchs gagnés ensemble en tournoi */
  victoires?: number;
  /** défaites consécutives en tournoi avec ce partenaire */
  serieDefaites?: number;
  dernierContact?: string;
}

export type Relations = Record<string, Relation>;

/** affinité à partir de laquelle un membre accepte de jouer en tournoi avec le joueur */
export const SEUIL_PARTENAIRE = 40;
/** chance de trouver un partenaire en s'inscrivant « au choix » */
export const CHANCE_PARTENAIRE_AU_CHOIX = 0.4;
/** effet sur la cote de niveau d'une paire qui ne se connaît pas (partenaire trouvé au choix) */
export const SYNERGIE_AU_CHOIX = -60;
/** baisse hebdomadaire de l'affinité */
export const ESTOMPE_HEBDO = 0.4;
/**
 * une relation se construit de plus en plus lentement : un gain est réduit
 * selon l'affinité déjà acquise, (1 − a/100)². Les séances seules plafonnent
 * vers 60-70 ; au-delà, il faut des tournois gagnés ensemble, des sorties.
 */
export const freinAffinite = (affinite: number) => Math.max(0.04, (1 - affinite / 100) ** 2);
/**
 * affinité qu'un membre plus fort exige pour jouer avec le joueur : le seuil,
 * plus 1 point par 8 points de cote d'écart dans la discipline. Au-delà de
 * 100, il préfère un partenaire de son niveau.
 */
export const ECART_PAR_POINT_EXIGE = 8;
export const seuilPartenaireAvec = (coteMembre: number, coteJoueur: number) =>
  Math.round(SEUIL_PARTENAIRE + Math.max(0, coteMembre - coteJoueur) / ECART_PAR_POINT_EXIGE);

/** synergie d'une paire selon l'affinité, en points de cote : −40 à 0, neutre à 40, +60 à 100 */
export const synergie = (affinite: number): number => Math.round(Math.max(-40, Math.min(60, affinite - 40)));

const meilleurClassementMembre = (m: MembreClub): Classement =>
  DISCIPLINES.map(d => classementsMembre(m)[d]).reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a));

const profilAcces = (m: MembreClub) => ({ meilleurClassement: meilleurClassementMembre(m), genre: m.genre, equipe: m.equipe, jeune: m.jeune });

/** chance qu'un membre suive aussi un créneau de ses amis (s'il lui est ouvert) */
export const CHANCE_CRENEAU_DES_AMIS = 0.5;

/**
 * les amis s'entraînent ensemble : chaque membre suit aussi, une fois sur
 * deux, les créneaux encadrés de ses amis (ceux de ses cercles) que son
 * niveau lui ouvre, dans la limite de trois séances encadrées
 */
export function alignerCreneauxSurCercles(effectif: MembreClub[], cercles: readonly (readonly string[])[], graine: number): MembreClub[] {
  const parId = new Map(effectif.map(m => [m.id, m]));
  return effectif.map(m => {
    const amis = [...new Set(cercles.filter(c => c.includes(m.id)).flat())].filter(x => x !== m.id).map(x => parId.get(x)).filter((x): x is MembreClub => !!x);
    if (!amis.length) return m;
    const ouverts = new Set(creneauxAccessibles(profilAcces(m)).filter(c => c.seance === "club-dirige").map(c => c.id));
    const siens = [...(m.creneaux ?? [])];
    const encadres = () => siens.filter(id => CRENEAUX_GAB.find(c => c.id === id)?.seance === "club-dirige").length;
    for (const id of [...new Set(amis.flatMap(a => a.creneaux ?? []))].sort()) {
      if (siens.includes(id) || !ouverts.has(id) || encadres() >= MAX_CRENEAUX_ENCADRES) continue;
      if (aleaDeCle(`${graine}|${m.id}|${id}|amis`) < CHANCE_CRENEAU_DES_AMIS) siens.push(id);
    }
    return siens.length === (m.creneaux ?? []).length ? m : { ...m, creneaux: siens };
  });
}

/** créneaux suivis par chaque membre : ceux que son niveau lui ouvre, 3 fois sur 4 ; le jeu libre du midi pour quelques adultes */
export function affecterCreneaux(effectif: MembreClub[], graine: number): MembreClub[] {
  return effectif.map(m => {
    const profil = profilAcces(m);
    const creneaux = creneauxAccessibles(profil).filter(c => {
      const tirage = aleaDeCle(`${graine}|${m.id}|${c.id}|creneau`);
      if (c.seance === "jeu-libre") return !m.jeune && tirage < 0.12;
      // les débutants (P12) viennent un peu moins souvent
      return tirage < (rangClassement(profil.meilleurClassement) <= rangClassement("P11") ? 0.55 : 0.75);
    });
    // comme le joueur, trois séances encadrées au plus : les plus exigeantes d'abord
    const rang = (c: (typeof creneaux)[number]) => (c.niveau ? rangClassement(c.niveau.min) : 99);
    // le Collectif progression accueille surtout ceux qu'aucun entraînement de niveau n'accueille
    const deNiveau = creneaux.filter(c => c.seance === "club-dirige" && !c.alterne);
    const encadres = (deNiveau.length ? deNiveau : creneaux.filter(c => c.alterne)).sort((a, b) => rang(b) - rang(a)).slice(0, MAX_CRENEAUX_ENCADRES);
    return { ...m, creneaux: creneaux.filter(c => c.seance === "jeu-libre" || encadres.includes(c)).map(c => c.id) };
  });
}

/** membres présents à un créneau ce jour-là (chacun vient environ 85 % du temps) */
export const presentsAuCreneau = (effectif: readonly MembreClub[], creneauId: string, date: string, graine: number) =>
  effectif.filter(m => m.creneaux?.includes(creneauId) && aleaDeCle(`${graine}|${date}|${m.id}|present`) < 0.85);

/** entre jeunes, ou entre adultes, l'affinité monte plus vite ; entre un jeune et un adulte, plus lentement */
export const FACTEUR_MEME_GENERATION = 1.25;
export const FACTEUR_AUTRE_GENERATION = 0.6;
export const facteurGeneration = (jeuneA: boolean, jeuneB: boolean) => (jeuneA === jeuneB ? FACTEUR_MEME_GENERATION : FACTEUR_AUTRE_GENERATION);
/** un gain d'affinité ajusté à la génération (une perte reste entière) */
export const gainSelonGeneration = (gain: number, jeuneA: boolean, jeuneB: boolean) =>
  gain <= 0 ? gain : Math.max(1, Math.round(gain * facteurGeneration(jeuneA, jeuneB)));

/**
 * membres avec qui le joueur joue pendant une séance du club : 3 à 5 parmi les
 * présents ce jour-là, plutôt de son niveau ; gain d'affinité pour chacun
 */
export function rencontresDeSeance(
  effectif: MembreClub[], creneauId: string, date: string, graine: number, valeurJoueur: number, joueurJeune = false,
): { id: string; gain: number }[] {
  const presents = presentsAuCreneau(effectif, creneauId, date, graine);
  const proximite = (m: MembreClub) => Math.max(0.15, 1 - Math.abs(valeurIC(m) - valeurJoueur) / 600);
  const tries = presents
    .map(m => ({ m, score: proximite(m) * aleaDeCle(`${graine}|${date}|${creneauId}|${m.id}|choix`) }))
    .sort((a, b) => b.score - a.score);
  const nombre = 3 + Math.floor(aleaDeCle(`${graine}|${date}|${creneauId}|nombre`) * 3);
  return tries.slice(0, nombre).map(({ m }) => ({
    id: m.id,
    gain: gainSelonGeneration(2 + Math.floor(aleaDeCle(`${graine}|${date}|${m.id}|gain`) * 4) + (proximite(m) > 0.7 ? 1 : 0), joueurJeune, !!m.jeune),
  }));
}

/** ajoute de l'affinité (un gain freiné par celle déjà acquise) ; renvoie aussi les membres qui viennent de passer le seuil de partenaire */
export function renforcer(
  relations: Relations, gains: { id: string; gain: number; matchs?: number; victoires?: number; serieDefaites?: number }[], date: string, seance = true,
): { relations: Relations; nouveauxPartenaires: string[]; partenairesPerdus: string[] } {
  const suite = { ...relations };
  const nouveauxPartenaires: string[] = [], partenairesPerdus: string[] = [];
  for (const { id, gain, matchs, victoires, serieDefaites } of gains) {
    const avant = suite[id] ?? { affinite: 0, seances: 0, matchs: 0 };
    // un gain est freiné par l'affinité déjà acquise ; une perte reste entière
    const effectif = gain > 0 ? gain * freinAffinite(avant.affinite) : gain;
    const affinite = Math.round(Math.max(0, Math.min(100, avant.affinite + effectif)) * 10) / 10;
    if (avant.affinite < SEUIL_PARTENAIRE && affinite >= SEUIL_PARTENAIRE) nouveauxPartenaires.push(id);
    if (avant.affinite >= SEUIL_PARTENAIRE && affinite < SEUIL_PARTENAIRE) partenairesPerdus.push(id);
    suite[id] = {
      ...avant, affinite, seances: avant.seances + (seance ? 1 : 0), matchs: avant.matchs + (matchs ?? 0), dernierContact: date,
      ...(serieDefaites != null ? { serieDefaites } : {}),
      ...(victoires != null ? { victoires: (avant.victoires ?? 0) + victoires } : {}),
    };
  }
  return { relations: suite, nouveauxPartenaires, partenairesPerdus };
}

/**
 * effet d'une journée de tournoi jouée ensemble : +1 pour la participation,
 * +2 par victoire ; une défaite coûte 1 point, puis de plus en plus au fil
 * d'une série (−1, −2, −3… jusqu'à −5) ; +3 pour une finale, +10 pour un titre
 */
export function journeeEnPaire(relation: Relation | undefined, victoires: boolean[], stade: string): { gain: number; serieDefaites: number } {
  let gain = 1, serie = relation?.serieDefaites ?? 0;
  for (const v of victoires) {
    if (v) { gain += 2; serie = 0; } else { serie++; gain -= Math.min(5, serie); }
  }
  if (stade === "finale") gain += 3;
  if (stade === "vainqueur") gain += 10;
  return { gain, serieDefaites: serie };
}

/** l'affinité s'estompe un peu chaque semaine */
export function estomper(relations: Relations): Relations {
  return Object.fromEntries(Object.entries(relations).map(([id, r]) => [id, { ...r, affinite: Math.max(0, r.affinite - ESTOMPE_HEBDO) }]));
}

export const libelleCreneau = (id: string) => {
  const c = CRENEAUX_GAB.find(x => x.id === id);
  if (!c) return id;
  const jours = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  return c.seance === "jeu-libre" ? `${jours[c.jour]} midi` : `${jours[c.jour]} ${c.debut.replace(":", "h")}`;
};
