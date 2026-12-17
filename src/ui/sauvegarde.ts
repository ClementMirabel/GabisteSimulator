/** Sauvegarde de la partie dans le navigateur (localStorage). */
import { ANCIENS_CRENEAUX } from "../moteur/club.ts";
import { debutSaison } from "../moteur/calendrier.ts";
import { avancerParcours, completerCalendrier, tirerTalents, type Partie } from "../moteur/partie.ts";
import { COUT_POINT, POINTS_PAR_NIVEAU } from "../moteur/progression.ts";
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

/**
 * jusqu'à la 0.12.0, les soirées et stages acceptés une saison restaient acceptés la suivante : on ne
 * garde que ceux que le joueur a acceptés cette saison
 */
function migrerAgenda(p: Partie): void {
  if (!p.agenda || !(p.saison ?? 0)) return;
  const acceptes = new Set((p.messages ?? []).flatMap(m => (m.date >= debutSaison(p.saison) && m.reponse === "oui"
    && (m.action?.type === "evenement" || m.action?.type === "stage") ? [m.action.id] : [])));
  p.agenda = { evenements: p.agenda.evenements.filter(id => acceptes.has(id)), stages: p.agenda.stages.filter(id => acceptes.has(id)) };
}

const CLE = "gabiste-simulateur:partie";
/** la sauvegarde telle qu'elle était au dernier chargement réussi : de quoi revenir en arrière */
const CLE_SECOURS = "gabiste-simulateur:partie:secours";
/** version du format de sauvegarde */
export const VERSION_SAUVEGARDE = 8;

/** lit une sauvegarde brute et la met au format du jeu ; lève une erreur lisible si c'est impossible */
function lire(brut: string): Partie {
  const p = JSON.parse(brut) as Partie;
  if (!p || typeof p !== "object" || !p.etat || !p.calendrier) throw new Error("le fichier ne ressemble pas à une sauvegarde du jeu");
  if (p.version !== VERSION_SAUVEGARDE) throw new Error(`sauvegarde au format ${p.version ?? "inconnu"}, le jeu attend le format ${VERSION_SAUVEGARDE}`);
  p.historiqueCotes ??= [{ date: p.date, cotes: p.cotes }];
  migrerCreneaux(p);
  // les parties commencées avant les talents en reçoivent, tirés de leur graine
  p.etat.talents ??= tirerTalents(p.graine);
  migrerPoints(p);
  migrerAgenda(p);
  // les premiers paliers du parcours donnaient 2 à 6 points : tout se compte par 5, on arrondit au-dessus
  if (p.etat.points) p.etat.points = Math.ceil(p.etat.points / COUT_POINT) * COUT_POINT;
  // une partie d'avant le parcours : les paliers déjà mérités sont acquis
  return completerCalendrier(p.paliers ? p : avancerParcours(p));
}

/** le résultat du chargement : la partie, ou le problème rencontré et la sauvegarde brute (jamais effacée en silence) */
export interface Chargement {
  partie: Partie | null;
  probleme?: string;
  brut?: string;
}

export function chargerPartie(): Chargement {
  let brut: string | null = null;
  try {
    brut = localStorage.getItem(CLE);
    if (!brut) return { partie: null };
    const partie = lire(brut);
    // la copie de secours : la sauvegarde d'avant cette session (avant toute migration)
    try { localStorage.setItem(CLE_SECOURS, brut); } catch { /* pas de place : tant pis pour la copie */ }
    return { partie };
  } catch (e) {
    return { partie: null, probleme: (e as Error).message || String(e), ...(brut ? { brut } : {}) };
  }
}

/** la copie de secours, si elle se lit */
export function chargerSecours(): Partie | null {
  try {
    const brut = localStorage.getItem(CLE_SECOURS);
    return brut ? lire(brut) : null;
  } catch {
    return null;
  }
}

/** compatibilité : la partie, ou rien */
export const charger = (): Partie | null => chargerPartie().partie;

export function enregistrer(p: Partie): void {
  const texte = JSON.stringify(p);
  try {
    localStorage.setItem(CLE, texte);
  } catch {
    // plus de place : la copie de secours cède la sienne, puis on réessaie
    try {
      localStorage.removeItem(CLE_SECOURS);
      localStorage.setItem(CLE, texte);
    } catch {
      throw new Error("Le navigateur n'a plus de place pour enregistrer la partie : exporte-la (menu Exporter la partie) pour ne rien perdre.");
    }
  }
}

export function effacer(): void {
  localStorage.removeItem(CLE);
  localStorage.removeItem(CLE_SECOURS);
}

/** propose un texte au téléchargement */
function telecharger(texte: string, nom: string): void {
  const url = URL.createObjectURL(new Blob([texte], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  URL.revokeObjectURL(url);
}

/** la sauvegarde brute qui n'a pas pu être chargée, telle quelle */
export const telechargerBrut = (brut: string) => telecharger(brut, `gabiste-sauvegarde-brute-${new Date().toISOString().slice(0, 10)}.json`);

/** propose le fichier de sauvegarde au téléchargement */
export function exporter(p: Partie): void {
  telecharger(JSON.stringify(p), `gabiste-${p.joueur.nom}-${p.date}.json`);
}

export async function importer(fichier: File): Promise<Partie> {
  try {
    return lire(await fichier.text());
  } catch (e) {
    throw new Error(`fichier de sauvegarde invalide : ${(e as Error).message}`);
  }
}
