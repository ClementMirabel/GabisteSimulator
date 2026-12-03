/**
 * L'agenda du club, d'après les annonces du GAB (site du club, saison
 * 2025-2026 et début 2026-2027) :
 *  - pendant les vacances scolaires, pas d'entraînement encadré : du jeu
 *    libre sur les créneaux de son collectif ;
 *  - des créneaux annulés environ une fois par mois, surtout à la halle
 *    Clemenceau (manifestations de la mairie, événements du club), annoncés
 *    2 à 9 jours avant sur le groupe du club ;
 *  - les événements du club, pour rencontrer des joueurs d'autres créneaux :
 *    soirée d'intégration, Badloween, Bad'Noël, Blackminton, Invite ta
 *    copine, déplacement club, assemblée générale ;
 *  - les stages de la Toussaint et de l'hiver, du lundi au jeudi de 9 h à
 *    16 h : « progression » (jusqu'à D8) et « performance » (D8 et plus,
 *    avec Jordan), ouverts aux jeunes comme aux adultes.
 */
import { dateDeSaison, debutSaison, finSaison, jourSemaine, plusJours, vacancesScolaires } from "./calendrier.ts";
import { aleaDeCle } from "./club.ts";

export const enVacances = (date: string, saison: number) => vacancesScolaires(saison).some(v => date >= v.debut && date <= v.fin);

// ---------------------------------------------------------------- créneaux annulés

export interface Annulation {
  date: string;
  salle: string;
  /** "soir" : à partir de 18 h ; "journee" : toute la journée */
  plage: "soir" | "journee";
  raison: string;
  /** jour où le club l'annonce sur le groupe */
  annonce: string;
}

const RAISONS_MAIRIE = [
  "manifestation sportive organisée par la mairie", "cross des collèges", "organisation de service de la mairie",
  "fête du sport de la Ville", "séminaire de la direction des sports",
];

/** une douzaine d'annulations par saison, surtout à Clemenceau, plus nombreuses au printemps (tirées de la graine de la partie) */
const CACHE_ANNULATIONS = new Map<string, Annulation[]>();

export function annulationsDeLaSaison(graine: number, saison: number): Annulation[] {
  const cle = `${graine}|${saison}`;
  const deja = CACHE_ANNULATIONS.get(cle);
  if (deja) return deja;
  const res: Annulation[] = [];
  const debut = debutSaison(saison), fin = finSaison(saison);
  for (let d = plusJours(debut, 7); d <= fin; d = plusJours(d, 1)) {
    const js = jourSemaine(d);
    if (js === 0 || js === 6 || enVacances(d, saison)) continue;
    const mois = Number(d.slice(5, 7));
    const chance = (mois >= 3 && mois <= 6 ? 0.08 : 0.045);
    if (aleaDeCle(`${graine}|${d}|annulation`) >= chance) continue;
    const delai = 2 + Math.floor(aleaDeCle(`${graine}|${d}|annonce`) * 8);
    res.push({
      date: d, salle: aleaDeCle(`${graine}|${d}|salle`) < 0.8 ? "Halle Clemenceau" : "Centre Sportif Chorier Berriat",
      plage: aleaDeCle(`${graine}|${d}|plage`) < 0.7 ? "soir" : "journee",
      raison: RAISONS_MAIRIE[Math.floor(aleaDeCle(`${graine}|${d}|raison`) * RAISONS_MAIRIE.length)], annonce: plusJours(d, -delai),
    });
  }
  CACHE_ANNULATIONS.set(cle, res);
  return res;
}

// ---------------------------------------------------------------- événements du club

export interface EvenementClub {
  id: string;
  nom: string;
  date: string;
  /** dernier jour (week-end) */
  fin?: string;
  description: string;
  /** réservé aux femmes (Invite ta copine) */
  femmes?: boolean;
  /** la halle Clemenceau accueille l'événement : ses créneaux du soir sont annulés */
  occupeClemenceau?: boolean;
  /** membres rencontrés en moyenne */
  rencontres: number;
}

