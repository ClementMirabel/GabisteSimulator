/**
 * Géographie des clubs et des tournois : où joue un club, où a lieu un tournoi,
 * et l'attrait d'un tournoi pour les joueurs d'un club selon la distance.
 */
import { GRENOBLE, VILLES, distanceKm, type Tournoi } from "./calendrier.ts";
import { CALENDRIER_REGIONAL } from "./donnees.ts";
import { CLUBS_REGIONAUX } from "./regional.ts";

type Lieu = { lat: number; lon: number };

/** préfectures des départements de la région (pour situer un club qu'on ne sait pas mieux placer) */
export const DEPARTEMENTS: Record<string, { lat: number; lon: number }> = {
  "01": { lat: 46.205, lon: 5.225 }, "03": { lat: 46.566, lon: 3.333 }, "07": { lat: 44.735, lon: 4.599 }, "15": { lat: 44.926, lon: 2.444 },
  "26": { lat: 44.933, lon: 4.892 }, "38": { lat: 45.30, lon: 5.50 }, "42": { lat: 45.439, lon: 4.387 }, "43": { lat: 45.043, lon: 3.885 },
  "63": { lat: 45.778, lon: 3.087 }, "69": { lat: 45.764, lon: 4.836 }, "73": { lat: 45.564, lon: 5.918 }, "74": { lat: 45.899, lon: 6.129 },
};

let lieuxDesClubs: Map<string, { lat: number; lon: number } | null> | null = null;
const sansAccents = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
let lieuxDesVilles: Map<string, { lat: number; lon: number }> | null = null;
/** les coordonnées d'un lieu de rencontre : sa ville si on la connaît (villes du jeu, villes des tournois), sinon son département */
export function coordonneesDuLieu(lieu: { cp?: string; ville?: string }): { lat: number; lon: number } | null {
  if (!lieuxDesVilles) {
    lieuxDesVilles = new Map();
    for (const v of [...VILLES, ...CALENDRIER_REGIONAL.tournois.map(t => ({ nom: t.ville, lat: t.lat, lon: t.lon })), ...CALENDRIER_REGIONAL.equipes.map(t => ({ nom: t.ville, lat: t.lat, lon: t.lon }))]) {
      if (!lieuxDesVilles.has(sansAccents(v.nom))) lieuxDesVilles.set(sansAccents(v.nom), { lat: v.lat, lon: v.lon });
    }
  }
  const ville = lieu.ville && lieuxDesVilles.get(sansAccents(lieu.ville).replace(/^st /, "saint "));
  if (ville) return ville;
  return lieu.cp ? DEPARTEMENTS[lieu.cp.slice(0, 2)] ?? null : null;
}

/** où joue un club : là où il organise ses tournois, sinon sa ville, sinon la préfecture de son département (fin du sigle) */
export function lieuDuClub(sigle: string): { lat: number; lon: number } | null {
  if (!lieuxDesClubs) {
    lieuxDesClubs = new Map();
    for (const t of [...CALENDRIER_REGIONAL.tournois, ...CALENDRIER_REGIONAL.equipes]) if (t.club && !lieuxDesClubs.has(t.club)) lieuxDesClubs.set(t.club, { lat: t.lat, lon: t.lon });
  }
  if (lieuxDesClubs.has(sigle)) return lieuxDesClubs.get(sigle)!;
  const ville = CLUBS_REGIONAUX[sigle]?.ville;
  const v = ville && (VILLES.find(x => x.nom.toLowerCase() === ville.toLowerCase()) ?? coordonneesDuLieu({ ville }));
  const lieu = v ? { lat: v.lat, lon: v.lon } : DEPARTEMENTS[sigle.match(/(\d{2})$/)?.[1] ?? ""] ?? null;
  lieuxDesClubs.set(sigle, lieu);
  return lieu;
}

/** dans la région (AURA) : à moins de 70 km de la préfecture d'un de ses départements */
export const enAura = (lieu: Lieu) => Object.values(DEPARTEMENTS).some(c => distanceKm(c, lieu) < 70);

/** où a lieu un tournoi : ses coordonnées, sinon sa ville, sinon Grenoble s'il est tout près */
export function lieuDuTournoi(t: Pick<Tournoi, "lat" | "lon" | "ville" | "distance">): Lieu | null {
  if (t.lat != null && t.lon != null) return { lat: t.lat, lon: t.lon };
  return coordonneesDuLieu({ ville: t.ville }) ?? (t.distance < 15 ? GRENOBLE : null);
}

/**
 * chance relative qu'un joueur vienne à un tournoi à `km` de son club : on joue
 * surtout près de chez soi (moitié moins à 35 km, dix fois moins à 100 km) ;
 * un gros tournoi fait venir de beaucoup plus loin
 */
export function attraitDistance(km: number, gros = false): number {
  const portee = gros ? 120 : 35, plancher = gros ? 0.08 : 0.02;
  return Math.max(plancher, 1 / (1 + (km / portee) ** 2));
}

/** attrait d'un tournoi pour les joueurs d'un club ; un club qu'on ne sait pas situer compte comme un club à 50 km */
export function attraitDuClub(sigle: string, lieu: Lieu | null, gros = false): number {
  const club = sigle ? lieuDuClub(sigle) : null;
  if (!lieu || !club) return attraitDistance(50, gros);
  return attraitDistance(distanceKm(club, lieu), gros);
}

/**
 * les départements d'où viennent les joueurs générés d'un tournoi, chacun
 * répété selon son attrait (pour un tirage proportionnel)
 */
export function departementsAutourDe(lieu: Lieu | null, gros = false): string[] {
  if (!lieu) return [];
  return Object.entries(DEPARTEMENTS).flatMap(([d, c]) => Array<string>(Math.round(20 * attraitDistance(distanceKm(c, lieu), gros))).fill(d));
}
