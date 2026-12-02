/** Sauvegarde de la partie dans le navigateur (localStorage). */
import type { Partie } from "../moteur/partie.ts";

const CLE = "gabiste-simulateur:partie";

export function charger(): Partie | null {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return null;
    const p = JSON.parse(brut) as Partie;
    if (p.version !== 7) return null;
    p.historiqueCotes ??= [{ date: p.date, cotes: p.cotes }];
    return p;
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
  if (p.version !== 7 || !p.etat || !p.calendrier) throw new Error("fichier de sauvegarde invalide");
  return p;
}
