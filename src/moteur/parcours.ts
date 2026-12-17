/**
 * Le parcours du joueur : six thèmes, cinq paliers chacun. À chaque palier, l'icône
 * du badge change de matière (plastique, bronze, argent, or, plume
 * d'oie) et rapporte quelques points à placer. Les paliers se gagnent dans
 * l'ordre et ne se perdent pas. Tout se calcule d'après l'historique de la
 * partie ; les succès (succes.ts) sont rangés dans ces mêmes thèmes.
 */
export type ThemeParcours = "competiteur" | "chasseur" | "mental" | "bosseur" | "equipe" | "club";

export const MATIERES = ["plastique", "bronze", "argent", "or", "plume d'oie"] as const;
/** points à placer gagnés à chaque palier */
export const POINTS_PALIERS = [2, 3, 4, 5, 6] as const;

/** ce que les paliers regardent, sur toute la carrière */
export interface Carriere {
  tableaux: number;
  finales: number;
  tableauxGagnes: number;
  titres: number;
  /** victoires en tournoi avec moins de 50 %, puis moins de 25 % de chances */
  outsider: number;
  exploits: number;
  troisSets: number;
  /** matchs gagnés après avoir perdu le premier set */
  retours: number;
  /** sets gagnés au-delà de 15 points */
  prolongations: number;
  joursEntrainement: number;
  niveau: number;
  victoiresEquipe: number;
  moments: number;
  partenaires: number;
}

export interface Palier { libelle: string; cible: number; valeur: (c: Carriere) => number }
export interface Theme { id: ThemeParcours; nom: string; /** pour les petits graphiques */ court: string; icone: string; description: string; paliers: readonly Palier[] }

const palier = (libelle: string, cle: keyof Carriere, cible: number): Palier => ({ libelle, cible, valeur: c => c[cle] });

export const THEMES: readonly Theme[] = [
  { id: "competiteur", nom: "Compétiteur", court: "Compétiteur", icone: "🏆", description: "les tableaux, les finales et les titres", paliers: [
    palier("Jouer 3 tableaux", "tableaux", 3), palier("Jouer 12 tableaux", "tableaux", 12), palier("Atteindre 4 finales", "finales", 4),
    palier("Remporter 6 tableaux", "tableauxGagnes", 6), palier("Gagner 2 titres de champion", "titres", 2),
  ] },
  { id: "chasseur", nom: "Chasseur de têtes", court: "Chasseur", icone: "⚔️", description: "gagner quand on ne t'attend pas", paliers: [
    palier("Gagner 3 matchs de tournoi sans être favori", "outsider", 3), palier("Gagner 10 matchs sans être favori", "outsider", 10),
    palier("Réussir 2 exploits (moins de 25 % de chances)", "exploits", 2), palier("Gagner 30 matchs sans être favori", "outsider", 30), palier("Réussir 8 exploits", "exploits", 8),
  ] },
  { id: "mental", nom: "Mental d'acier", court: "Mental", icone: "🧊", description: "les matchs qui se gagnent à la tête", paliers: [
    palier("Gagner 3 matchs en trois sets", "troisSets", 3), palier("Gagner 10 sets au-delà de 15 points", "prolongations", 10),
    palier("Gagner 12 matchs après avoir perdu le premier set", "retours", 12), palier("Gagner 45 matchs en trois sets", "troisSets", 45), palier("Gagner 60 sets au-delà de 15 points", "prolongations", 60),
  ] },
  { id: "bosseur", nom: "Bosseur", court: "Bosseur", icone: "🏋️", description: "l'entraînement, semaine après semaine", paliers: [
    palier("S'entraîner 20 jours", "joursEntrainement", 20), palier("S'entraîner 80 jours", "joursEntrainement", 80), palier("Atteindre le niveau 8", "niveau", 8),
    palier("S'entraîner 250 jours", "joursEntrainement", 250), palier("Atteindre le niveau 20", "niveau", 20),
  ] },
  { id: "equipe", nom: "Esprit d'équipe", court: "Équipe", icone: "🛡️", description: "les interclubs et les tournois par équipes", paliers: [
    palier("Gagner 3 matchs en équipe", "victoiresEquipe", 3), palier("Gagner 10 matchs en équipe", "victoiresEquipe", 10), palier("Gagner 25 matchs en équipe", "victoiresEquipe", 25),
    palier("Gagner 60 matchs en équipe", "victoiresEquipe", 60), palier("Gagner 120 matchs en équipe", "victoiresEquipe", 120),
  ] },
  { id: "club", nom: "Vie du club", court: "Club", icone: "🍻", description: "les verres, les soirées, les amitiés", paliers: [
    palier("Partager 3 moments avec le club (verre, sortie, soirée)", "moments", 3), palier("Avoir 5 membres prêts à jouer avec toi", "partenaires", 5),
    palier("Partager 40 moments avec le club", "moments", 40), palier("Avoir 20 membres prêts à jouer avec toi", "partenaires", 20), palier("Partager 150 moments avec le club", "moments", 150),
  ] },
];

/** pour chaque thème, la date de chaque palier gagné (vide : gagné avant l'arrivée du parcours) */
export type Paliers = Partial<Record<ThemeParcours, string[]>>;

/** nombre de paliers atteints dans l'ordre, sans jamais redescendre sous ceux déjà gagnés */
export function niveauDuTheme(t: Theme, c: Carriere, acquis = 0): number {
  let n = acquis;
  while (n < t.paliers.length && t.paliers[n].valeur(c) >= t.paliers[n].cible) n++;
  return n;
}

/** les paliers gagnés depuis la dernière fois */
export function nouveauxPaliers(c: Carriere, paliers: Paliers): { theme: Theme; rang: number }[] {
  return THEMES.flatMap(theme => {
    const acquis = paliers[theme.id]?.length ?? 0;
    return Array.from({ length: niveauDuTheme(theme, c, acquis) - acquis }, (_, i) => ({ theme, rang: acquis + i }));
  });
}
