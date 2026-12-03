/** Sauvegarde de la partie dans le navigateur (localStorage). */
import { ANCIENS_CRENEAUX } from "../moteur/club.ts";
import { completerCalendrier, tirerTalents, type Partie } from "../moteur/partie.ts";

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
  return completerCalendrier(p);
}
