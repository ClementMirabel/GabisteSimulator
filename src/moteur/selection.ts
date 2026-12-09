/**
 * La sélection en interclubs. Le joueur monte d'une équipe à la fois (sans
 * équipe, il vise l'équipe 6). Les équipes sont faites pour la saison : en
 * cours de saison, seul le classement fait monter (une cote au-dessus de celle
 * du titulaire du simple 2 de son genre ou du mixte 2, pendant au moins un
 * trimestre), une fois par saison au plus, et le règlement (brûlage, valeurs
 * des équipes). Un dépannage réussi ne fait pas monter : les titulaires
 * reprennent leur place. C'est à l'intersaison que le capitaine du dessus fait
 * le bilan, et qu'un soutien peut suffire, avec un niveau proche de celui de
 * ses titulaires :
 * - un partenaire de cette équipe qui l'apprécie, ou avec qui il gagne ;
 * - l'entraîneur, s'il lui fait confiance et le voit à chaque séance ;
 * - plusieurs dépannages concluants dans la saison.
 * Sans équipe, toutes les voies valent tout de suite : il faut bien une
 * première équipe.
 */
import type { Genre } from "./club.ts";
import type { Cotes } from "./cote.ts";
import { NOMBRE_EQUIPES, type MembreClub } from "./effectif.ts";
import { composer, type CodeMatchIC } from "./interclubs.ts";
import type { Relations } from "./relations.ts";
import type { Discipline } from "./niveau.ts";

export interface SuiviSelection {
  /** équipe visée au dernier examen */
  equipeVisee: number | null;
  /** mises à jour du classement d'affilée avec une cote au-dessus d'un titulaire de l'équipe visée */
  semainesAuDessus: number;
  /** ancien suivi (un dépannage concluant valait sélection) : ignoré */
  essaiConcluant?: number;
  /** dépannages concluants de la saison, par équipe : le capitaine s'en souvient à l'intersaison */
  depannagesConcluants?: Record<number, number>;
}

export const SELECTION_INITIALE: SuiviSelection = { equipeVisee: null, semainesAuDessus: 0 };

/** un trimestre de mises à jour hebdomadaires */
export const SEMAINES_TRIMESTRE = 13;
/** voie du partenaire : affinité, ou résultats ensemble */
export const AFFINITE_SOUTIEN = 70;
export const MATCHS_SOUTIEN = 6;
export const TAUX_VICTOIRES_SOUTIEN = 0.6;
/** voie de l'entraîneur */
export const CONFIANCE_SOUTIEN = 75;
export const PRESENCE_SOUTIEN = 0.8;
/** écart toléré sous le moins bien coté des titulaires de son genre, pour les voies du partenaire et de l'entraîneur */
export const MARGE_NIVEAU = 150;
/** dépannages concluants dans la saison pour que le capitaine y pense à l'intersaison */
export const DEPANNAGES_SOUTIEN = 2;
/** joueurs disponibles d'un genre sous lesquels une équipe a besoin d'un dépanneur (6 matchs à couvrir, 2 au plus chacun) */
export const MINIMUM_PAR_GENRE = 4;

export type VoieSelection = "classement" | "partenaire" | "entraineur" | "depannage" | "valeur" | "brule";

/** l'équipe que le joueur peut viser : celle juste au-dessus de la sienne */
export const equipeAuDessus = (equipe: number | null): number | null =>
  equipe === 1 ? null : equipe == null ? NOMBRE_EQUIPES : equipe - 1;

export interface Titulaire { id: string; nom: string; cote: number }

const disciplineDe = (code: CodeMatchIC): Discipline => (code.startsWith("S") ? "simple" : code.startsWith("DX") ? "mixte" : "double");

/** les titulaires d'une équipe du club (composition type, d'après les cotes) */
export function compositionType(effectif: readonly MembreClub[], equipe: number) {
  return composer(effectif.filter(m => m.equipe === equipe));
}

/** le titulaire du simple 2 et celui du mixte 2 de son genre, dans une équipe */
export function titulairesVises(effectif: readonly MembreClub[], equipe: number, genre: Genre): { simple?: Titulaire; mixte?: Titulaire } {
  const c = compositionType(effectif, equipe);
  const s2 = c[genre === "homme" ? "SH2" : "SD2"][0];
  const dx2 = c.DX2.find(j => j.genre === genre);
  return {
    ...(s2 ? { simple: { id: s2.id, nom: s2.nom, cote: s2.cotes.simple } } : {}),
    ...(dx2 ? { mixte: { id: dx2.id, nom: dx2.nom, cote: dx2.cotes.mixte } } : {}),
  };
}

/** le joueur a-t-il une cote au-dessus du titulaire du simple 2 ou du mixte 2 ? */
export function auDessusDesTitulaires(cotes: Cotes, t: { simple?: Titulaire; mixte?: Titulaire }) {
  const simple = !!t.simple && cotes.simple > t.simple.cote;
  const mixte = !!t.mixte && cotes.mixte > t.mixte.cote;
  return { simple, mixte, oui: simple || mixte };
}

/** niveau proche de celui des titulaires : sa meilleure cote près de la plus faible des titulaires de son genre, dans la même discipline */
export function niveauProche(cotes: Cotes, effectif: readonly MembreClub[], equipe: number, genre: Genre): boolean {
  const c = compositionType(effectif, equipe);
  return (Object.keys(c) as CodeMatchIC[]).some(code => {
    const d = disciplineDe(code);
    const siens = c[code].filter(j => j.genre === genre);
    return siens.length > 0 && cotes[d] >= Math.min(...siens.map(j => j.cotes[d])) - MARGE_NIVEAU;
  });
}

/** le membre de l'équipe visée qui soutiendrait le joueur : affinité forte, ou bons résultats ensemble */
export function partenaireSoutien(effectif: readonly MembreClub[], equipe: number, relations: Relations): MembreClub | undefined {
  return effectif
    .filter(m => m.equipe === equipe)
    .filter(m => {
      const r = relations[m.id];
      if (!r) return false;
      const victoires = r.victoires ?? 0;
      return r.affinite >= AFFINITE_SOUTIEN || (r.matchs >= MATCHS_SOUTIEN && victoires / r.matchs >= TAUX_VICTOIRES_SOUTIEN);
    })
    .sort((a, b) => (relations[b.id]?.affinite ?? 0) - (relations[a.id]?.affinite ?? 0))[0];
}

export const entraineurSoutient = (confiance: number, presence: number | null) =>
  confiance >= CONFIANCE_SOUTIEN && presence != null && presence >= PRESENCE_SOUTIEN;
