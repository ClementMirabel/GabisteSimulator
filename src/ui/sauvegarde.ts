/** Sauvegarde de la partie dans le navigateur (localStorage). */
import { ANCIENS_CRENEAUX } from "../moteur/club.ts";
import { completerCalendrier, tirerTalents, type Partie } from "../moteur/partie.ts";
import { POINTS_PAR_NIVEAU } from "../moteur/progression.ts";
import { SUCCES } from "../moteur/succes.ts";

/**
 * les points passent à 5 par niveau et les succès en rapportent : une partie
 * plus ancienne convertit ses points et reçoit ceux de ses succès déjà
 * obtenus (sauf ceux d'un membre incarné, acquis avant le jeu)
 */
function migrerPoints(p: Partie): void {
  if (p.etat.unitePoints === POINTS_PAR_NIVEAU) return;
  const debut = p.historiqueCotes[0]?.date;
  const succes = (p.succes ?? []).filter(x => !(p.joueur.incarne && x.date === debut))
    .reduce((s, x) => s + (SUCCES.find(y => y.id === x.id)?.points ?? 0), 0);
  p.etat.points = (p.etat.points ?? 0) * POINTS_PAR_NIVEAU + succes;
  p.etat.unitePoints = POINTS_PAR_NIVEAU;
}

/** les créneaux renommés depuis : la sauvegarde reprend leurs nouveaux identifiants */
function migrerCreneaux(p: Partie): void {
  const maj = (ids: string[] | undefined) => ids && [...new Set(ids.map(id => ANCIENS_CRENEAUX[id] ?? id))];
  p.programme.creneaux = maj(p.programme.creneaux)!;
  for (const j of Object.values(p.programme.exceptions)) j.creneaux = maj(j.creneaux)!;
  for (const m of p.effectif) m.creneaux = maj(m.creneaux);
}

const CLE = "gabiste-simulateur:partie";

export function charger(): Partie | null {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return null;
    const p = JSON.parse(brut) as Partie;
    if (p.version !== 8) return null;
    p.historiqueCotes ??= [{ date: p.date, cotes: p.cotes }];
    migrerCreneaux(p);
    // les parties commencées avant les talents en reçoivent, tirés de leur graine
    p.etat.talents ??= tirerTalents(p.graine);
    migrerPoints(p);
    return completerCalendrier(p);
  } catch {
    return null;
  }
}

export function enregistrer(p: Partie): void {
  localStorage.setItem(CLE, JSON.stringify(p));
}

export function effacer(): void {
  localStorage.removeItem(CLE);
}

/** propose le fichier de sauvegarde au téléchargement */
export function exporter(p: Partie): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `gabiste-${p.joueur.nom}-${p.date}.json` });
  a.click();
  URL.revokeObjectURL(url);
}

export async function importer(fichier: File): Promise<Partie> {
  const p = JSON.parse(await fichier.text()) as Partie;
  if (p.version !== 8 || !p.etat || !p.calendrier) throw new Error("fichier de sauvegarde invalide");
  migrerCreneaux(p);
  p.etat.talents ??= tirerTalents(p.graine);
  migrerPoints(p);
  return completerCalendrier(p);
}