/** le jour de la semaine `js` le plus proche d'une date */
const jourProche = (iso: string, js: number) => { const d = (js - jourSemaine(iso) + 7) % 7; return plusJours(iso, d <= 3 ? d : d - 7); };

export function evenementsDeLaSaison(saison: number): EvenementClub[] {
  const le = (iso: string, js: number) => jourProche(dateDeSaison(iso, saison), js);
  const toussaint = vacancesScolaires(saison)[0];
  return [
    { id: "integration", nom: "Soirée d'intégration", date: le("2026-09-23", 3), description: "la soirée de rentrée pour accueillir les nouveaux adhérents", occupeClemenceau: true, rencontres: 8 },
    { id: "badloween", nom: "Badloween", date: jourProche(plusJours(toussaint.fin, -3), 4), description: "soirée costumée, jeux et matchs mélangés, loisirs et compétiteurs", occupeClemenceau: true, rencontres: 7 },
    { id: "badnoel", nom: "Bad'Noël", date: le("2026-12-17", 4), description: "soirée de Noël, tous les collectifs et tous les âges mélangés", occupeClemenceau: true, rencontres: 8 },
    { id: "blackminton", nom: "Blackminton", date: le("2027-01-28", 4), description: "badminton dans le noir, lumière noire et volants fluo", occupeClemenceau: true, rencontres: 6 },
    { id: "copine", nom: "Invite ta copine", date: le("2027-04-14", 3), description: "soirée 100 % féminine : chaque adhérente invite une amie à découvrir le bad", femmes: true, occupeClemenceau: true, rencontres: 5 },
    { id: "deplacement", nom: "Week-end déplacement club", date: le("2027-05-15", 6), fin: plusJours(le("2027-05-15", 6), 1), description: "un tournoi proche où le club vient en nombre, avec un gîte loué pour le week-end", rencontres: 10 },
    { id: "ag", nom: "Assemblée générale", date: le("2027-06-10", 4), description: "bilan de la saison, et un verre pour finir", rencontres: 4 },
  ].filter(e => e.date >= debutSaison(saison) && e.date <= finSaison(saison));
}

/** le week-end déplacement club est annoncé plus tôt : il faut avoir le temps de s'inscrire au tournoi */
export const ANNONCE_EVENEMENT = 10;
export const ANNONCE_DEPLACEMENT = 40;
/** le boost de motivation du week-end club, sur le tournoi commun, en points de cote */
export const BOOST_DEPLACEMENT = 20;

/** affinité gagnée avec chaque membre rencontré lors d'un événement */
export const GAIN_EVENEMENT = 7;
/** affinité de départ avec un membre qu'on ne connaissait pas encore */
export const AFFINITE_NOUVELLE_RENCONTRE = 18;

// ---------------------------------------------------------------- stages

export interface Stage {
  id: string;
  nom: string;
  /** lundi */
  debut: string;
  /** jeudi */
  fin: string;
  niveau: "progression" | "performance";
  entraineur: string;
}

/** les stages de la Toussaint et de l'hiver : la deuxième semaine des vacances, du lundi au jeudi */
export function stagesDeLaSaison(saison: number): Stage[] {
  return vacancesScolaires(saison).filter(v => v.nom !== "printemps").flatMap(v => {
    const lundi = jourProche(plusJours(v.debut, 9), 1);
    return [
      { id: `stage-${v.nom}-progression`, nom: `Stage progression des vacances de ${v.nom === "hiver" ? "février" : "la Toussaint"}`, debut: lundi, fin: plusJours(lundi, 3), niveau: "progression" as const, entraineur: "Maud WICHER" },
      { id: `stage-${v.nom}-performance`, nom: `Stage performance des vacances de ${v.nom === "hiver" ? "février" : "la Toussaint"}`, debut: lundi, fin: plusJours(lundi, 3), niveau: "performance" as const, entraineur: "Jordan THIRIET" },
    ];
  });
}
