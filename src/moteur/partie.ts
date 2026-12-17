/**
 * Une partie : l'état complet d'une carrière (sauvegardable en JSON) et les
 * actions du joueur, semaine par semaine.
 *
 * - Programme : une semaine type (créneaux du club, séances perso), et des
 *   exceptions pour certains jours.
 * - Tournois : les inscriptions ouvrent 3 mois avant et ferment 10 jours
 *   avant ; les gros tournois affichent complet avant la clôture. On s'inscrit
 *   par discipline, un tableau par jour : simple ou mixte le samedi et double
 *   le dimanche si le tournoi propose les trois disciplines, double le samedi
 *   et mixte le dimanche s'il ne propose que celles-là. On peut jouer le
 *   samedi à un tournoi et le dimanche à un autre.
 * - Tirage : la semaine du tournoi, l'organisateur range les inscrits par cote
 *   et forme des tableaux de niveau ; le joueur connaît son tableau et sa
 *   place de tête de série dès le lundi.
 * - Semaine : entraînements jour par jour, tableaux du week-end, mise à jour
 *   des cotes dans la nuit du mercredi au jeudi (règlement 03.06 § 2.3).
 *
 * Toutes les fonctions sont pures : elles renvoient une nouvelle partie.
 */
import type { Attributs } from "./attributs.ts";
import {
  DEBUT_SAISON, GRENOBLE, distanceKm, clotureInscriptions, dateDeSaison, dateDuTableau, debutSaison, samediProche, enTreve, finSaison, genererCalendrier, jourSemaine, libelleSaison, libelleTournoi, ouvertureInscriptions,
  peutSInscrire, plusJours, type Tournoi,
} from "./calendrier.ts";
import { rangClassement, type Classement } from "./classements.ts";
import {
  CRENEAUX_GAB, MAX_CRENEAUX_ENCADRES, chevauchent, OBJECTIFS_CLUB, aleaDeCle, creneauxAccessibles, seanceDuCreneauLe, type Creneau, type Genre, type ProfilAcces,
} from "./club.ts";
import { ajusterCotes, pointsMatchDouble, pointsMatchSimple, type Cotes } from "./cote.ts";
import { ETAT_FORME_REPOS, ajouterCharge, avancerJour as avancerJourForme, chargeSeance, lireForme, type LectureForme } from "./forme.ts";
import {
  FORMATS_EQUIPE, MATCHS_PAR_RENCONTRE, rencontresParJour, surDeuxJours, composerAuto, compositionConforme, equipeAdverse as equipeAdverseEquipes, equipeReelle, erreurComposition, genresManquants, simulerTournoiEquipes,
  type BilanTournoiEquipes, type Composition, type EquipeTournoi, type FormatEquipe, type MatchEquipe, type RencontreTournoiEquipes,
} from "./equipes.ts";
import { creerHasard, entier, gaussienne, type Hasard } from "./hasard.ts";
import { DISCIPLINES, POIDS_DISCIPLINES, classementDeCote, coteDeNote, formeDeReference, niveauJoueur, noteDiscipline, probaVictoire, type Discipline } from "./niveau.ts";
import { ECART_TALENT, POINTS_PAR_NIVEAU, avancerJourJoueur, nouveauJoueur, placerPoint, type EtatJoueur } from "./progression.ts";
import { complementarite, styleDeNom, styleProche, talentsDuStyle, type StyleJeu } from "./styles.ts";
import { MOTIVATION, MOTIVATION_BASSE, MOTIVATION_DEPART, MOTIVATION_HABITUELLE, MOTIVATION_HAUTE, RETOUR_PAR_JOUR, SEUIL_ROUTINE, borneMotivation, effetMatch, multiplicateurXp } from "./motivation.ts";
import { chargeDe, type SeanceProgrammee } from "./seances.ts";
import { CALENDRIER_REGIONAL, CHAMPIONNATS, CIRCUITS_JEUNES_ISERE, DONNEES_CLUB } from "./donnees.ts";
import { attraitDuClub, coordonneesDuLieu, departementsAutourDe, enAura, lieuDuClub, lieuDuTournoi } from "./geographie.ts";
export { coordonneesDuLieu, lieuDuClub } from "./geographie.ts";
import { amisDans, amisRegionaux, cerclesDuClub, grapheDuClub } from "./reseau.ts";
import { classementPartiel, classementsLigue, codeGab, ligueInitiale, ligueSuivante, numeroGab, rangCommun, resultatsReels, type EquipeLigue, type LigneLigue } from "./ligue.ts";
import { avecBonus, chancesActuelles, effortMoyen, jouerEtape, matchFini, pointsJoues, type MatchEnCours } from "./match.ts";
import { PROFILS_REGIONAUX, adulteOuPresque, affiniteDePartenaire, enRetrait, meilleursJeunes, profilRegional, reservoirAvecLeClub, reservoirJeunes, type CategorieJeune, type ProfilRegional } from "./regional.ts";
import {
  ENTRAINEUR, FIL_ENTRAINEUR, GROUPE_CLUB, REPONSES_VERRE_NON, REPONSES_VERRE_OUI, TEXTES_RETOUR, TEXTE_PROPOSITION_VERRE,
  annonceGroupe, choisirReponse, demandeRetour, heureApres, marquerLus, messageAbsences, messageConvocation, messageDuJoueur, messageEntraineur,
  messageConnaissance, messageInvitationVerre, messageSortieEntreAmis, messageVerreApresIC, messagePartenaire, messagePlan, messageSortie, messagesBienvenue, messageTitreGroupe, reponseDe, type Message,
  PRESIDENT, messageFinaleJeunes, messageSondagePresence, messagePropositionDeplacement, messageRefusTournoi, messageRefusDiscipline, messageRefusCercle, messageAnnulation, messageEvenement, messageStage, messagePlanningJeunes, messageRenfort, messagePropositionTournoi,
  messageInvitationCreneau, reponseInvitationCreneau, texteDemandeCreneaux, reponseDemandeCreneaux,
  filEquipe, messagesAbsenceIC, messageMotivation, messageRefusPartenaire, messageVoyage, messageBlessure, messageComposition, messageDepannage, messageInvitationEquipe, messageCapitanat, messageNouvelleSaison, messageDatesSaison, messageRetourBlessure, messageSelection, messageSoutienEntraineur, messageSoutienPartenaire,
  prenomDe,
  DIRECTEUR_SPORTIF,
} from "./messages.ts";
import {
  DEPANNAGES_SOUTIEN, MINIMUM_PAR_GENRE, SELECTION_INITIALE, SEMAINES_TRIMESTRE, auDessusDesTitulaires, entraineurSoutient, equipeAuDessus, niveauProche, partenaireSoutien, titulairesVises,
  type SuiviSelection, type VoieSelection,
} from "./selection.ts";
import {
  CHANCE_THEME_SOUHAITE, FENETRE_DEMANDES, SUIVI_INITIAL, chancesChangement, raisonRefus, donnerRetour, effetConfiance, eroder, gainRetour, noterSeance, peutDemanderPlan, proposerPlan, tauxPresence, themePourProgresser,
  type PlanEntrainement, type SuiviEntraineur,
} from "./entraineur.ts";
import {
  GAIN_SORTIE, GAIN_VERRE, GROUPES, VIE_INITIALE, invitationVerre, membresDuGroupe, participantsSortie, sortieProposee, venusAuVerre,
  type VieSociale,
} from "./social.ts";
import { NOMBRE_EQUIPES, ajusterEquipes, classementsMembre, completerEquipesDepartementales, renouvelerEffectif, completerPartenairesHabituels, effectifReel, evoluerEffectif, valeurIC, type MembreClub } from "./effectif.ts";
import {
  CHANCE_PARTENAIRE_AU_CHOIX, SEUIL_PARTENAIRE, SYNERGIE_AU_CHOIX, affecterCreneaux, alignerCreneauxSurCercles, seuilPartenaireAvec, estomper, gainSelonGeneration, journeeEnPaire, presentsAuCreneau, renforcer, rencontresDeSeance, synergie,
  type Relations,
} from "./relations.ts";
import { SUCCES, effetDuMatch, nomDuSucces, succesDebloques, versMatchDuJoueur, type MatchDuJoueur, type Succes, type VieAuClub } from "./succes.ts";
import { ATTRIBUTS, attributsUniformes, INFOS_ATTRIBUTS, type Attribut } from "./attributs.ts";
import { blessuresDesMembres, estBlesseLe, membresBlessesLe, risqueDuJour, tirerBlessure, type Blessure, type BlessureMembre } from "./blessures.ts";
import { COMPTEUR_VIDE, compterRencontre, equipesQueBruleraitUneRencontre, motifInterdit, niveauDivision, valeurEquipe, valeurReglementaire, type CompteurIC } from "./reglement.ts";
import {
  ANNONCE_DEPLACEMENT, ANNONCE_EVENEMENT, BOOST_DEPLACEMENT, AFFINITE_NOUVELLE_RENCONTRE, GAIN_EVENEMENT, annulationsDeLaSaison, enVacances, evenementsDeLaSaison, stagesDeLaSaison, type Stage,
} from "./agenda.ts";
import { EXPERIENCE_DE_DEPART, effetStress, pressionDuTour, pressionInterclubs, ressentiPression } from "./stress.ts";
import { volantsDeMatchSauves } from "./recit.ts";
import { ATOUTS, MATIERES, THEMES, choixARegler, nouveauxPaliers, type Atout, type Atouts, type Carriere, type Paliers } from "./parcours.ts";
import { statsDuMoment, type StatsDuMoment } from "./statsdumoment.ts";
import { avantagePointsCles, confianceDuMatch, sangFroidRenforce } from "./mental.ts";
import { CURSEURS_PLAN, EFFORTS, PLAN_NEUTRE, SEUILS_REPERAGE, attributsConnus, bonusPlan, cibleDuPlan, coacher, conseilDuBanc, effortDuPlan, ficheAdversaire, habitudeDe, habitudesPrises, reactionAdverse, sensationDuPlan, visionDe, type Habitudes, type PlanDeJeu, type Reperage } from "./coaching.ts";
import { QUALIFIES_FINALE, pointsDesConcurrents, rangAuCircuit } from "./circuitJeunes.ts";
import { ageDeDepart, attributsDuProfil, enPartiels, parametresDuJoueur, periodesPartiels, type Profil } from "./profils.ts";
import {
  CODES_IC, ID_JOUEUR, alignerComposition, bilanInterclubs, erreurCompositionIC, suiteDuCalendrier, type CompositionIC, composer, composerPourGagner, pointsDuMatch, sansMutesEnTrop, tempsDeJeuDansLaPoule, genererInterclubs, jouerRencontres, nomEquipe, type Aligne, type MatchIC, type BilanEquipeIC, type CodeMatch, type CodeMatchIC, type Interclubs,
  type PouleIC, type RencontreIC, weekendsInterclubsRegionaux,
  classementPoule as classementPouleIC,
  bonusPaire,
} from "./interclubs.ts";
import { DEPARTEMENTS_AURA, INTENSITE_MATCH, SECONDES_PAR_POINT, TAILLES_SOIREE, composerTableau, facteurRecuperation, genererInscrit, simulerTableau, type ConfigTableau, type Inscrit, type JoueurInscrit, type MatchJoue, type ResultatTournoi } from "./tournoi.ts";

/** le programme d'un jour précis, qui remplace la semaine type ce jour-là */
export interface JourProgramme {
  creneaux: string[];
  perso: SeanceProgrammee[];
}

export interface Programme {
  /** semaine type : créneaux du club suivis (identifiants de CRENEAUX_GAB), s'ils sont accessibles */
  creneaux: string[];
  /** semaine type : séances perso par jour de la semaine (0 = dimanche … 6 = samedi), placées entre le midi et le soir */
  perso: Partial<Record<number, SeanceProgrammee[]>>;
  /** jours réglés à part (AAAA-MM-JJ) */
  exceptions: Record<string, JourProgramme>;
}

export interface Partenaire {
  nom: string;
  cote: number;
  niveau: number;
  /** membre du club, absent pour un partenaire trouvé « au choix » */
  id?: string;
  /** synergie de la paire, en points de cote */
  synergie?: number;
}

/** partenaire demandé à l'inscription : un membre du club, ou « au choix » (recherche de partenaire) */
export type ChoixPartenaire = string;

/** un partenaire de tournoi qui joue dans un autre club : on le retrouve en tournoi, jamais au club ni en interclubs */
export interface PartenaireExterieur {
  id: string;
  nom: string;
  genre: Genre;
  club: string;
  cotes: Cotes;
  niveau: Cotes;
  /** la discipline où vous jouez ensemble */
  tableau: "double" | "mixte";
}

/** un partenaire d'un autre club est déjà pris un week-end sur deux environ (inscrit ailleurs, pas venu) */
export const CHANCE_EXTERIEUR_LIBRE = 0.55;
export const AU_CHOIX = "choix";

/** tirage d'un tableau, connu la semaine du tournoi */
export interface Tirage {
  /** nom du tableau (séries de ses inscrits), par exemple « Simple R6/D7 » */
  nom: string;
  teteDeSerie: number;
  inscrits: number;
  /** numéro du tableau (1 = le plus fort) et nombre de tableaux de la discipline */
  numero: number;
  nombreTableaux: number;
  adversaires: Inscrit[];
  partenaire?: Partenaire;
}

/**
 * statut d'une inscription dans une discipline : envoyée, puis validée par
 * l'organisateur ; en liste d'attente si le tableau était complet, puis
 * retenue ou non à la clôture
 */
export type StatutInscription = "envoyee" | "validee" | "attente" | "recherche" | "refusee";

export interface Inscription {
  tournoiId: string;
  /** disciplines choisies (2 au plus, un tableau par jour) */
  disciplines: Discipline[];
  /** date d'envoi de l'inscription */
  envoyee: string;
  statuts: Partial<Record<Discipline, StatutInscription>>;
  /** partenaire demandé en double et en mixte : identifiant d'un membre, ou « choix » */
  partenaires?: Partial<Record<Discipline, ChoixPartenaire>>;
  /** date de validation (ou de refus) par discipline */
  traitee?: Partial<Record<Discipline, string>>;
  tirages?: Partial<Record<Discipline, Tirage>>;
  /** l'entraîneur l'accompagne et le coache sur place (planning des gros tournois jeunes) */
  coach?: boolean;
}

/** une équipe inscrite à un tournoi par équipes */
export interface InscriptionEquipe {
  tournoiId: string;
  /** « joueur » quand il a monté l'équipe, sinon l'identifiant du membre capitaine */
  capitaine: string;
  /** les membres de l'équipe (sans le joueur) */
  coequipiers: string[];
  envoyee: string;
  /** composition choisie par le joueur quand il est capitaine (identifiants ; « joueur » pour lui) */
  composition?: Composition;
}

/** délai de validation d'une inscription par l'organisateur, en jours */
const DELAI_VALIDATION = 3;
/** chance d'être repêché sur liste d'attente à la clôture (désistements) */
const CHANCE_LISTE_ATTENTE = 0.35;

/** disciplines où le joueur est bien inscrit (validé ou en cours de validation) */
export const disciplinesRetenues = (ins: Inscription): Discipline[] =>
  ins.disciplines.filter(d => ["validee", "envoyee"].includes(ins.statuts?.[d] ?? "validee"));

export interface ResultatTableau {
  /** jour où le tableau s'est joué */
  date: string;
  tournoi: string;
  tableau: string;
  discipline: Discipline;
  teteDeSerie: number;
  inscrits: number;
  numeroTableau: number;
  nombreTableaux: number;
  stade: string;
  victoires: number;
  defaites: number;
  points: number;
  matchs: { tour: string; adversaires: string; cotesAdverses: number[]; victoire: boolean; score: string; forme: number; points: number; chances?: number }[];
  /** ce que les résultats ont apporté au joueur (exploits, sets décisifs) */
  effets?: string[];
  /** une rencontre d'interclubs (et non un tableau de tournoi) */
  interclubs?: boolean;
  /** titre gagné : « Champion départemental vétérans de simple » (première série d'un championnat) */
  titre?: string;
  /** tournoi par équipes : les lignes d'une même journée (une par discipline) partagent ce groupe */
  groupe?: string;
  /** tournoi par équipes, sur la première ligne du groupe : les rencontres de l'équipe, match par match */
  rencontres?: RencontreAffichee[];
}

/** une rencontre d'un tournoi par équipes telle qu'on la raconte */
export interface RencontreAffichee {
  tour: string;
  adversaire: string;
  score: [number, number];
  victoire: boolean;
  matchs: { libelle: string; nous: string; eux: string; score: string; victoire: boolean; moi: boolean }[];
}

/** les tableaux de tournoi, sans les rencontres d'interclubs */
export const tableauxDeTournoi = (resultats: readonly ResultatTableau[]) => resultats.filter(r => !r.interclubs);

/**
 * journée de tournoi en cours : le tableau est simulé le matin, puis révélé
 * match par match à mesure que le joueur joue ses matchs
 */
export interface JourneeTournoi {
  date: string;
  tournoiId: string;
  discipline: Discipline;
  tirage: Tirage;
  resultat: ResultatTournoi;
  /** nombre de matchs du tableau déjà joués (dans l'ordre de `resultat.matchs`) */
  revele: number;
  /** de quoi rejouer le tableau à l'identique (plan de match) : état du hasard, configuration, joueur */
  rejeu?: { hasard: number; cfg: ConfigTableau; joueur: JoueurInscrit };
  /** le match du joueur en train de se jouer, et le dernier qu'il a joué point par point */
  matchEnCours?: MatchEnCours;
  dernierMatch?: MatchEnCours;
}

/**
 * journée d'un tournoi par équipes : les équipes sont tirées le matin, puis la
 * journée se rejoue à l'identique jusqu'à la rencontre suivante, avec la
 * composition choisie pour chacune
 */
export interface JourneeEquipes {
  date: string;
  tournoiId: string;
  /** état du hasard une fois les équipes formées : la journée se rejoue à partir de lui */
  hasard: number;
  equipes: EquipeTournoi[];
  /** composition choisie pour chacune des rencontres déjà jouées (null : celle de la journée) */
  compositions: (Composition | null)[];
  /** rencontres de l'équipe du joueur déjà jouées */
  revele: number;
  /** jour du tournoi en cours : 0 les poules, 1 le tableau final du lendemain */
  jour?: 0 | 1;
  /** la rencontre en cours : nombre de ses matchs déjà joués (absent : elle n'a pas commencé) */
  matchsReveles?: number;
  /** les matchs que le joueur a joués point par point (« rencontre|code ») : ses sets, et l'énergie mise */
  matchsJoues?: Record<string, { sets: [number, number][]; effort: number }>;
  /** le match du joueur en train de se jouer, et le dernier qu'il a joué point par point (« rencontre|code ») */
  matchEnCours?: MatchEnCours;
  dernierMatch?: MatchEnCours & { cle: string };
}

/** une journée de compétition est en cours (tournoi, interclubs, tournoi par équipes) : le temps ne file pas */
export const enJournee = (p: Partie): boolean => !!(p.journee || p.journeeIC || p.journeeEquipes);

/** journée d'interclubs du joueur : simulée le matin, dévoilée match par match */
export interface JourneeIC {
  date: string;
  /** équipe du club dans laquelle le joueur joue ce jour-là (la sienne, ou celle qu'il dépanne) */
  equipe?: number;
  /** interclubs après les rencontres du jour, points de cote gagnés, état du hasard ensuite */
  interclubs: Interclubs;
  points: [string, Partial<Cotes>][];
  hasard: number;
  /** rencontres jouées ce jour-là, par équipe du club */
  jouees: { equipe: number; rencontre: string }[];
  /** matchs des rencontres de l'équipe du joueur, dans l'ordre où ils se jouent */
  ordre: { rencontre: string; code: CodeMatchIC; joueur: boolean }[];
  /** nombre de matchs déjà dévoilés */
  revele: number;
  /** le match du joueur en train de se jouer, et le dernier qu'il a joué point par point */
  matchEnCours?: MatchEnCoursIC;
  dernierMatch?: MatchEnCours;
  /** ce que ses matchs déjà joués lui ont coûté : minutes, et énergie mise (1 : normal) */
  depenses?: { minutes: number; effort: number }[];
}

export type TypeEvenement = "entrainement" | "tournoi" | "tirage" | "inscription" | "interclubs" | "succes" | "progres" | "relation" | "classement" | "objectif" | "creneau" | "saison" | "info" | "blessure";

export interface Evenement {
  date: string;
  type: TypeEvenement;
  texte: string;
}

export interface Partie {
  version: 8;
  /** saison en cours : 0 pour 2026-2027, puis une de plus chaque année */
  saison?: number;
  /** bilans d'interclubs des saisons passées */
  palmares?: (BilanEquipeIC & { saison: number })[];
  /** graine de la partie : thèmes et qualité des séances du club */
  graine: number;
  joueur: { nom: string; genre: Genre; profil?: Profil; age?: number; /** style de jeu choisi à la création (points forts et faible) */ style?: StyleJeu; /** un membre réel du club, incarné */ incarne?: boolean; mute?: boolean };
  /** jour courant (le matin) */
  date: string;
  etat: EtatJoueur;
  cotes: Cotes;
  classements: Record<Discipline, Classement>;
  /** points gagnés depuis la dernière mise à jour du classement, appliqués dans la nuit du mercredi au jeudi */
  pointsEnAttente: Cotes;
  /** cotes à chaque mise à jour du classement (journal de suivi) */
  historiqueCotes: { date: string; cotes: Cotes }[];
  /** forme, condition et fatigue de chaque matin, et charge de la journée */
  historiqueForme?: PointForme[];
  /** matchs de la carrière vus du joueur (pour les succès) et succès débloqués */
  historiqueMatchs?: MatchDuJoueur[];
  succes?: { id: string; date: string }[];
  /** paliers gagnés dans chaque thème du parcours (absent : une partie d'avant le parcours) */
  paliers?: Paliers;
  /** rang de chaque talent choisi aux paliers du parcours */
  atouts?: Atouts;
  /** ce que le joueur sait de ses adversaires (par nom) */
  reperage?: Record<string, Reperage>;
  /** motivation du joueur (0-100) : voir motivation.ts */
  motivation?: number;
  /** le dernier plan de jeu suivi : proposé par défaut au match suivant */
  planDeJeu?: PlanDeJeu;
  /** matchs joués dans la saison, par discipline (insuffisance de matchs) */
  matchsSaison: Record<Discipline, number>;
  equipe: number | null;
  /** équipe d'interclubs dont le joueur est capitaine (il fait les compositions) */
  capitanat?: number | null;
  /** compositions fixées par le joueur capitaine, par rencontre */
  compositionsIC?: Record<string, CompositionIC>;
  /** équipe du joueur au début de la saison (pour voir s'il y stagne) */
  equipeDebutSaison?: number | null;
  /** attributs au début de la saison, pour mesurer la progression */
  attributsDebutSaison: Attributs;
  programme: Programme;
  calendrier: Tournoi[];
  inscriptions: Inscription[];
  /** équipes du joueur aux tournois par équipes (capitaine : le joueur, ou l'ami qui l'a invité) */
  equipesTournoi?: InscriptionEquipe[];
  resultats: ResultatTableau[];
  objectifsAtteints: string[];
  journal: Evenement[];
  /** état du générateur aléatoire */
  hasard: number;
  /** journée de tournoi en cours, à jouer avant de continuer */
  journee: JourneeTournoi | null;
  /** membres du club (noms fictifs, niveaux réels) et interclubs simulés */
  effectif: MembreClub[];
  interclubs: Interclubs;
  /** affinité avec les membres du club */
  relations: Relations;
  /**
   * partenaires de tournoi d'autres clubs (membre incarné : ses partenaires habituels dans la base régionale) ;
   * leur affinité vit dans `relations`, sous leur identifiant « ext-… »
   */
  exterieurs?: PartenaireExterieur[];
  /** téléphone : mails, SMS et WhatsApp reçus */
  messages?: Message[];
  /** relation avec l'entraîneur (confiance, présence) */
  entraineur?: SuiviEntraineur;
  /** groupes rejoints, verres et sorties */
  social?: VieSociale;
  /** progression vers l'équipe d'interclubs du dessus */
  selection?: SuiviSelection;
  /** journée d'interclubs en cours, à jouer avant de continuer */
  journeeIC?: JourneeIC | null;
  journeeEquipes?: JourneeEquipes | null;
  /** blessure en cours du joueur */
  blessure?: Blessure | null;
  /** blessures des membres de la saison, tirées à l'avance */
  blessuresMembres?: BlessureMembre[];
  /** dépannage accepté dans l'équipe du dessus, pour une date */
  depannage?: { date: string; equipe: number; renfort?: boolean } | null;
  /** séances encadrées attribuées par les entraîneurs (au plus MAX_CRENEAUX_ENCADRES) */
  creneauxAttribues?: string[];
  /** cercles d'amis du club (identifiants de membres ; ID_JOUEUR quand le joueur en fait partie), recalculés chaque saison */
  cercles?: string[][];
  /** créneaux déjà proposés par un entraîneur (une invitation par créneau) */
  creneauxProposes?: string[];
  /** demandes de changement de créneaux adressées au directeur sportif */
  demandesCreneaux?: DemandeCreneaux[];
  /** rencontres et journées d'interclubs jouées par équipe cette saison (joueurs brûlés) */
  compteurIC?: CompteurIC;
  /** matchs d'interclubs joués depuis l'arrivée au club (expérience) */
  matchsIC?: number;
  /** événements du club et stages auxquels le joueur s'est inscrit (identifiants) */
  agenda?: { evenements: string[]; stages: string[] };
  /** points aux circuits jeunes de la saison (départemental, régional) */
  circuitsJeunes?: Partial<Record<"TDJ" | "TRJ", number>>;
  /** les titres de champion, du plus ancien au plus récent */
  titres?: { nom: string; date: string; saison: number }[];
  /** date du dernier planning de gros tournois proposé par l'entraîneur */
  planningJeunes?: string;
  /** finale du circuit départemental jeunes : qualification proposée (saison) */
  finaleJeunes?: number;
  terminee: boolean;
}

/** une demande de changement de créneaux : réponse le lendemain, effet le lundi suivant */
export interface DemandeCreneaux {
  date: string;
  creneaux: string[];
  reponse?: "acceptee" | "refusee";
  /** lundi où le changement prend effet (demande acceptée) */
  effet?: string;
  appliquee?: boolean;
}

/** état physique d'un matin et charge (UA) de la journée */
export interface PointForme {
  date: string;
  forme: number;
  condition: number;
  fatigue: number;
  charge: number;
  /** tableau de tournoi joué (ou prévu) ce jour-là */
  tournoi?: string;
}

export interface OptionsPartie {
  nom: string;
  genre: Genre;
  attributs: Attributs;
  /** profil de départ : potentiel, vitesse de progression, âge ; sans profil, les réglages communs */
  profil?: Profil;
  /** style de jeu : ses points forts et son point faible ; sans style, des talents tirés de la graine */
  style?: StyleJeu;
}

const zeros = (): Cotes => ({ simple: 0, double: 0, mixte: 0 });
export const NOMS_DISCIPLINES: Record<Discipline, string> = { simple: "simple", double: "double", mixte: "mixte" };
const capitale = (s: string) => s[0].toUpperCase() + s.slice(1);

const classementsDe = (cotes: Cotes, genre: Genre): Record<Discipline, Classement> =>
  Object.fromEntries(DISCIPLINES.map(d => [d, classementDeCote(cotes[d], genre, d)])) as Record<Discipline, Classement>;

const meilleurDe = (c: Record<Discipline, Classement>): Classement =>
  DISCIPLINES.map(d => c[d]).reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a));
export const meilleurClassement = (p: Partie): Classement => meilleurDe(p.classements);

export const profilAcces = (p: Partie): ProfilAcces =>
  ({ meilleurClassement: meilleurClassement(p), genre: p.joueur.genre, equipe: p.equipe, jeune: p.joueur.profil === "jeune" && (p.joueur.age ?? 0) < 19 });

export const lectureForme = (p: Partie): LectureForme => lireForme(p.etat.forme);

// ---------------------------------------------------------------- créneaux attribués

/** séances encadrées attribuées au joueur (anciennes sauvegardes : celles de sa semaine type) */
export const creneauxAttribues = (p: Partie): string[] =>
  p.creneauxAttribues ?? p.programme.creneaux.filter(id => CRENEAUX_GAB.find(c => c.id === id)?.seance === "club-dirige").slice(0, MAX_CRENEAUX_ENCADRES);

/** séances encadrées ouvertes au niveau du joueur, attribuées ou non */
export const creneauxOuverts = (p: Partie): Creneau[] => creneauxAccessibles(profilAcces(p)).filter(c => c.seance === "club-dirige");

/** créneaux que le joueur peut suivre : ses séances encadrées attribuées, et le jeu libre */
export const creneauxDisponibles = (p: Partie): Creneau[] => {
  const attribues = creneauxAttribues(p);
  return creneauxAccessibles(profilAcces(p)).filter(c => c.seance === "jeu-libre" || attribues.includes(c.id));
};

/** un créneau du club a-t-il lieu ce jour-là ? (salle prise par la mairie, ou par un événement du club) */
export function creneauTenuLe(p: Partie, c: Creneau, date: string): boolean {
  const saison = p.saison ?? 0;
  // le jeu libre du midi n'a pas lieu pendant les vacances scolaires
  if (c.id.startsWith("midi-") && enVacances(date, saison)) return false;
  const soir = c.debut >= "17:00";
  if (annulationsDeLaSaison(p.graine, saison).some(a => a.date === date && a.salle === c.salle && (a.plage === "journee" || soir))) return false;
  return !(soir && c.salle === "Halle Clemenceau" && evenementsDe(p).some(e => e.date === date && e.occupeClemenceau));
}

/** le stage auquel le joueur participe ce jour-là */
export const stageDuJour = (p: Partie, date: string): Stage | undefined =>
  stagesDeLaSaison(p.saison ?? 0).find(st => (p.agenda?.stages ?? []).includes(st.id) && date >= st.debut && date <= st.fin);

/** l'invitation d'un entraîneur à laquelle le joueur doit répondre avant de continuer */
export const invitationEnAttente = (p: Partie): Message | undefined =>
  (p.messages ?? []).find(m => m.action?.type === "creneau" && !m.reponse);

/** une demande de changement de créneaux pas encore réglée (sans réponse, ou acceptée et pas encore appliquée) */
export const demandeEnCours = (p: Partie): DemandeCreneaux | undefined =>
  (p.demandesCreneaux ?? []).find(d => !d.reponse || (d.reponse === "acceptee" && !d.appliquee));

const creneauDe = (id: string) => CRENEAUX_GAB.find(c => c.id === id)!;

/** attribue un créneau (à la place d'un autre) : la semaine type suit dès la semaine à venir */
function attribuerCreneau(p: Partie, id: string, remplace?: string): Partie {
  // un créneau à la même heure qu'un autre le remplace d'office (on ne peut pas être à deux entraînements à la fois)
  remplace ??= creneauxAttribues(p).find(x => x !== id && chevauchent(creneauDe(x), creneauDe(id)));
  const attribues = [...creneauxAttribues(p).filter(x => x !== remplace && x !== id && !chevauchent(creneauDe(x), creneauDe(id))), id];
  if (attribues.length > MAX_CRENEAUX_ENCADRES) throw new Error(`Pas plus de ${MAX_CRENEAUX_ENCADRES} créneaux encadrés.`);
  const c = creneauDe(id);
  return {
    ...p, creneauxAttribues: attribues,
    programme: { ...p.programme, creneaux: [...p.programme.creneaux.filter(x => x !== remplace && x !== id), id] },
    journal: [...p.journal, {
      date: p.date, type: "info",
      texte: `Nouveau créneau : ${c.nom} (${c.debut}-${c.fin}, avec ${c.entraineur!.split(" ")[0]})${remplace ? `, à la place de : ${creneauDe(remplace).nom}` : ""}.`,
    }],
  };
}

/**
 * chaque soir : un créneau attribué devenu inaccessible est retiré, un
 * créneau qui s'ouvre au niveau du joueur lui est proposé par son
 * entraîneur, la demande de changement de la veille reçoit sa réponse, et
 * un changement accepté prend effet le lundi
 */
function gererCreneaux(p: Partie, date: string): Partie {
  let q = p;
  const ouverts = creneauxOuverts(q);
  const attribues = creneauxAttribues(q);
  const perdus = attribues.filter(id => !ouverts.some(c => c.id === id));
  if (perdus.length) {
    // l'entraîneur replace le joueur dans un groupe de son niveau, le même jour de préférence (jamais sans entraînement)
    const gardes = attribues.filter(id => !perdus.includes(id));
    const rang = (c: Creneau) => (c.niveau ? rangClassement(c.niveau.min) : -1);
    const remplacants = new Map<string, string>();
    for (const id of perdus) {
      const jour = creneauDe(id).jour;
      const libres = ouverts.filter(c => !gardes.includes(c.id) && ![...remplacants.values()].includes(c.id))
        .sort((a, b) => Number(b.jour === jour) - Number(a.jour === jour) || rang(b) - rang(a));
      if (libres[0]) remplacants.set(id, libres[0].id);
    }
    const nouveaux = [...gardes, ...remplacants.values()];
    q = {
      ...q, creneauxAttribues: nouveaux,
      programme: { ...q.programme, creneaux: [...q.programme.creneaux.filter(id => !perdus.includes(id)), ...remplacants.values()] },
      journal: [...q.journal, ...perdus.map(id => ({
        date, type: "info" as const,
        texte: remplacants.has(id) ? `${creneauDe(id).nom} : ce créneau n'est plus de ton niveau ; l'entraîneur te replace à : ${creneauDe(remplacants.get(id)!).nom}.`
          : `${creneauDe(id).nom} : ce créneau n'est plus de ton niveau, il sort de ta semaine.`,
      }))],
    };
  }
  // la réponse du directeur sportif, le lendemain de la demande
  const demande = (q.demandesCreneaux ?? []).find(d => !d.reponse && d.date < date);
  if (demande) {
    const suivi = q.entraineur ?? SUIVI_INITIAL;
    const recentes = (q.demandesCreneaux ?? []).filter(d => d !== demande && plusJours(d.date, FENETRE_DEMANDES) >= date).length;
    const presence = tauxPresence(suivi);
    const accepte = aleaDeCle(`${q.graine}|${demande.date}|demande-creneaux`) < chancesChangement(suivi.confiance, presence, recentes);
    const lundi = plusJours(date, (8 - jourSemaine(date)) % 7 || 7);
    const maj = { ...demande, reponse: accepte ? "acceptee" as const : "refusee" as const, ...(accepte ? { effet: lundi } : {}) };
    q = {
      ...q, demandesCreneaux: (q.demandesCreneaux ?? []).map(d => (d === demande ? maj : d)),
      // insister agace un peu
      ...(!accepte && recentes ? { entraineur: { ...suivi, confiance: Math.max(0, suivi.confiance - 3) } } : {}),
    };
    q = recevoir(q, [reponseDemandeCreneaux(accepte, raisonRefus(suivi.confiance, presence, recentes), demande.creneaux.map(creneauDe), date)]);
  }
  // le changement accepté prend effet le lundi
  const aAppliquer = (q.demandesCreneaux ?? []).find(d => d.reponse === "acceptee" && !d.appliquee && d.effet && d.effet <= plusJours(date, 1));
  if (aAppliquer) {
    const garde = aAppliquer.creneaux.filter(id => creneauxOuverts(q).some(c => c.id === id));
    const avant = creneauxAttribues(q);
    q = {
      ...q, creneauxAttribues: garde,
      programme: { ...q.programme, creneaux: [...q.programme.creneaux.filter(id => creneauDe(id)?.seance !== "club-dirige"), ...garde] },
      demandesCreneaux: (q.demandesCreneaux ?? []).map(d => (d === aAppliquer ? { ...d, appliquee: true } : d)),
      journal: [...q.journal, { date, type: "info", texte: `Tes créneaux changent à partir de demain : ${garde.map(id => creneauDe(id).nom).join(", ")} (avant : ${avant.map(id => creneauDe(id).nom).join(", ") || "aucun"}).` }],
    };
  }
  // un créneau qui s'ouvre : son entraîneur le propose (une invitation à la fois)
  // ancienne sauvegarde : les créneaux déjà ouverts ne font pas l'objet d'invitations
  if (!q.creneauxProposes) q = { ...q, creneauxProposes: creneauxOuverts(q).map(c => c.id) };
  if (!invitationEnAttente(q)) {
    const proposes = q.creneauxProposes ?? [];
    const dejaAttribues = creneauxAttribues(q);
    const rang = (c: Creneau) => (c.niveau ? rangClassement(c.niveau.min) : 99);
    const nouveau = creneauxOuverts(q).filter(c => !proposes.includes(c.id) && !dejaAttribues.includes(c.id)).sort((a, b) => rang(b) - rang(a))[0];
    if (nouveau) {
      q = recevoir({ ...q, creneauxProposes: [...proposes, nouveau.id] },
        [messageInvitationCreneau(q.joueur.nom, nouveau, date, dejaAttribues.map(creneauDe), MAX_CRENEAUX_ENCADRES)]);
    }
  }
  return q;
}

/**
 * le joueur demande au directeur sportif de changer ses séances encadrées
 * (parmi celles ouvertes à son niveau, trois au plus) ; réponse le lendemain
 */
export function demanderChangementCreneaux(p: Partie, ids: string[]): Partie {
  const voulus = [...new Set(ids)];
  if (!voulus.length || voulus.length > MAX_CRENEAUX_ENCADRES) throw new Error(`Choisis de 1 à ${MAX_CRENEAUX_ENCADRES} créneaux.`);
  const ouverts = creneauxOuverts(p).map(c => c.id);
  const fermes = voulus.filter(id => !ouverts.includes(id));
  if (fermes.length) throw new Error(`Pas encore à ton niveau : ${fermes.map(id => creneauDe(id)?.nom ?? id).join(", ")}.`);
  const actuels = creneauxAttribues(p);
  if (voulus.length === actuels.length && voulus.every(id => actuels.includes(id))) throw new Error("Ce sont déjà tes créneaux.");
  if (demandeEnCours(p)) throw new Error("Une demande est déjà en cours.");
  const ordonnes = CRENEAUX_GAB.filter(c => voulus.includes(c.id));
  const message = messageDuJoueur(FIL_ENTRAINEUR, p.joueur.nom, texteDemandeCreneaux(ordonnes), p.date, heureApres("12:30", `${p.date}|demande-creneaux`, 0, 300), "demande-creneaux");
  return { ...p, messages: [...(p.messages ?? []), message], demandesCreneaux: [...(p.demandesCreneaux ?? []), { date: p.date, creneaux: ordonnes.map(c => c.id) }] };
}

/** pour les simulations : accepter l'invitation (à la place du créneau le moins exigeant si besoin) */
function repondreInvitationAuto(p: Partie): Partie {
  const m = invitationEnAttente(p);
  if (!m?.choix) return p;
  const rempl = m.choix.filter(c => c.id.startsWith("remplacer:"));
  const rang = (id: string) => { const c = creneauDe(id); return c.niveau ? rangClassement(c.niveau.min) : 99; };
  const choix = m.choix.some(c => c.id === "oui") ? "oui"
    : rempl.sort((a, b) => rang(a.id.slice(10)) - rang(b.id.slice(10)))[0]?.id ?? "non";
  return repondre(p, m.id, choix);
}

/** accord au féminin pour une joueuse (« classée ») */
export const accord = (p: Partie) => (p.joueur.genre === "femme" ? "e" : "");

const formatClassements = (c: Record<Discipline, Classement>) => `${c.simple}/${c.double}/${c.mixte}`;

/**
 * les attributs d'un nouveau joueur : D7 pour un homme ; R6 pour une femme, le niveau où les joueuses
 * du club entrent dans les équipes d'interclubs (la pyramide féminine est plus resserrée en haut) ;
 * un jeune espoir part de plus bas (D9 pour un garçon, D8 pour une fille) mais progresse bien plus vite
 */
export function attributsDeDepart(genre: Genre, profil?: Profil): Attributs {
  const b = profil === "jeune" ? (genre === "femme" ? 52 : 48) : genre === "femme" ? 57 : 54;
  return { ...attributsUniformes(b), explosivite: b - 2, endurance: b - 2, recuperation: b - 2, deplacement: b - 2, lectureJeu: b - 4, sangFroid: b - 4 };
}

export function nouvellePartie(options: OptionsPartie, graine: number): Partie {
  if (options.profil) options = { ...options, attributs: attributsDuProfil(options.attributs, options.profil) };
  const h = creerHasard(graine);
  const calendrier = genererCalendrier(h, DONNEES_CLUB.tournois, 0, DONNEES_CLUB.tournoisRecurrents, CALENDRIER_REGIONAL, weekendsInterclubsRegionaux(0), CIRCUITS_JEUNES_ISERE, CHAMPIONNATS);
  // les cercles d'amis (d'après les données, pas les créneaux) ; les amis s'entraînent ensemble
  const avecCreneaux = affecterCreneaux(effectifReel(h), graine);
  const cercles = cerclesDuClub(avecCreneaux, graine);
  const effectif = completerPartenairesHabituels(alignerCreneauxSurCercles(avecCreneaux, cercles, graine), cle => aleaDeCle(`${graine}|${cle}`));
  // les interclubs de 2026-2027 : les vraies poules, et la ligue régionale pour les montées et descentes
  const interclubs = genererInterclubs(h, undefined, 0, ligueInitiale(graine));
  const niveau = niveauJoueur(options.attributs, options.genre);
  // à l'arrivée, la cote officielle reflète le niveau réel
  const cotes = ajusterCotes(Object.fromEntries(DISCIPLINES.map(d => [d, Math.round(niveau[d].cote)])) as Cotes, options.genre);
  // un été tranquille : un peu de jeu, une condition modeste au 1er septembre
  let forme = ETAT_FORME_REPOS;
  for (let j = 0; j < 42; j++) forme = avancerJourForme(forme, j % 7 === 2 ? 450 : 0);
  const classements = classementsDe(cotes, options.genre);
  const connaissances = connaissancesDeDepart(effectif, cotes, options.genre);
  const acces: ProfilAcces = { meilleurClassement: meilleurDe(classements), genre: options.genre, equipe: null, jeune: options.profil === "jeune" };
  const ouverts = creneauxAccessibles(acces).filter(c => c.seance === "club-dirige").map(c => c.id);
  // à l'arrivée : le mardi adultes, et pour un jeune l'entraînement jeunes du mercredi
  const deNiveau = ["mardi", ...(acces.jeune ? ["jeunes-mercredi"] : [])].filter(id => ouverts.includes(id));
  // sous D7 (un jeune espoir qui part de plus bas) : le Collectif progression du lundi
  const attribues = deNiveau.length ? deNiveau : ["collectif-lundi"].filter(id => ouverts.includes(id));
  return avecDatesDeSaison({
    version: 8,
    graine,
    joueur: {
      nom: options.nom, genre: options.genre,
      ...(options.profil ? { profil: options.profil, age: ageDeDepart(options.profil, aleaDeCle(`${graine}|age`)) } : {}),
      ...(options.style ? { style: options.style } : {}),
    },
    date: DEBUT_SAISON,
    etat: { ...nouveauJoueur(options.attributs, forme), talents: options.style ? talentsDuStyle(options.style) : tirerTalents(graine), niveau: 1, xp: 0, points: 0, unitePoints: POINTS_PAR_NIVEAU },
    cotes, classements, pointsEnAttente: zeros(), matchsSaison: zeros(),
    historiqueCotes: [{ date: DEBUT_SAISON, cotes }],
    equipe: null,
    attributsDebutSaison: { ...options.attributs },
    programme: { creneaux: attribues, perso: {}, exceptions: {} },
    creneauxAttribues: attribues, creneauxProposes: ouverts, demandesCreneaux: [],
    calendrier, inscriptions: [], resultats: [], objectifsAtteints: [],
    journal: [{ date: DEBUT_SAISON, type: "saison", texte: `${options.nom} rejoint le GAB, classé${options.genre === "femme" ? "e" : ""} ${formatClassements(classements)}.` }],
    hasard: h.etat(),
    journee: null,
    effectif, interclubs, cercles,
    // deux connaissances du mardi, rencontrées en tournoi la saison passée : partenaires possibles dès le départ
    relations: Object.fromEntries(connaissances.map(m => [m.id, { affinite: AFFINITE_CONNAISSANCE, seances: 0, matchs: 0 }])),
    messages: [
      ...messagesBienvenue(options.nom, options.genre, DEBUT_SAISON, formatClassements(classements), effectif),
      ...connaissances.map(m => messageConnaissance(m, options.genre, options.nom, DEBUT_SAISON)),
    ],
    entraineur: SUIVI_INITIAL, social: VIE_INITIALE, paliers: {},
    // les blessures des membres, tirées à part pour ne pas changer le reste de la partie
    blessuresMembres: blessuresDesMembres(creerHasard(graine ^ 0x5eed), effectif, DEBUT_SAISON, 300),
    // à son arrivée, le joueur a déjà joué toute la saison passée à ce niveau : les capitaines en tiennent compte
    selection: selectionALArrivee(effectif, cotes, options.genre),
    terminee: false,
  });
}

/** les grands rendez-vous d'une saison pour le joueur : événements du club, tournois du GAB, championnats, interclubs */
export function datesARetenir(p: Partie, saison: number): { date: string; libelle: string }[] {
  const jeune = categorieJeune(p) != null, veteran = (p.joueur.age ?? 0) >= AGE_VETERAN;
  const evenements = evenementsDeLaSaison(saison).filter(e => !e.femmes || p.joueur.genre === "femme")
    .map(e => ({ date: e.date, libelle: `${e.nom} (${e.description})` }));
  const tournois = p.calendrier.filter(t => (t.gab || t.competition === "championnat-departemental" || t.competition === "championnat-regional")
    && (!t.jeunes || jeune) && (!t.veterans || veteran) && t.date >= debutSaison(saison) && t.date <= finSaison(saison))
    .map(t => ({ date: t.date, libelle: t.gab ? `${libelleTournoi(t)}, le tournoi du GAB` : libelleTournoi(t) }));
  const equipe = p.equipe != null ? p.interclubs?.poules.find(po => po.equipeGab === p.equipe) : undefined;
  const premiere = equipe?.rencontres.filter(r => [r.domicile, r.exterieur].includes(`gab-${p.equipe}`)).map(r => r.date).sort()[0];
  const ic = premiere ? [{ date: premiere, libelle: `1re journée d'interclubs de l'équipe ${p.equipe} (${equipe!.division})` }] : [];
  return [...evenements, ...tournois, ...ic].sort((a, b) => a.date.localeCompare(b.date));
}

/** le mail des dates à retenir, au début de la saison */
const avecDatesDeSaison = (p: Partie): Partie => {
  const saison = p.saison ?? 0;
  return recevoir(p, [messageDatesSaison(p.joueur.nom, libelleSaison(saison), datesARetenir(p, saison), debutSaison(saison))]);
};

const recevoir = (p: Partie, messages: (Message | null)[]): Partie => {
  const nouveaux = messages.filter((m): m is Message => m !== null);
  return nouveaux.length ? { ...p, messages: [...(p.messages ?? []), ...nouveaux] } : p;
};

const JOURS_TOURNOI = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const jourEnClair = (iso: string) => `${JOURS_TOURNOI[jourSemaine(iso)]} ${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

// ---------------------------------------------------------------- programme

export function definirProgramme(p: Partie, programme: Programme): Partie {
  const inconnus = programme.creneaux.filter(id => !CRENEAUX_GAB.some(c => c.id === id));
  if (inconnus.length) throw new Error(`créneaux inconnus : ${inconnus.join(", ")}`);
  return { ...p, programme };
}

/** le programme d'un jour : son exception s'il en a une, sinon la semaine type */
export function programmeDuJour(p: Partie, date: string): JourProgramme {
  return p.programme.exceptions[date]
    ?? { creneaux: p.programme.creneaux, perso: p.programme.perso[jourSemaine(date)] ?? [] };
}

/** règle un jour précis à part ; `null` le remet sur la semaine type */
export function definirJour(p: Partie, date: string, jour: JourProgramme | null): Partie {
  const exceptions = { ...p.programme.exceptions };
  if (jour) exceptions[date] = jour; else delete exceptions[date];
  return definirProgramme(p, { ...p.programme, exceptions });
}

/** séances d'entraînement d'un jour selon le programme et les créneaux accessibles : midi, perso, puis soir */
export function seancesDuJour(p: Partie, date: string): SeanceProgrammee[] {
  if (enTreve(date) || joueurBlesseLe(p, date)) return [];
  const prog = programmeDuJour(p, date);
  // partiels (étudiant) : ni midi ni séance perso, une séance du club sur deux sautée
  const partiels = enPartiels(p.joueur.profil, date, p.saison ?? 0);
  const creneaux = partiels ? prog.creneaux.filter(c => !c.startsWith("midi-") && aleaDeCle(`${p.graine}|${date}|${c}|partiels`) < 0.5) : prog.creneaux;
  const perso = partiels ? [] : prog.perso;
  const js = jourSemaine(date);
  // un jour de stage : la journée entière au gymnase, rien d'autre
  if (stageDuJour(p, date)) return [{ id: "stage-intensif", duree: 240 }];
  // deux créneaux qui se chevauchent : seul le premier du programme est suivi
  const accessibles = creneauxDisponibles(p).filter(c => c.jour === js && creneaux.includes(c.id) && creneauTenuLe(p, c, date))
    .sort((a, b) => creneaux.indexOf(a.id) - creneaux.indexOf(b.id))
    .filter((c, i, xs) => !xs.slice(0, i).some(x => chevauchent(x, c)));
  // pendant les vacances scolaires, pas d'entraînement encadré : du jeu libre sur les mêmes créneaux
  const vacances = enVacances(date, p.saison ?? 0);
  // l'entraîneur adapte ses thèmes aux demandes du joueur et le conseille plus volontiers s'il lui fait confiance
  const suivi = p.entraineur ?? SUIVI_INITIAL;
  // un thème demandé à l'entraîneur
  const souhait = suivi.souhait && suivi.souhait.jusquau >= date ? { ...suivi.souhait, chance: CHANCE_THEME_SOUHAITE } : undefined;
  const seance = (c: (typeof accessibles)[number]): SeanceProgrammee => {
    if ((vacances || (c.alterne && !semaineEncadree(p, date))) && c.seance === "club-dirige") return { id: "jeu-libre", duree: seanceDuCreneauLe(c, date, p.graine).duree };
    const sp = seanceDuCreneauLe(c, date, p.graine, souhait);
    return sp.qualiteEncadrement ? { ...sp, qualiteEncadrement: Math.round(sp.qualiteEncadrement * effetConfiance(suivi.confiance) * 1000) / 1000 } : sp;
  };
  const midi = accessibles.filter(c => c.debut < "14:00").map(seance);
  const soir = accessibles.filter(c => c.debut >= "14:00").map(seance);
  // un événement du club ce soir-là, s'il s'y est inscrit : on joue, en mode détendu
  const evenement = evenementsDe(p).find(e => e.date === date && e.occupeClemenceau && (p.agenda?.evenements ?? []).includes(e.id));
  return [...midi, ...perso, ...soir, ...(evenement ? [{ id: "jeu-libre", duree: 150 }] : [])];
}

/**
 * Collectif progression : l'entraîneur répartit les joueurs en semaines paires et impaires ;
 * la semaine encadrée du joueur, l'autre en jeu libre
 */
export function semaineEncadree(p: Partie, date: string): boolean {
  const semaine = Math.floor((Date.parse(date) - Date.parse("2026-08-31")) / (7 * 864e5));
  const groupe = aleaDeCle(`${p.graine}|collectif`) < 0.5 ? 0 : 1;
  return ((semaine % 2) + 2) % 2 === groupe;
}

// ---------------------------------------------------------------- inscriptions

/** le samedi du week-end de la semaine en cours (le prochain samedi, ou aujourd'hui) */
export function samediDeLaSemaine(p: Partie): string {
  let d = p.date;
  while (jourSemaine(d) !== 6) d = plusJours(d, 1);
  return d;
}

export const tournoisDuWeekEnd = (p: Partie, samedi = samediDeLaSemaine(p)): Tournoi[] => p.calendrier.filter(t => t.date === samedi);

/** les tournois à venir de la saison (à partir du week-end en cours) */
/** les tournois à venir ; ceux des jeunes n'apparaissent que pour un jeune joueur */
export const tournoisAVenir = (p: Partie): Tournoi[] => p.calendrier.filter(t => t.date >= p.date && (!t.jeunes || categorieJeune(p) != null));

export const tournoiDe = (p: Partie, id: string): Tournoi | undefined => p.calendrier.find(t => t.id === id);
export const inscriptionA = (p: Partie, tournoiId: string): Inscription | undefined => p.inscriptions.find(x => x.tournoiId === tournoiId);
/** inscriptions aux tournois d'un week-end */
export const inscriptionsDuWeekEnd = (p: Partie, samedi = samediDeLaSemaine(p)): Inscription[] =>
  p.inscriptions.filter(x => tournoiDe(p, x.tournoiId)?.date === samedi);

const seriesDe = (t: Tournoi) => `${t.series[0]} à ${t.series[t.series.length - 1]}`;

export type EtatInscription = "ouverte" | "pas-ouverte" | "complet" | "close" | "hors-serie" | "absente" | "jeunes" | "selection" | "veterans";

/** âge à partir duquel on joue en catégorie vétéran (FFBaD) */
export const AGE_VETERAN = 35;

/** catégorie d'âge FFBaD d'un jeune joueur (âge au début de la saison), null pour un adulte */
export function categorieJeune(p: Partie): "minime" | "cadet" | "junior" | null {
  const age = p.joueur.age;
  if (p.joueur.profil !== "jeune" || age == null || age >= 19) return null;
  return age <= 14 ? "minime" : age <= 16 ? "cadet" : "junior";
}

/**
 * accès d'un joueur à un tournoi jeunes : TRJ de Minibad à Cadet (cadets
 * R6 minimum chez les garçons, D7 chez les filles), TDJ jusqu'aux juniors
 * (s'il reste de la place), circuit national (CEJ, France Jeunes) sur
 * sélection de l'entraîneur
 */
export function accesJeunes(p: Partie, t: Tournoi): EtatInscription | null {
  if (!t.jeunes) return null;
  const cat = categorieJeune(p);
  if (!cat) return "jeunes";
  if (t.jeunes === "CEJ" || t.jeunes === "France") return "selection";
  if (t.jeunes === "TRJ") {
    if (cat === "junior") return "jeunes";
    if (cat === "cadet" && rangClassement(meilleurClassement(p)) < rangClassement(p.joueur.genre === "homme" ? "R6" : "D7")) return "hors-serie";
  }
  return null;
}

/** points de circuit jeunes selon le résultat (barème des circuits départementaux) */
export function pointsCircuit(stade: string, victoiresEnPoule: number): number {
  return stade === "vainqueur" ? 40 : stade === "finale" ? 30 : stade === "demi-finale" ? 24 : stade === "quart de finale" ? 16 : 8 + 4 * victoiresEnPoule;
}

/** peut-on s'inscrire aujourd'hui dans cette discipline de ce tournoi ? */
export function etatInscription(p: Partie, t: Tournoi, d: Discipline): EtatInscription {
  if (!t.disciplines.includes(d)) return "absente";
  const jeunes = accesJeunes(p, t);
  if (jeunes) return jeunes;
  if (t.veterans && (p.joueur.age ?? 0) < AGE_VETERAN) return "veterans";
  if (!peutSInscrire(p.classements[d], t)) return "hors-serie";
  if (p.date < ouvertureInscriptions(t)) return "pas-ouverte";
  if (p.date > clotureInscriptions(t)) return "close";
  const complet = t.complet[d];
  if (complet && p.date >= complet) return "complet";
  return "ouverte";
}

/** les inscriptions d'un tournoi peuvent encore être modifiées */
export const modifiable = (p: Partie, t: Tournoi) => p.date <= clotureInscriptions(t);

/**
 * inscrit le joueur à un tournoi dans 1 ou 2 disciplines (remplace son
 * inscription à ce tournoi s'il en avait une) ; lève une erreur si c'est impossible
 */
export function inscrire(p: Partie, tournoiId: string, disciplines: Discipline[], partenaires: Partial<Record<Discipline, ChoixPartenaire>> = {}): Partie {
  const t = tournoiDe(p, tournoiId);
  if (!t) throw new Error("tournoi inconnu");
  if (!modifiable(p, t)) throw new Error(`les inscriptions de ce tournoi sont closes depuis le ${clotureInscriptions(t)}`);
  const choix = [...new Set(disciplines)];
  if (choix.length === 0 || choix.length > 2) throw new Error("1 ou 2 disciplines par tournoi");
  const deja = inscriptionA(p, tournoiId)?.disciplines ?? [];
  for (const d of choix) {
    if (deja.includes(d)) continue;
    const etat = etatInscription(p, t, d);
    if (etat === "absente") throw new Error(`pas de ${NOMS_DISCIPLINES[d]} à ce tournoi`);
    if (etat === "hors-serie") throw new Error(`classé${accord(p)} ${p.classements[d]} en ${NOMS_DISCIPLINES[d]}, ce tournoi est réservé aux séries ${seriesDe(t)}`);
    if (etat === "pas-ouverte") throw new Error(`les inscriptions ouvrent le ${ouvertureInscriptions(t)}`);
    if (etat === "jeunes") throw new Error("tournoi réservé aux jeunes de cette catégorie d'âge");
    if (etat === "veterans") throw new Error(`tournoi réservé aux vétérans (${AGE_VETERAN} ans et plus)`);
    if (etat === "selection" && !inscriptionA(p, tournoiId)) throw new Error("circuit national : sur sélection de l'entraîneur");
    // tableau complet : inscription possible en liste d'attente
  }
  // un tableau par jour, y compris avec un autre tournoi le même week-end
  const jours = choix.map(d => dateDuTableau(t, d));
  if (new Set(jours).size < jours.length) throw new Error(`le ${choix.map(d => NOMS_DISCIPLINES[d]).join(" et le ")} se jouent le même jour`);
  for (const autre of inscriptionsDuWeekEnd(p, t.date).filter(x => x.tournoiId !== tournoiId)) {
    const ta = tournoiDe(p, autre.tournoiId)!;
    for (const d of autre.disciplines.filter(x => autre.statuts?.[x] !== "refusee"))
      if (jours.includes(dateDuTableau(ta, d))) throw new Error(`déjà inscrit ce jour-là : ${libelleTournoi(ta)}, ${NOMS_DISCIPLINES[d]}`);
  }
  const equipes = jours.map(j => tournoiEquipesDuJour(p, j)).find(Boolean);
  if (equipes) throw new Error(`déjà inscrit ce jour-là : ${libelleTournoi(equipes)}, par équipes`);
  if (t.soiree && (p.social?.sorties ?? []).some(x => x.date === t.date && x.type === "verre" && !x.proposeParJoueur))
    throw new Error("tu as accepté un verre ce soir-là");
  const avant = inscriptionA(p, tournoiId);
  // partenaires en double et en mixte : un membre qui accepte, ou « au choix »
  const choixPartenaires: Partial<Record<Discipline, ChoixPartenaire>> = {};
  const refus: Message[] = [];
  const journalRefus: Evenement[] = [];
  for (const d of choix.filter(x => x !== "simple")) {
    const voulu = partenaires[d] ?? avant?.partenaires?.[d] ?? AU_CHOIX;
    if (voulu !== AU_CHOIX && !partenairesPossibles(p, t, d).some(m => m.id === voulu) && !exterieursPossibles(p, t, d).some(x => x.id === voulu))
      throw new Error(`ce partenaire ne peut pas jouer le ${NOMS_DISCIPLINES[d]} avec toi à ce tournoi`);
    // un membre déjà inscrit avec son partenaire habituel, ou qui ne fait pas ce tournoi, refuse : on cherche quelqu'un au choix
    const membre = voulu !== AU_CHOIX && avant?.partenaires?.[d] !== voulu ? p.effectif.find(m => m.id === voulu) : undefined;
    const non = membre ? refusDuMembre(p, t, d, membre) : null;
    if (membre && non) {
      const nomT = libelleTournoi(t), disc = NOMS_DISCIPLINES[d];
      refus.push(non.motif === "pris" ? messageRefusPartenaire(membre, { nom: non.avec }, p.joueur.nom, nomT, disc, p.date)
        : non.motif === "pas-tournoi" ? messageRefusTournoi(membre, non.interclubs, p.joueur.nom, nomT, p.date)
        : non.motif === "cercle" ? messageRefusCercle(membre, p.joueur.nom, nomT, p.date)
        : messageRefusDiscipline(membre, p.joueur.nom, nomT, disc, non.motif === "tableau-fort" ? NOMS_DISCIPLINES[non.tableau] : null, p.date));
      const pourquoi = non.motif === "pris" ? `est déjà inscrit·e avec ${non.avec} au ${nomT}`
        : non.motif === "pas-tournoi" ? `ne fera pas le ${nomT}${non.interclubs ? " (joue surtout en interclubs)" : ""}`
        : non.motif === "tableau-fort" ? `joue son ${NOMS_DISCIPLINES[non.tableau].toLowerCase()} le même jour au ${nomT}`
        : non.motif === "cercle" ? `s'est déjà organisé·e avec ses amis pour le ${nomT}`
        : `ne joue pas trop le ${disc.toLowerCase()}`;
      journalRefus.push({ date: p.date, type: "relation", texte: `${membre.nom} ${pourquoi} : recherche d'un partenaire au choix en ${disc}.` });
      choixPartenaires[d] = AU_CHOIX;
      continue;
    }
    choixPartenaires[d] = voulu;
  }
  const statuts: Partial<Record<Discipline, StatutInscription>> = {};
  for (const d of choix) {
    const garde = avant?.statuts?.[d] && avant.partenaires?.[d] === choixPartenaires[d] ? avant.statuts[d] : undefined;
    statuts[d] = garde ?? (etatInscription(p, t, d) === "complet" ? "attente" : choixPartenaires[d] === AU_CHOIX ? "recherche" : "envoyee");
  }
  const nouvelle: Inscription = {
    tournoiId, disciplines: choix, envoyee: avant?.envoyee ?? p.date, statuts,
    ...(Object.keys(choixPartenaires).length ? { partenaires: choixPartenaires } : {}),
    ...(avant?.traitee ? { traitee: avant.traitee } : {}),
  };
  return recevoir({ ...p, inscriptions: [...p.inscriptions.filter(x => x.tournoiId !== tournoiId), nouvelle], journal: [...p.journal, ...journalRefus] }, refus);
}

/** chance de base qu'un membre fidèle soit déjà inscrit avec son partenaire habituel (sans données de matchs) */
export const CHANCE_DEJA_PRIS = 0.5;
/** fidélité maximale : une paire installée (une vingtaine de matchs ensemble) ne se sépare presque jamais */
export const FIDELITE_MAX = 0.85;

/** tournois par saison d'un membre : base régionale, sinon historique du club, sinon presque aucun */
export function activiteTournois(m: MembreClub): number {
  const r = profilRegional(m.nom)?.tournoisParSaison;
  if (r != null) return r;
  habitudesClub ??= new Map(DONNEES_CLUB.membres.flatMap(x => (!x.anonyme && x.habitudes ? [[x.nom, x.habitudes.tournoisParSaison] as const] : [])));
  return habitudesClub.get(m.nom) ?? 0.3;
}
let habitudesClub: Map<string, number> | undefined;

/** ce qu'apporte l'affinité au-delà du seuil, de 0 à 1 */
const auDelaDuSeuil = (affinite: number) => Math.max(0, Math.min(1, (affinite - SEUIL_PARTENAIRE) / 60));

/**
 * le partenaire habituel d'un membre dans une discipline, et sa fidélité :
 * d'après les matchs ensemble de la base régionale (un club ou l'autre),
 * sinon le partenaire habituel connu au club
 */
export function partenaireFidele(p: Partie, m: MembreClub, d: Discipline): { nom: string; membre?: MembreClub; fidelite: number } | null {
  if (d === "simple") return null;
  const q = (profilRegional(m.nom)?.partenaires ?? []).filter(x => x.tableau === d).sort((a, b) => b.matchs - a.matchs)[0];
  const nomRegional = q ? PROFILS_REGIONAUX[q.index]?.nom : undefined;
  if (q && nomRegional && q.matchs >= 3) {
    // le joueur incarné est lui-même ce partenaire : la fidélité joue pour lui
    if (nomRegional === p.joueur.nom) return null;
    return { nom: nomRegional, membre: p.effectif.find(x => x.nom === nomRegional), fidelite: Math.min(FIDELITE_MAX, 0.35 + q.matchs / 40) };
  }
  const h = m.partenaireHabituel ? p.effectif.find(x => x.id === m.partenaireHabituel) : undefined;
  if (!h || (h.genre === m.genre ? "double" : "mixte") !== d) return null;
  return { nom: h.nom, membre: h, fidelite: CHANCE_DEJA_PRIS };
}

/**
 * le partenaire habituel avec qui un membre est déjà inscrit à ce tournoi,
 * s'il l'est : tous deux admis et disponibles ; plus la paire est fidèle,
 * plus c'est probable. L'affinité avec le joueur et les matchs déjà joués
 * ensemble l'atténuent, sans l'effacer. Toujours la même réponse pour un même tournoi.
 */
export function partenaireDejaPris(p: Partie, t: Tournoi, d: Discipline, m: MembreClub): { nom: string } | null {
  const f = partenaireFidele(p, m, d);
  if (!f || !t.disciplines.includes(d)) return null;
  if (f.membre && (!peutSInscrire(classementsMembre(f.membre)[d], t) || blessureDuMembre(p, f.membre.id, dateDuTableau(t, d)))) return null;
  const r = p.relations?.[m.id];
  const ensemble = Math.min(1, (r?.matchs ?? 0) / 12);
  const chance = f.fidelite * (1 - 0.6 * auDelaDuSeuil(r?.affinite ?? 0)) * (1 - 0.7 * ensemble);
  return aleaDeCle(`${p.graine}|${t.id}|${m.id}|deja-pris`) < chance ? { nom: f.nom } : null;
}

/**
 * un membre a-t-il envie de jouer ce tournoi ? Un habitué des tournois
 * presque toujours ; un joueur qui ne fait que les interclubs presque jamais.
 * Un ami motive un peu, des matchs déjà joués ensemble aussi.
 */
export function membreJoueCeTournoi(p: Partie, t: Tournoi, m: MembreClub): boolean {
  // le week-end déplacement club : presque tout le club y va
  if (estTournoiDuDeplacement(p, t)) return aleaDeCle(`${p.graine}|${t.id}|${m.id}|envie`) < 0.9;
  const r = p.relations?.[m.id];
  const chance = Math.min(0.95, Math.min(0.9, 0.08 + activiteTournois(m) / 10) + 0.2 * auDelaDuSeuil(r?.affinite ?? 0) + 0.1 * Math.min(1, (r?.matchs ?? 0) / 12));
  return aleaDeCle(`${p.graine}|${t.id}|${m.id}|envie`) < chance;
}

/**
 * le goût d'un membre pour une discipline de double, de 0 à 1 : d'après son
 * profil public (simpleur pur, doubleur pur, mixte avant tout…), sinon d'après
 * la part de ses matchs de double et de mixte avec ses partenaires
 */
export function gout(m: MembreClub, d: Discipline): number {
  if (d === "simple") return 1;
  const r = profilRegional(m.nom);
  const e = new Set(r?.etiquettes ?? []);
  if (e.has("Simpleur pur")) return 0.12;
  if (e.has("Simpleur qui fait du double")) return d === "double" ? 0.45 : 0.2;
  if (e.has("Doubleur pur")) return d === "double" ? 1 : 0.35;
  if (e.has("Mixte avant tout")) return d === "mixte" ? 1 : 0.4;
  if (e.has("Double et mixte") || e.has("Complet")) return 1;
  const parts = { double: 0, mixte: 0 };
  for (const q of r?.partenaires ?? []) parts[q.tableau] += q.matchs;
  const total = parts.double + parts.mixte;
  return total < 6 ? 0.8 : Math.min(1, 0.2 + 1.6 * (parts[d] / total));
}

/** le tableau fort d'un membre, s'il en a un net : simpleur, doubleur, mixte avant tout, ou meilleur dans une discipline */
export function tableauFort(m: MembreClub): Discipline | null {
  const e = new Set(profilRegional(m.nom)?.etiquettes ?? []);
  if (e.has("Simpleur pur") || e.has("Simpleur qui fait du double") || e.has("Meilleur en simple")) return "simple";
  if (e.has("Doubleur pur") || e.has("Meilleur en double")) return "double";
  if (e.has("Mixte avant tout") || e.has("Meilleur en mixte")) return "mixte";
  return null;
}

export type RefusMembre =
  | { motif: "pris"; avec: string }
  | { motif: "pas-tournoi"; interclubs: boolean }
  | { motif: "discipline" }
  | { motif: "tableau-fort"; tableau: Discipline }
  | { motif: "cercle" };

/**
 * la réponse d'un membre à qui le joueur propose un tableau : oui (null), ou
 * non parce qu'il ne fait pas ce tournoi, qu'il joue son tableau fort ce
 * jour-là, que cette discipline n'est pas la sienne, ou qu'il est déjà
 * inscrit avec son partenaire habituel. Une forte affinité et des matchs
 * déjà joués ensemble adoucissent chaque refus, sans l'effacer.
 */
export function refusDuMembre(p: Partie, t: Tournoi, d: Discipline, m: MembreClub): RefusMembre | null {
  if (!membreJoueCeTournoi(p, t, m)) return { motif: "pas-tournoi", interclubs: activiteTournois(m) < 1.5 && m.equipe != null };
  const r = p.relations?.[m.id];
  // la même bande rapproche aussi
  const memeBande = cerclesDe(p).some(c => c.includes(m.id) && c.includes(ID_JOUEUR));
  const lien = Math.min(1, 0.5 * auDelaDuSeuil(r?.affinite ?? 0) + 0.5 * Math.min(1, (r?.matchs ?? 0) / 12) + (memeBande ? 0.3 : 0));
  // son tableau fort tombe le même jour : il le joue
  const fort = tableauFort(m);
  if (fort && fort !== d && t.disciplines.includes(fort) && dateDuTableau(t, fort) === dateDuTableau(t, d) && peutSInscrire(classementsMembre(m)[fort], t)
    && aleaDeCle(`${p.graine}|${t.id}|${m.id}|tableau-fort`) < 0.85 * (1 - 0.5 * lien)) return { motif: "tableau-fort", tableau: fort };
  // une discipline qu'il joue peu
  if (aleaDeCle(`${p.graine}|${t.id}|${m.id}|${d}|gout`) >= gout(m, d) + (1 - gout(m, d)) * 0.5 * lien) return { motif: "discipline" };
  const pris = partenaireDejaPris(p, t, d, m);
  if (pris) return { motif: "pris", avec: pris.nom };
  // une bande dont le joueur ne fait pas partie s'organise plutôt entre elle
  const siens = cerclesDe(p).filter(c => c.includes(m.id));
  if (siens.length && !siens.some(c => c.includes(ID_JOUEUR)) && aleaDeCle(`${p.graine}|${t.id}|${m.id}|cercle`) < CHANCE_ENTRE_SOI * (1 - lien)) return { motif: "cercle" };
  return null;
}

/** chance qu'un membre d'un cercle d'amis joue plutôt avec les siens (le joueur n'en fait pas partie) */
export const CHANCE_ENTRE_SOI = 0.3;

/** ce qu'on sait des habitudes d'un membre, pour la liste des partenaires */
export function habitudesDuMembre(p: Partie, m: MembreClub, d: Discipline): string | null {
  const notes: string[] = [];
  if (activiteTournois(m) < 1.5) notes.push(m.equipe != null ? "joue surtout en interclubs" : "fait peu de tournois");
  const g = gout(m, d);
  if (g < 0.5) notes.push(tableauFort(m) === "simple" ? "surtout joueur de simple" : `joue peu en ${NOMS_DISCIPLINES[d].toLowerCase()}`);
  const f = partenaireFidele(p, m, d);
  if (f && f.fidelite >= 0.6) notes.push(`fidèle à ${prenomDe(f.nom)}`);
  return notes.length ? notes.join(", ") : null;
}

/**
 * membres du club qui accepteraient de jouer cette discipline avec le joueur à
 * ce tournoi : affinité suffisante, bon sexe, classement admis par le tournoi
 */
/**
 * une paire peut-elle jouer ce tableau ? (RGC FFBaD 2025/1)
 *  - art. 3.1.1 : on joue dans sa série ou au-dessus, jamais en dessous : la
 *    paire joue dans la série de son meilleur joueur, qui doit être ouverte ;
 *  - art. 3.2.1.5, règle du +1000 : dans un tableau, la cote du mieux classé
 *    ne peut dépasser de plus de 1000 points celle du moins bien classé
 *    (sauf si celui-ci a plus de 1800 points).
 * Renvoie la raison du refus, ou null.
 */
export function refusPaire(t: Tournoi, moi: { classement: Classement; cote: number }, partenaire: { classement: Classement; cote: number }): string | null {
  const meilleur = rangClassement(partenaire.classement) > rangClassement(moi.classement) ? partenaire.classement : moi.classement;
  if (!t.series.includes(meilleur)) return `la paire jouerait en ${meilleur}, série que ce tournoi n'ouvre pas (${seriesDe(t)})`;
  const ecart = Math.abs(rangClassement(partenaire.classement) - rangClassement(moi.classement));
  if (t.ecartMaxPaire != null && ecart > t.ecartMaxPaire) return `le règlement particulier du tournoi limite les paires à ${t.ecartMaxPaire} classements d'écart (${moi.classement} et ${partenaire.classement})`;
  const bas = Math.min(moi.cote, partenaire.cote), haut = Math.max(moi.cote, partenaire.cote);
  if (bas < 1800 && haut - bas > 1000) return `trop d'écart entre les deux cotes (${bas} et ${haut}) : la règle du +1000 l'interdit`;
  return null;
}

/** la raison d'un membre plus fort qui ne connaît pas encore assez le joueur */
const prefereSonNiveau = (exige: number) => (exige > 100 ? "préfère un partenaire de son niveau"
  : `préfère un partenaire de son niveau, à moins de bien te connaître (affinité ${exige})`);

export function partenairesPossibles(p: Partie, t: Tournoi, d: Discipline): MembreClub[] {
  if (d === "simple") return [];
  const genre = d === "mixte" ? (p.joueur.genre === "homme" ? "femme" : "homme") : p.joueur.genre;
  return disponibles(p, dateDuTableau(t, d))
    .filter(m => m.genre === genre && (!t.jeunes || m.jeune) && (!t.veterans || /^vet/i.test(m.categorie)) && (p.relations?.[m.id]?.affinite ?? 0) >= seuilPartenaireAvec(m.cotes[d], p.cotes[d])
      && !refusPaire(t, { classement: p.classements[d], cote: p.cotes[d] }, { classement: classementsMembre(m)[d], cote: m.cotes[d] }))
    .sort((a, b) => (p.relations[b.id]?.affinite ?? 0) - (p.relations[a.id]?.affinite ?? 0));
}

/** les partenaires d'autres clubs avec qui le joueur peut s'inscrire à ce tournoi, dans leur discipline commune */
export function exterieursPossibles(p: Partie, t: Tournoi, d: Discipline): PartenaireExterieur[] {
  return exterieursDuTournoi(p, t, d).filter(x => !x.raison).map(x => x.partenaire);
}

/** les partenaires d'autres clubs qui ne peuvent pas jouer ce tournoi, avec la raison */
export const exterieursEmpeches = (p: Partie, t: Tournoi, d: Discipline): { partenaire: PartenaireExterieur; raison: string }[] =>
  exterieursDuTournoi(p, t, d).filter((x): x is { partenaire: PartenaireExterieur; raison: string } => !!x.raison);

function exterieursDuTournoi(p: Partie, t: Tournoi, d: Discipline): { partenaire: PartenaireExterieur; raison: string | null }[] {
  if (d === "simple" || t.jeunes || t.parEquipes) return [];
  return (p.exterieurs ?? [])
    .filter(x => x.tableau === d && (p.relations?.[x.id]?.affinite ?? 0) >= SEUIL_PARTENAIRE)
    .map(x => ({
      partenaire: x,
      // un partenaire en retrait (changement de vie) joue bien moins : libre un week-end sur quatre environ
      raison: aleaDeCle(`${p.graine}|${t.id}|${x.id}|libre`) >= CHANCE_EXTERIEUR_LIBRE * (enRetraitParNom(x.nom) ? 0.45 : 1) ? "déjà pris ce week-end"
        : (p.relations?.[x.id]?.affinite ?? 0) < seuilPartenaireAvec(x.cotes[d], p.cotes[d]) ? prefereSonNiveau(seuilPartenaireAvec(x.cotes[d], p.cotes[d]))
        : refusPaire(t, { classement: p.classements[d], cote: p.cotes[d] }, { classement: classementDeCote(x.cotes[d], x.genre, d), cote: x.cotes[d] }),
    }))
    .sort((a, b) => (p.relations[b.partenaire.id]?.affinite ?? 0) - (p.relations[a.partenaire.id]?.affinite ?? 0));
}

const enRetraitParNom = (nom: string) => { const r = profilRegional(nom); return !!r && enRetrait(r); };

/** le nom d'un partenaire choisi (membre du club ou d'un autre club), ou null */
export const nomDuPartenaire = (p: Partie, id: string): string | null =>
  p.effectif.find(m => m.id === id)?.nom ?? (() => { const x = p.exterieurs?.find(e => e.id === id); return x ? `${x.nom} (${x.club})` : null; })();

/**
 * les membres qui accepteraient de jouer avec le joueur (affinité suffisante, bon genre) mais ne peuvent pas
 * ce tournoi-là, avec la raison : blessure, série non ouverte, écart de classement, règle des +1000
 */
export function partenairesEmpeches(p: Partie, t: Tournoi, d: Discipline): { membre: MembreClub; raison: string }[] {
  if (d === "simple") return [];
  const genre = d === "mixte" ? (p.joueur.genre === "homme" ? "femme" : "homme") : p.joueur.genre;
  const date = dateDuTableau(t, d);
  return p.effectif
    .filter(m => m.genre === genre && (!t.jeunes || m.jeune) && (p.relations?.[m.id]?.affinite ?? 0) >= SEUIL_PARTENAIRE)
    .flatMap(m => {
      const blessure = blessureDuMembre(p, m.id, date);
      const exige = seuilPartenaireAvec(m.cotes[d], p.cotes[d]);
      const raison = blessure ? `blessé${m.genre === "femme" ? "e" : ""} (${blessure.nom.toLowerCase()})`
        : (p.relations?.[m.id]?.affinite ?? 0) < exige ? prefereSonNiveau(exige)
        : t.veterans && !/^vet/i.test(m.categorie) ? "tournoi réservé aux vétérans"
        : refusPaire(t, { classement: p.classements[d], cote: p.cotes[d] }, { classement: classementsMembre(m)[d], cote: m.cotes[d] });
      return raison ? [{ membre: m, raison }] : [];
    })
    .sort((a, b) => (p.relations[b.membre.id]?.affinite ?? 0) - (p.relations[a.membre.id]?.affinite ?? 0));
}

// ---------------------------------------------------------------- tournois par équipes

export const equipeAuTournoi = (p: Partie, tournoiId: string) => (p.equipesTournoi ?? []).find(e => e.tournoiId === tournoiId);

/** le joueur est-il déjà pris ce samedi-là (tableau de tournoi, autre équipe) ? */
function prisLe(p: Partie, date: string, saufTournoi?: string): string | null {
  for (const e of p.equipesTournoi ?? []) {
    const t = tournoiDe(p, e.tournoiId);
    if (t && e.tournoiId !== saufTournoi && t.date === date) return `déjà en équipe au ${libelleTournoi(t)}`;
  }
  for (const ins of p.inscriptions) {
    const t = tournoiDe(p, ins.tournoiId);
    if (t && ins.disciplines.some(d => ins.statuts?.[d] !== "refusee" && dateDuTableau(t, d) === date)) return `déjà inscrit ce jour-là : ${libelleTournoi(t)}`;
  }
  return null;
}

/**
 * les membres qui accepteraient de faire équipe avec le joueur à ce tournoi
 * par équipes : affinité suffisante, disponibles ce jour-là, admis dans les
 * séries du tournoi, d'un genre utile au format
 */
/** l'équipe du club joue-t-elle une rencontre d'interclubs ce jour-là ? */
export function equipeJoueLe(p: Partie, equipe: number | null, date: string): boolean {
  if (equipe == null) return false;
  return !!pouleDeLEquipe(p, equipe)?.rencontres.some(r => r.date === date && [r.domicile, r.exterieur].includes(`gab-${equipe}`));
}

/**
 * un membre qui a une rencontre d'interclubs avec son équipe la veille, le
 * jour même ou le lendemain d'un tournoi par équipes : il garde son week-end
 * pour les interclubs, il ne monte ni ne rejoint d'équipe
 */
export function prisParLesInterclubs(p: Partie, m: MembreClub, t: Tournoi): boolean {
  if (m.equipe == null) return false;
  const po = pouleDeLEquipe(p, m.equipe);
  const jours = new Set([plusJours(t.date, -1), t.date, plusJours(t.date, 1)]);
  return !!po?.rencontres.some(r => jours.has(r.date) && [r.domicile, r.exterieur].includes(`gab-${m.equipe}`));
}

export function coequipiersPossibles(p: Partie, t: Tournoi): MembreClub[] {
  if (!t.parEquipes) return [];
  const genres = new Set(genresManquants(t.parEquipes.format, p.joueur.genre).flat());
  return disponibles(p, t.date)
    .filter(m => genres.has(m.genre) && !prisParLesInterclubs(p, m, t) && (p.relations?.[m.id]?.affinite ?? 0) >= seuilPartenaireAvec(valeurIC(m), Math.max(...DISCIPLINES.map(d => p.cotes[d])))
      && DISCIPLINES.some(d => t.series.includes(classementsMembre(m)[d])))
    .sort((a, b) => (p.relations[b.id]?.affinite ?? 0) - (p.relations[a.id]?.affinite ?? 0));
}

/** le joueur monte son équipe et l'inscrit (il en est le capitaine) */
export function monterEquipe(p: Partie, tournoiId: string, coequipiers: string[]): Partie {
  const t = tournoiDe(p, tournoiId);
  if (!t?.parEquipes) throw new Error("ce n'est pas un tournoi par équipes");
  if (!modifiable(p, t)) throw new Error(p.date < ouvertureInscriptions(t) ? `les inscriptions ouvrent le ${ouvertureInscriptions(t)}` : "les inscriptions sont closes");
  if (!DISCIPLINES.some(d => t.series.includes(p.classements[d]))) throw new Error(`ce tournoi est réservé aux séries ${seriesDe(t)}`);
  const ids = [...new Set(coequipiers)];
  const possibles = coequipiersPossibles(p, t);
  const membres = ids.map(id => possibles.find(m => m.id === id));
  if (membres.some(m => !m)) throw new Error("un de ces coéquipiers ne peut pas (ou ne veut pas) jouer avec toi à ce tournoi");
  if (!compositionConforme(t.parEquipes.format, [p.joueur.genre, ...membres.map(m => m!.genre)]))
    throw new Error(`il faut une équipe conforme : ${FORMATS_EQUIPE[t.parEquipes.format].libelle.toLowerCase()}${t.parEquipes.format.startsWith("quatuor") ? ", avec deux hommes et deux femmes au moins" : ""}`);
  const pris = prisLe(p, t.date, tournoiId);
  if (pris) throw new Error(pris);
  const equipe: InscriptionEquipe = { tournoiId, capitaine: "joueur", coequipiers: ids, envoyee: p.date };
  return {
    ...p, equipesTournoi: [...(p.equipesTournoi ?? []).filter(e => e.tournoiId !== tournoiId), equipe],
    journal: [...p.journal, { date: p.date, type: "tournoi", texte: `Équipe inscrite au ${libelleTournoi(t)} : toi (capitaine) avec ${membres.map(m => m!.nom).join(" et ")}.` }],
  };
}

/** les joueurs de l'équipe du joueur à un tournoi, lui compris (identifiant « joueur ») */
export function joueursDeLEquipe(p: Partie, tournoiId: string): Aligne[] {
  const e = equipeAuTournoi(p, tournoiId);
  if (!e) return [];
  return [{ ...alignementJoueur(p), id: ID_JOUEUR }, ...e.coequipiers.map(id => p.effectif.find(m => m.id === id)).filter((m): m is MembreClub => !!m)];
}

/** capitaine, le joueur fixe la composition de son équipe pour la journée */
export function definirCompositionEquipe(p: Partie, tournoiId: string, composition: Composition): Partie {
  const t = tournoiDe(p, tournoiId), e = equipeAuTournoi(p, tournoiId);
  if (!t?.parEquipes || !e) throw new Error("pas d'équipe à ce tournoi");
  if (e.capitaine !== "joueur") throw new Error("c'est le capitaine de l'équipe qui fait la composition");
  if (p.date > t.date) throw new Error("le tournoi est passé");
  const erreur = erreurComposition(t.parEquipes.format, joueursDeLEquipe(p, tournoiId), composition);
  if (erreur) throw new Error(erreur);
  return { ...p, equipesTournoi: (p.equipesTournoi ?? []).map(x => (x.tournoiId === tournoiId ? { ...x, composition } : x)) };
}

/**
 * complète une équipe au plus juste : des membres disponibles du genre qui
 * manque, de niveau voisin du premier ; null si on n'y arrive pas
 */
function completerEquipe(p: Partie, t: Tournoi, format: FormatEquipe, genres: Genre[], reference: MembreClub, exclus: Set<string>, noyau: readonly string[] = [reference.id]): MembreClub[] | null {
  const ajouts: MembreClub[] = [];
  const g = [...genres];
  // on fait équipe entre amis : d'abord les plus liés à l'équipe déjà formée (cercles, matchs ensemble), puis le niveau
  const graphe = grapheDe(p);
  const amis = new Set(noyau.flatMap(id => amisDe(p, id)));
  // quand le joueur est de l'équipe, ceux qui l'apprécient comptent aussi
  const lien = (x: MembreClub) => [...noyau, ...ajouts.map(a => a.id)].reduce((s, id) => s + (graphe.get(x.id)?.get(id) ?? 0), 0) + (amis.has(x.id) ? 2 : 0)
    + (noyau.includes(ID_JOUEUR) ? (p.relations?.[x.id]?.affinite ?? 0) / 25 : 0);
  for (let garde = 0; garde < 6 && !compositionConforme(format, g); garde++) {
    const h = g.filter(x => x === "homme").length, f = g.length - h;
    const voulu: Genre = format === "duo" ? g[0] : format === "duo-mixte" || format === "trio-mixte" ? (h === 0 ? "homme" : f === 0 ? "femme" : g[0]) : h < 2 ? "homme" : "femme";
    const m = disponibles(p, t.date)
      .filter(x => x.genre === voulu && !x.jeune === !reference.jeune && !exclus.has(x.id) && !ajouts.includes(x) && !prisParLesInterclubs(p, x, t) && DISCIPLINES.some(d => t.series.includes(classementsMembre(x)[d])))
      .sort((a, b) => lien(b) - lien(a) || Math.abs(valeurIC(a) - valeurIC(reference)) - Math.abs(valeurIC(b) - valeurIC(reference)))[0];
    if (!m) return null;
    ajouts.push(m); g.push(m.genre);
  }
  return compositionConforme(format, g) ? ajouts : null;
}

/**
 * des équipes du club parmi les adversaires : des membres avec leur
 * partenaire habituel, complétées au plus juste (on fait équipe entre amis)
 */
export function equipesDuClub(p: Partie, t: Tournoi, format: FormatEquipe, exclus: Set<string>, nombre: number): EquipeTournoi[] {
  const res: EquipeTournoi[] = [];
  const pris = new Set(exclus);
  const libres = disponibles(p, t.date);
  const admis = (x: MembreClub) => !x.jeune && !pris.has(x.id) && libres.includes(x) && !prisParLesInterclubs(p, x, t) && DISCIPLINES.some(d => t.series.includes(classementsMembre(x)[d]));
  const nomEquipe = (membres: MembreClub[]) => `GAB38 · ${membres.slice(0, 2).map(x => x.nom.split(" ").filter(y => y === y.toUpperCase()).join(" ") || x.nom).join(" / ")}`;
  // d'abord les cercles d'amis : deux amis qui jouent ce tournoi montent l'équipe, et la complètent entre amis
  const cercles = [...cerclesDe(p)].sort((a, b) => aleaDeCle(`${p.graine}|${t.id}|${a[0]}`) - aleaDeCle(`${p.graine}|${t.id}|${b[0]}`));
  for (const c of cercles) {
    if (res.length >= nombre) break;
    const dispo = c.map(id => membreDe(p, id)).filter((x): x is MembreClub => !!x && admis(x) && membreJoueCeTournoi(p, t, x));
    if (dispo.length < 2) continue;
    const [a, b] = dispo;
    if ((format === "duo" && a.genre !== b.genre) || (format === "duo-mixte" && a.genre === b.genre)) continue;
    const ajouts = completerEquipe(p, t, format, [a.genre, b.genre], a, new Set([...pris, a.id, b.id]), [a.id, b.id]);
    if (!ajouts) continue;
    const membres = [a, b, ...ajouts];
    membres.forEach(x => pris.add(x.id));
    res.push({ id: `club-${a.id}`, nom: nomEquipe(membres), joueurs: membres });
  }
  // puis des membres avec leur partenaire habituel
  for (const m of libres) {
    if (res.length >= nombre) break;
    const hab = m.partenaireHabituel ? p.effectif.find(x => x.id === m.partenaireHabituel) : undefined;
    if (m.jeune || !hab || pris.has(m.id) || pris.has(hab.id) || !disponibles(p, t.date).includes(hab) || prisParLesInterclubs(p, m, t) || prisParLesInterclubs(p, hab, t)) continue;
    if (![m, hab].every(x => DISCIPLINES.some(d => t.series.includes(classementsMembre(x)[d])))) continue;
    if ((format === "duo" && m.genre !== hab.genre) || (format === "duo-mixte" && m.genre === hab.genre)) continue;
    const ajouts = completerEquipe(p, t, format, [m.genre, hab.genre], m, new Set([...pris, m.id, hab.id]), [m.id, hab.id]);
    if (!ajouts) continue;
    const membres = [m, hab, ...ajouts];
    membres.forEach(x => pris.add(x.id));
    res.push({ id: `club-${m.id}`, nom: nomEquipe(membres), joueurs: membres });
  }
  return res;
}

/** le joueur retire son équipe (ou quitte celle d'un ami) avant la clôture */
export function quitterEquipe(p: Partie, tournoiId: string): Partie {
  const t = tournoiDe(p, tournoiId);
  if (t && !modifiable(p, t)) throw new Error("les inscriptions sont closes : impossible de se retirer");
  return { ...p, equipesTournoi: (p.equipesTournoi ?? []).filter(e => e.tournoiId !== tournoiId) };
}

/** jours avant un tournoi par équipes où un ami monte son équipe et invite le joueur */
const INVITATION_EQUIPE = 35;
/** affinité d'un ami qui pense au joueur pour son équipe */
const AFFINITE_AMI_EQUIPE = SEUIL_PARTENAIRE + 10;

/**
 * un ami qui apprécie le joueur monte une équipe pour un tournoi par équipes
 * et l'invite (une fois sur deux, s'il est libre et pas déjà inscrit) ; pour
 * un trio, il complète avec un membre de son niveau
 */
function proposerEquipe(p: Partie, date: string): Partie {
  const t = p.calendrier.find(x => x.parEquipes && plusJours(x.date, -INVITATION_EQUIPE) === date);
  if (!t?.parEquipes || equipeAuTournoi(p, t.id) || prisLe(p, t.date) || !modifiable(p, t)) return p;
  if (!DISCIPLINES.some(d => t.series.includes(p.classements[d]))) return p;
  // ses amis du groupe pensent d'abord à lui, et plus souvent
  const duGroupe = new Set(amisDe(p, ID_JOUEUR));
  const amis = coequipiersPossibles(p, t).filter(m => (p.relations[m.id]?.affinite ?? 0) >= AFFINITE_AMI_EQUIPE)
    .sort((a, b) => Number(duGroupe.has(b.id)) - Number(duGroupe.has(a.id)));
  if (aleaDeCle(`${p.graine}|${t.id}|invitation-equipe`) >= (amis.some(m => duGroupe.has(m.id)) ? 0.75 : 0.5)) return p;
  const format = t.parEquipes.format;
  for (const ami of amis) {
    // il complète au plus juste avec des membres de son niveau
    // il complète entre amis (les siens, et ceux qui apprécient le joueur), puis au niveau
    const autres = completerEquipe(p, t, format, [p.joueur.genre, ami.genre], ami, new Set([ami.id]), [ami.id, ID_JOUEUR]);
    if (!autres) continue;
    // l'ami sait que l'équipe joue en interclubs la veille ou le lendemain
    const ic = [plusJours(t.date, -1), plusJours(t.date, 1)].find(d => { const r = rencontreDuJour(p, d); return r && !r.score; });
    const note = ic ? `(Par contre il y a les interclubs ${ic < t.date ? "la veille" : "le lendemain"}, ça fera un gros week-end 😅)` : "";
    return recevoir(p, [messageInvitationEquipe(ami, autres, p.joueur.nom, libelleTournoi(t), t.date, t.id, date, note)]);
  }
  return p;
}

/**
 * le matin d'un tournoi par équipes : forfait (blessure, équipe incomplète),
 * ou les équipes sont formées et la journée commence, rencontre par rencontre
 */
function preparerJourneeEquipes(p: Partie): { partie: Partie; seances: SeanceProgrammee[] } | { partie: Partie } | null {
  const e = (p.equipesTournoi ?? []).find(x => tournoiDe(p, x.tournoiId)?.date === p.date);
  const t = e && tournoiDe(p, e.tournoiId);
  if (!e || !t?.parEquipes) return null;
  const format = t.parEquipes.format;
  if (joueurBlesseLe(p, p.date)) {
    return { partie: { ...p, journal: [...p.journal, { date: p.date, type: "tournoi", texte: `${libelleTournoi(t)} : forfait de l'équipe (blessure).` }] }, seances: [] };
  }
  const coequipiers = e.coequipiers.map(id => p.effectif.find(m => m.id === id)).filter((m): m is MembreClub => !!m && !blessureDuMembre(p, m.id, p.date));
  const nous: Aligne[] = [{ ...alignementJoueur(p), id: ID_JOUEUR }, ...coequipiers];
  if (!compositionConforme(format, nous.map(j => j.genre))) {
    return { partie: { ...p, journal: [...p.journal, { date: p.date, type: "tournoi", texte: `${libelleTournoi(t)} : un coéquipier blessé, l'équipe déclare forfait.` }] }, seances: [] };
  }
  // la composition du capitaine : celle du joueur s'il l'a faite (et qu'elle tient toujours), sinon la meilleure possible
  const choisie = e.capitaine === "joueur" && e.composition && !erreurComposition(format, nous, e.composition) ? e.composition : undefined;
  const h = creerHasard(p.hasard);
  // parmi les adversaires, quelques équipes du club, formées entre amis
  const duClub = equipesDuClub(p, t, format, new Set(e.coequipiers), Math.min(2, Math.floor(t.joueursClub / 4)));
  const equipes: EquipeTournoi[] = [
    { id: "nous", nom: `Équipe ${[p.joueur.nom, ...coequipiers.map(m => m.nom)].map(n => n.split(" ").filter(x => x === x.toUpperCase()).join(" ") || n).join(" / ")}`, joueurs: nous, ...(choisie ? { composition: choisie } : {}) },
    ...duClub,
    // les autres : de vraies équipes de la région (des amis qui jouent ensemble), sinon générées
    ...(() => {
      const pris = new Set([...p.effectif.map(m => m.nom), ...duClub.flatMap(e => e.joueurs.map(j => j.nom))]);
      return Array.from({ length: Math.max(0, t.parEquipes!.equipes - 1 - duClub.length) }, (_, k) =>
        equipeReelle(h, format, t.series, k, pris, (club: string) => attraitDuClub(club, lieuDuTournoi(t), t.gros)) ?? equipeAdverseEquipes(h, format, t.series, k, departementsAutourDe(lieuDuTournoi(t), t.gros)));
    })(),
  ];
  return { partie: { ...p, hasard: h.etat(), journeeEquipes: { date: p.date, tournoiId: t.id, hasard: h.etat(), equipes, compositions: [], revele: 0 } } };
}

/** la journée telle qu'elle se déroule avec les compositions choisies jusqu'ici */
export function bilanJourneeEquipes(p: Partie): BilanTournoiEquipes | null {
  const j = p.journeeEquipes, t = j && tournoiDe(p, j.tournoiId);
  if (!j || !t?.parEquipes) return null;
  return simulerTournoiEquipes(creerHasard(j.hasard), j.equipes, t.parEquipes.format, k => j.compositions[k] ?? undefined, (k, code) => j.matchsJoues?.[`${k}|${code}`]?.sets);
}

const matchDuJoueurEquipes = (m: MatchEquipe) => m.joueurs[0].some(x => x.id === ID_JOUEUR);

/** la rencontre de l'équipe du joueur en cours : ses matchs dans l'ordre, ceux déjà joués, et le prochain du joueur */
export function rencontreEnCoursEquipes(p: Partie): { index: number; rencontre: RencontreTournoiEquipes; reveles: number; mien: { index: number; match: MatchEquipe } | null } | null {
  const j = p.journeeEquipes;
  if (!j || j.matchsReveles == null) return null;
  const rencontre = bilanJourneeEquipes(p)?.rencontres[j.revele];
  if (!rencontre) return null;
  const i = rencontre.matchs.findIndex((m, k) => k >= j.matchsReveles! && matchDuJoueurEquipes(m) && m.joueurs[1].length > 0);
  return { index: j.revele, rencontre, reveles: j.matchsReveles, mien: i >= 0 ? { index: i, match: rencontre.matchs[i] } : null };
}

/** l'équipe entre sur le terrain, avec la composition du joueur s'il est capitaine : les matchs se jouent un par un */
export function commencerRencontreEquipes(p: Partie, composition?: Composition): Partie {
  const j = p.journeeEquipes, prochaine = prochaineRencontreEquipes(p);
  if (!j || !prochaine || j.matchsReveles != null) return p;
  verifierCompositionDuJour(p, prochaine, composition);
  const compositions = [...j.compositions];
  compositions[j.revele] = composition ?? null;
  return { ...p, journeeEquipes: { ...j, compositions, matchsReveles: 0 } };
}

function verifierCompositionDuJour(p: Partie, prochaine: NonNullable<ReturnType<typeof prochaineRencontreEquipes>>, composition?: Composition): void {
  if (!composition) return;
  if (!prochaine.capitaine) throw new Error("Seul le capitaine fixe la composition.");
  const erreur = erreurComposition(tournoiDe(p, p.journeeEquipes!.tournoiId)!.parEquipes!.format, prochaine.nous, composition);
  if (erreur) throw new Error(erreur);
}

/** le match suivant de la rencontre (celui d'un coéquipier) ; `jusquAuMien` : tous ceux qui précèdent le prochain match du joueur */
export function matchSuivantEquipes(p: Partie, jusquAuMien = false): Partie {
  const x = rencontreEnCoursEquipes(p);
  if (!x || p.journeeEquipes!.matchEnCours) return p;
  const fin = x.mien?.index ?? x.rencontre.matchs.length;
  return { ...p, journeeEquipes: { ...p.journeeEquipes!, matchsReveles: jusquAuMien ? fin : Math.min(fin, x.reveles + 1) } };
}

/** la prochaine rencontre de l'équipe du joueur (adversaire connu), ou null si la journée est finie */
export function prochaineRencontreEquipes(p: Partie): { index: number; rencontre: RencontreTournoiEquipes; nous: Aligne[]; capitaine: boolean; composition: Composition } | null {
  const j = p.journeeEquipes, b = bilanJourneeEquipes(p), t = j && tournoiDe(p, j.tournoiId);
  if (!j || !b || !t?.parEquipes || j.revele >= b.rencontres.length || b.rencontres[j.revele].jour > (j.jour ?? 0)) return null;
  const e = (p.equipesTournoi ?? []).find(x => x.tournoiId === j.tournoiId);
  const nous = j.equipes[0].joueurs;
  // la composition proposée : la dernière choisie si elle tient, sinon celle de la journée, sinon la meilleure
  const derniere = [...j.compositions].reverse().find((c): c is Composition => !!c);
  const composition = [derniere, j.equipes[0].composition].find(c => c && !erreurComposition(t.parEquipes!.format, nous, c)) ?? composerAuto(t.parEquipes.format, nous);
  return { index: j.revele, rencontre: b.rencontres[j.revele], nous, capitaine: e?.capitaine === "joueur", composition };
}

/**
 * la rencontre suivante se joue (ou se termine, si elle a commencé), avec la composition du joueur s'il
 * est capitaine ; la dernière termine la journée
 */
export function jouerRencontreDuJourEquipes(p: Partie, composition?: Composition): Partie {
  // un match commencé va au bout
  if (p.journeeEquipes?.matchEnCours) p = finirMatch(p);
  const j = p.journeeEquipes, t = j && tournoiDe(p, j.tournoiId), prochaine = prochaineRencontreEquipes(p);
  if (!j || !t?.parEquipes || !prochaine) return p;
  const compositions = [...j.compositions];
  // la rencontre commencée garde sa composition
  if (j.matchsReveles == null) {
    verifierCompositionDuJour(p, prochaine, composition);
    compositions[j.revele] = composition ?? null;
  }
  const q = { ...p, journeeEquipes: { ...j, compositions, revele: j.revele + 1, matchsReveles: undefined } };
  const b = bilanJourneeEquipes(q)!;
  if (q.journeeEquipes.revele >= b.rencontres.length) return terminerJourneeEquipes(q);
  // fin des poules, qualifiée pour le tableau final du lendemain : la journée s'arrête là
  return b.rencontres[q.journeeEquipes.revele].jour > (j.jour ?? 0) ? finirPremierJourEquipes(q) : q;
}

/** le soir du premier jour : les matchs de poule pèsent sur ce jour-là ; le tableau final reprend le lendemain matin */
function finirPremierJourEquipes(p: Partie): Partie {
  const j = p.journeeEquipes!, b = bilanJourneeEquipes(p)!, t = tournoiDe(p, j.tournoiId)!;
  const poules = b.rencontres.filter(r => r.jour === 0);
  const seances = poules.flatMap((r, k) => r.matchs.filter(matchDuJoueurEquipes).map(m => ({ id: "match-competition", duree: Math.round(35 * (j.matchsJoues?.[`${k}|${m.libelle}`]?.effort ?? 1)), discipline: m.discipline })));
  const gagnees = poules.filter(r => r.victoire).length;
  const q: Partie = {
    ...p, journeeEquipes: { ...j, revele: poules.length, matchsReveles: undefined, dernierMatch: undefined, jour: 1, date: plusJours(j.date, 1) },
    journal: [...p.journal, { date: p.date, type: "tournoi", texte: `${libelleTournoi(t)} : fin des poules (${gagnees} rencontre${gagnees > 1 ? "s" : ""} gagnée${gagnees > 1 ? "s" : ""} sur ${poules.length}), l'équipe est qualifiée pour le tableau final de demain.` }],
  };
  return finirJour(q, seances);
}

/** la fin de la journée par équipes : les rencontres restantes se jouent avec la composition de la journée */
export function terminerJourneeEquipes(p: Partie): Partie {
  if (p.journeeEquipes?.matchEnCours) p = finirMatch(p);
  const j = p.journeeEquipes, b = bilanJourneeEquipes(p), t = j && tournoiDe(p, j.tournoiId);
  if (!j || !b || !t?.parEquipes) return p;
  // le premier jour d'un tournoi sur deux jours, qualifiée : on s'arrête à la fin des poules
  if ((j.jour ?? 0) === 0 && b.rencontres.some(r => r.jour === 1)) return finirPremierJourEquipes(p);
  const e = (p.equipesTournoi ?? []).find(x => x.tournoiId === j.tournoiId);
  const coequipiers = (e?.coequipiers ?? []).map(id => membreDe(p, id)).filter((m): m is MembreClub => !!m);
  const { partie, seances } = appliquerTournoiEquipes({ ...p, journeeEquipes: null }, t, t.parEquipes.format, b, coequipiers, j.jour ?? 0, j.matchsJoues);
  return finirJour(partie, seances);
}

/**
 * le bilan d'une journée par équipes : résultats rencontre par rencontre, points de cote des matchs
 * du joueur, liens resserrés avec les coéquipiers
 */
function appliquerTournoiEquipes(p: Partie, t: Tournoi, format: FormatEquipe, bilan: BilanTournoiEquipes, coequipiers: MembreClub[], jour: 0 | 1 = 0, joues: JourneeEquipes["matchsJoues"] = {}): { partie: Partie; seances: SeanceProgrammee[] } {
  // les matchs du joueur, par discipline, avec leurs points de cote
  const mesMatchs = bilan.rencontres.flatMap((r, k) => r.matchs.filter(matchDuJoueurEquipes).map(m => ({ r, m, effort: joues[`${k}|${m.libelle}`]?.effort ?? 1 })));
  const forme = Math.round(lireForme(p.etat.forme).forme);
  const points: Partial<Cotes> = {};
  const lignes = mesMatchs.map(({ r, m }) => {
    const d = m.discipline, gagne = m.vainqueur === 0;
    const moi = m.joueurs[0].map(j => j.cotes[d]), adv = m.joueurs[1].map(j => j.cotes[d]);
    const pts = d === "simple" ? pointsMatchSimple(moi[0], adv[0], gagne)
      : pointsMatchDouble([moi[0], moi[1]], [adv[0], adv[1]], gagne)[m.joueurs[0].findIndex(j => j.id === ID_JOUEUR)];
    points[d] = (points[d] ?? 0) + pts;
    return {
      d, ligne: {
        tour: `${r.tour} · ${m.libelle}`, adversaires: m.joueurs[1].map(j => j.nom).join(" / "), cotesAdverses: adv, victoire: gagne,
        score: m.sets.map(s => `${s.a}-${s.b}`).join(" "), forme, points: pts,
      },
    };
  });
  const STADES: Record<BilanTournoiEquipes["stade"], string> = { vainqueur: "vainqueur", finale: "finale", "demi-finale": "demi-finale", "quart de finale": "quart de finale", poule: `${bilan.rangPoule}e de poule` };
  // toute la journée, rencontre par rencontre, avec les matchs des coéquipiers
  const nomDe = (j: Aligne) => (j.id === ID_JOUEUR ? p.joueur.nom : j.nom);
  const rencontres: RencontreAffichee[] = bilan.rencontres.map(r => ({
    tour: r.tour, adversaire: r.adversaire, score: r.score, victoire: r.victoire,
    matchs: r.matchs.map(m => ({
      libelle: m.libelle, nous: m.joueurs[0].map(nomDe).join(" / "), eux: m.joueurs[1].map(j => j.nom).join(" / "),
      score: m.sets.map(x => `${x.a}-${x.b}`).join(" "), victoire: m.vainqueur === 0, moi: m.joueurs[0].some(j => j.id === ID_JOUEUR),
    })),
  }));
  const groupe = `${t.id}|${t.date}`;
  const resultats: ResultatTableau[] = DISCIPLINES.flatMap(d => {
    const ls = lignes.filter(l => l.d === d).map(l => l.ligne);
    if (!ls.length) return [];
    const v = ls.filter(l => l.victoire).length;
    return [{
      // le résultat est daté du tournoi (son premier jour), même s'il s'est fini le lendemain
      date: t.date, tournoi: libelleTournoi(t), tableau: `Par équipes (${FORMATS_EQUIPE[format].libelle.toLowerCase()})`, discipline: d,
      teteDeSerie: 0, inscrits: bilan.equipes, numeroTableau: 1, nombreTableaux: 1, stade: STADES[bilan.stade],
      victoires: v, defaites: ls.length - v, points: ls.reduce((s, l) => s + l.points, 0), matchs: ls, groupe,
    }];
  });
  if (resultats.length) resultats[0] = { ...resultats[0], rencontres };
  const rencontresGagnees = bilan.rencontres.filter(r => r.victoire).length;
  const total = DISCIPLINES.reduce((s, d) => s + (points[d] ?? 0), 0);
  const texte = `${libelleTournoi(t)} : ${bilan.stade === "vainqueur" ? "l'équipe gagne le tournoi !" : `l'équipe s'arrête en ${STADES[bilan.stade]}`} (${rencontresGagnees} rencontre${rencontresGagnees > 1 ? "s" : ""} gagnée${rencontresGagnees > 1 ? "s" : ""} sur ${bilan.rencontres.length} ; tes matchs : ${lignes.filter(l => l.ligne.victoire).length} V / ${lignes.filter(l => !l.ligne.victoire).length} D, ${total >= 0 ? "+" : ""}${total} pts).`;
  let suite: Partie = {
    ...p, resultats: [...p.resultats, ...resultats],
    journal: [...p.journal,
      ...rencontres.map(r => ({ date: p.date, type: "tournoi" as const, texte: `${libelleTournoi(t)}, ${r.tour.toLowerCase()} contre ${r.adversaire} : ${r.victoire ? "gagnée" : "perdue"} ${r.score[0]}-${r.score[1]}${r.score[0] === r.score[1] ? " aux sets" : ""} (${r.matchs.map(m => `${m.libelle} ${m.victoire ? "V" : "D"}`).join(", ")}).` })),
      { date: p.date, type: "tournoi", texte }],
    pointsEnAttente: Object.fromEntries(DISCIPLINES.map(d => [d, p.pointsEnAttente[d] + (points[d] ?? 0)])) as Cotes,
    matchsSaison: Object.fromEntries(DISCIPLINES.map(d => [d, p.matchsSaison[d] + lignes.filter(l => l.d === d).length])) as Record<Discipline, number>,
    motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + pertesAdoucies(p, motivationDeLaJournee(lignes.map(l => l.ligne.victoire), bilan.stade))),
  };
  // les adversaires affrontés se dévoilent un peu plus
  suite = reperer(suite, mesMatchs.flatMap(({ m }) => m.joueurs[1].map(x => x.nom)));
  // une journée en équipe rapproche
  suite = rapprocher(suite, coequipiers.map(m => ({ id: m.id, gain: 6 })), p.date);
  // la charge du jour : les matchs joués aujourd'hui (ceux de la veille ont pesé sur la veille)
  const duJour = mesMatchs.map(({ r, effort }, i) => ({ r, effort, l: lignes[i] })).filter(x => x.r.jour === jour);
  return { partie: suite, seances: duJour.map(({ l, effort }) => ({ id: "match-competition", duree: Math.round(35 * effort), discipline: l.d })) };
}

export function desinscrire(p: Partie, tournoiId: string): Partie {
  const t = tournoiDe(p, tournoiId);
  if (t && !modifiable(p, t)) throw new Error("les inscriptions de ce tournoi sont closes : impossible de se désinscrire");
  return { ...p, inscriptions: p.inscriptions.filter(x => x.tournoiId !== tournoiId) };
}

/**
 * inscription conseillée : pour le premier week-end encore ouvert (celui de
 * la semaine prochaine), un tableau par jour dans les disciplines demandées,
 * dans les tournois ouverts à son classement. Sert aux simulations.
 */
export function inscriptionConseillee(p: Partie, disciplines: Discipline[] = ["simple", "double"]): Partie {
  const samedi = plusJours(samediDeLaSemaine(p), 7);
  if (inscriptionsDuWeekEnd(p, samedi).length) return p;
  let q = p;
  for (const d of disciplines) {
    // le plus proche d'abord, comme un joueur qui choisit son tournoi du week-end
    for (const t of [...tournoisDuWeekEnd(p, samedi)].sort((a, b) => a.distance - b.distance)) {
      if (etatInscription(q, t, d) !== "ouverte") continue;
      const actuelles = inscriptionA(q, t.id)?.disciplines ?? [];
      try { q = inscrire(q, t.id, [...actuelles, d]); break; } catch { /* jour déjà pris : tournoi suivant */ }
    }
  }
  return q;
}

// ---------------------------------------------------------------- tirage et tableaux

/**
 * les membres du club inscrits dans le même tableau que le joueur (le tournoi dit combien de joueurs du club
 * y vont, répartis entre ses disciplines) : disponibles, admis dans les séries, du bon genre ; en double et en
 * mixte avec leur partenaire habituel s'il convient, sinon avec un partenaire d'un autre club
 */
function membresAuTournoi(h: Hasard, p: Partie, t: Tournoi, d: Discipline, partenaireDuJoueur?: string): Inscrit[] {
  if (t.parEquipes || !t.joueursClub) return [];
  const date = dateDuTableau(t, d);
  const genre = d === "mixte" ? null : p.joueur.genre;
  const admis = (m: MembreClub) => (t.jeunes ? m.jeune : !m.jeune) && (!t.veterans || /^vet/i.test(m.categorie)) && t.series.includes(classementsMembre(m)[d]);
  const libres = disponibles(p, date).filter(m => m.id !== partenaireDuJoueur && admis(m) && (!genre || m.genre === genre));
  // le nombre de membres dans cette discipline : la part du tournoi qui revient à ce tableau
  const nombre = Math.min(libres.length, Math.round(t.joueursClub / Math.max(1, t.disciplines.length) / (d === "simple" ? 1 : 2) * (0.6 + 0.8 * h.suivant())));
  const pris = new Set<string>();
  const res: Inscrit[] = [];
  // les membres qui font des tournois viennent bien plus souvent (tournois par saison : base régionale, sinon historique du club)
  const activite = activiteTournois;
  // tirage pondéré sans remise : clé aléatoire élevée à la puissance 1 / poids
  const cle = (m: MembreClub) => Math.pow(aleaDeCle(`${p.graine}|${t.id}|${d}|${m.id}`), 1 / Math.max(0.05, activite(m)));
  for (const m of [...libres].sort((a, b) => cle(b) - cle(a))) {
    if (res.length >= nombre) break;
    if (pris.has(m.id)) continue;
    if (d === "simple") { res.push({ noms: [m.nom], cotes: [m.cotes.simple], niveau: m.niveau.simple, clubs: ["GAB38"] }); pris.add(m.id); continue; }
    const habituel = libres.find(x => x.id === m.partenaireHabituel && !pris.has(x.id) && (d === "mixte" ? x.genre !== m.genre : x.genre === m.genre));
    if (habituel) {
      const [a, b] = d === "mixte" && m.genre === "femme" ? [habituel, m] : [m, habituel];
      res.push({ noms: [a.nom, b.nom], cotes: [a.cotes[d], b.cotes[d]], niveau: (a.niveau[d] + b.niveau[d]) / 2, clubs: ["GAB38", "GAB38"] });
      pris.add(m.id).add(habituel.id);
    } else {
      // un partenaire d'un autre club : un vrai partenaire de la base, ou quelqu'un de ses cercles ; à défaut, un joueur d'à peu près son niveau
      const genreP = d === "mixte" ? (m.genre === "homme" ? "femme" : "homme") : m.genre;
      const reel = partenaireRegional(m, d, genreP, t, aleaDeCle(`${p.graine}|${t.id}|${m.id}|${d}|ext`));
      if (reel) {
        const [noms, cotes, clubs] = d === "mixte" && m.genre === "femme" ? [[reel.nom, m.nom], [reel.cotes[d], m.cotes[d]], [reel.club ?? "", "GAB38"]] : [[m.nom, reel.nom], [m.cotes[d], reel.cotes[d]], ["GAB38", reel.club ?? ""]];
        res.push({ noms, cotes, niveau: (m.niveau[d] + reel.cotes[d]) / 2, clubs });
        pris.add(m.id);
        continue;
      }
      const base = joueurAuChoix(h, t, d, genreP, m.cotes[d], new Set(p.effectif.map(x => x.nom)), null);
      if (base) {
        const [noms, cotes, clubs] = d === "mixte" && m.genre === "femme" ? [[base.nom, m.nom], [base.cotes[d], m.cotes[d]], [base.club ?? "", "GAB38"]] : [[m.nom, base.nom], [m.cotes[d], base.cotes[d]], ["GAB38", base.club ?? ""]];
        res.push({ noms, cotes, niveau: (m.niveau[d] + base.cotes[d]) / 2, clubs });
        pris.add(m.id);
        continue;
      }
      const autre = genererInscrit(h, "simple", genreP, [classementsMembre(m)[d]]);
      const cote = Math.max(400, m.cotes[d] + entier(h, -120, 120));
      const [noms, cotes, clubs] = d === "mixte" && m.genre === "femme" ? [[autre.noms[0], m.nom], [cote, m.cotes[d]], [autre.clubs[0], "GAB38"]] : [[m.nom, autre.noms[0]], [m.cotes[d], cote], ["GAB38", autre.clubs[0]]];
      res.push({ noms, cotes, niveau: (m.niveau[d] + cote) / 2, clubs });
      pris.add(m.id);
    }
  }
  return res;
}

/**
 * un partenaire trouvé « au choix » dans la base régionale : du bon genre, de cote voisine (± 150), hors du club,
 * plutôt d'un club proche du tournoi et sans paire attitrée ; un jeune de la même catégorie pour un tournoi jeunes
 */
export function joueurAuChoix(h: Hasard, t: Tournoi, d: Discipline, genre: Genre, cote: number, exclus: Set<string>, categorie: CategorieJeune | null): ProfilRegional | null {
  const lieu = lieuDuTournoi(t);
  const candidats = PROFILS_REGIONAUX.filter(x => x.club !== "GAB38" && x.genre === genre && !exclus.has(x.nom) && !enRetrait(x)
    && Math.abs(x.cotes[d] - cote) <= 150 && (categorie ? x.categorie === categorie : adulteOuPresque(x)));
  if (!candidats.length) return null;
  const poids = candidats.map(x => (lieu ? attraitDuClub(x.club ?? "", lieu, t.gros) : 1) * (x.etiquettes.some(e => e.startsWith("Paire attitrée")) ? 0.3 : 1));
  let r = h.suivant() * poids.reduce((a, b) => a + b, 0);
  return candidats.find((_, i) => (r -= poids[i]) < 0) ?? candidats[candidats.length - 1];
}

function tirer(h: Hasard, p: Partie, t: Tournoi, d: Discipline, choix: ChoixPartenaire = AU_CHOIX): Tirage {
  const partenaire: Partenaire | undefined = d === "simple" ? undefined : (() => {
    // un partenaire blessé d'ici le tournoi : on cherche quelqu'un au choix
    const membre = p.effectif.find(m => m.id === choix && !blessureDuMembre(p, m.id, dateDuTableau(t, d)));
    // synergie de la paire : l'affinité, et la complémentarité des styles de jeu
    if (membre) return { nom: membre.nom, cote: membre.cotes[d], niveau: membre.niveau[d], id: membre.id, synergie: synergie(p.relations?.[membre.id]?.affinite ?? 0) + complementariteAvec(p, membre.nom) };
    // un partenaire d'un autre club, avec qui le joueur a l'habitude de jouer
    const ext = p.exterieurs?.find(x => x.id === choix);
    if (ext) return { nom: ext.nom, cote: ext.cotes[d], niveau: ext.niveau[d], id: ext.id, synergie: synergie(p.relations?.[ext.id]?.affinite ?? 0) + complementariteAvec(p, ext.nom) };
    // partenaire trouvé au choix : un joueur de la région sans partenaire pour ce tournoi, d'à peu près le même niveau, et une paire qui ne se connaît pas
    const genre = d === "mixte" ? (p.joueur.genre === "homme" ? "femme" : "homme") : p.joueur.genre;
    const reel = joueurAuChoix(h, t, d, genre, p.cotes[d], new Set(p.effectif.map(m => m.nom)), t.jeunes ? categorieJeune(p) : null);
    if (reel) return { nom: reel.nom, cote: reel.cotes[d], niveau: Math.max(400, Math.round(reel.cotes[d] + gaussienne(h, 0, 100))), synergie: SYNERGIE_AU_CHOIX + complementariteAvec(p, reel.nom) };
    const cote = Math.max(400, p.cotes[d] + entier(h, -150, 150));
    const nom = genererInscrit(h, "simple", genre, ["D7"]).noms[0];
    return { nom, cote, niveau: Math.max(400, Math.round(cote + gaussienne(h, 0, 100))), synergie: SYNERGIE_AU_CHOIX + complementariteAvec(p, nom) };
  })();
  // circuit jeunes : des jeunes du territoire du circuit (Isère pour un TDJ, la ligue pour un TRJ), pas les adversaires adultes du club
  // les autres : surtout des clubs proches du lieu du tournoi (un gros tournoi attire de plus loin)
  const lieu = lieuDuTournoi(t);
  // les meilleurs viennent au championnat régional, d'où qu'ils soient dans la région
  const championnatJeunes = !!t.jeunes && t.competition === "championnat-regional";
  const departements = t.jeunes === "TDJ" || t.jeunes === "Promo" || t.jeunes === "CDJ" ? ["38"] : t.jeunes === "TRJ" || t.jeunes === "CEJ" ? DEPARTEMENTS_AURA : departementsAutourDe(lieu, t.gros);
  const c = composerTableau(h, d, p.joueur.genre, t.series, t.inscrits[d] ?? 12, partenaire ? [p.cotes[d], partenaire.cote] : [p.cotes[d]],
    // les membres du club ne viennent que comme membres (avec le sigle du club), jamais tirés de la réserve sous un ancien club
    // tournoi jeunes : les jeunes de sa catégorie (tableaux par catégorie), du territoire du circuit
    t.jeunes ? (!categorieJeune(p) ? undefined
      // championnat régional jeunes : les meilleurs jeunes de la région dans la catégorie
      : championnatJeunes ? meilleursJeunes(categorieJeune(p)!)
      : reservoirJeunes(categorieJeune(p)!, departements?.length && t.jeunes !== "autre" ? departements : undefined)) : reservoirAvecLeClub(DONNEES_CLUB.adversaires), [...(partenaire ? [partenaire.nom] : []), ...p.effectif.map(m => m.nom)], t.soiree ? TAILLES_SOIREE : undefined, t.distance, departements,
    membresAuTournoi(h, p, t, d, partenaire?.id), championnatJeunes ? { attrait: () => 1, horsRegion: false }
      : lieu ? { attrait: (club: string) => attraitDuClub(club, lieu, t.gros), horsRegion: !enAura(lieu) || t.jeunes === "CEJ" || t.jeunes === "France" } : undefined);
  return {
    nom: `${capitale(NOMS_DISCIPLINES[d])} ${c.nom}`, teteDeSerie: c.teteDeSerie, inscrits: c.adversaires.length + 1,
    numero: c.numero, nombreTableaux: c.nombreTableaux, adversaires: c.adversaires, ...(partenaire ? { partenaire } : {}),
  };
}

/** l'organisateur valide les inscriptions envoyées, et tranche les listes d'attente à la clôture */
function traiterInscriptions(p: Partie): Partie {
  const journal: Evenement[] = [];
  let change = false;
  const inscriptions = p.inscriptions.map(ins => {
    const t = tournoiDe(p, ins.tournoiId);
    if (!t || !ins.statuts) return ins;
    const statuts = { ...ins.statuts }, traitee = { ...ins.traitee };
    const clos = p.date > clotureInscriptions(t);
    for (const d of ins.disciplines) {
      const st = statuts[d];
      if (st === "envoyee" && (clos || p.date >= plusJours(ins.envoyee, DELAI_VALIDATION))) {
        statuts[d] = "validee"; traitee[d] = p.date; change = true;
        journal.push({ date: p.date, type: "inscription", texte: `Inscription validée : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` });
      } else if (st === "recherche" && clos) {
        const trouve = aleaDeCle(`${p.graine}|${t.id}|${d}|partenaire`) < CHANCE_PARTENAIRE_AU_CHOIX;
        statuts[d] = trouve ? "validee" : "refusee"; traitee[d] = p.date; change = true;
        journal.push({
          date: p.date, type: "inscription",
          texte: trouve ? `Partenaire trouvé au choix : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` : `Pas de partenaire trouvé : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.`,
        });
      } else if (st === "attente" && clos) {
        const retenu = aleaDeCle(`${p.graine}|${t.id}|${d}|attente`) < CHANCE_LISTE_ATTENTE
          && (ins.partenaires?.[d] !== AU_CHOIX || aleaDeCle(`${p.graine}|${t.id}|${d}|partenaire`) < CHANCE_PARTENAIRE_AU_CHOIX);
        statuts[d] = retenu ? "validee" : "refusee"; traitee[d] = p.date; change = true;
        journal.push({
          date: p.date, type: "inscription",
          texte: retenu ? `Repêché sur liste d'attente : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.` : `Non retenu (liste d'attente) : ${libelleTournoi(t)}, ${NOMS_DISCIPLINES[d]}.`,
        });
      }
    }
    return { ...ins, statuts, traitee };
  });
  return change ? { ...p, inscriptions, journal: [...p.journal, ...journal] } : p;
}

/** tirage des tableaux du week-end à venir (le lundi de la semaine du tournoi) */
function effectuerTirages(p: Partie): Partie {
  // le lundi : tirage des tournois de la semaine (soirées) et du week-end
  const samedi = samediDeLaSemaine(p);
  const aTirer = p.inscriptions.filter(x => {
    const t = tournoiDe(p, x.tournoiId);
    return t && t.date >= p.date && t.date <= samedi && disciplinesRetenues(x).some(d => !x.tirages?.[d]);
  });
  if (!aTirer.length) return p;
  const h = creerHasard(p.hasard);
  const journal: Evenement[] = [];
  const convocations: Message[] = [];
  const inscriptions = p.inscriptions.map(ins => {
    if (!aTirer.includes(ins)) return ins;
    const t = tournoiDe(p, ins.tournoiId)!;
    const tirages = { ...ins.tirages };
    for (const d of disciplinesRetenues(ins)) {
      if (tirages[d] || !peutSInscrire(p.classements[d], t)) continue;
      const tirage = tirer(h, p, t, d, ins.partenaires?.[d]);
      tirages[d] = tirage;
      journal.push({
        date: p.date, type: "tirage",
        texte: `Tirage, ${libelleTournoi(t)} (${dateDuTableau(t, d) === t.date ? "samedi" : "dimanche"}) : ${tirage.nom}, tête de série n°${tirage.teteDeSerie} sur ${tirage.inscrits}.`,
      });
      convocations.push(messageConvocation(t, tirage.nom, jourEnClair(dateDuTableau(t, d)), p.date, tirage.teteDeSerie, tirage.inscrits));
    }
    return { ...ins, tirages };
  });
  return recevoir({ ...p, inscriptions, hasard: h.etat(), journal: [...p.journal, ...journal] }, convocations);
}

/** tableau du joueur ce jour-là, s'il en a un */
function tableauDuJour(p: Partie, date: string): { ins: Inscription; t: Tournoi; d: Discipline } | null {
  // tournois du week-end et soirées en semaine
  for (const ins of p.inscriptions) {
    const t = tournoiDe(p, ins.tournoiId)!;
    const d = disciplinesRetenues(ins).find(x => dateDuTableau(t, x) === date);
    if (d) return { ins, t, d };
  }
  return null;
}

/** le matin d'un jour de tournoi : le tableau est simulé et la journée commence */
function preparerJournee(p: Partie, date: string): Partie {
  const jour = tableauDuJour(p, date);
  if (!jour) return p;
  const { ins, t, d } = jour;
  if (!peutSInscrire(p.classements[d], t)) {
    return { ...p, journal: [...p.journal, { date, type: "tournoi", texte: `${libelleTournoi(t)} : inscription en ${NOMS_DISCIPLINES[d]} refusée, classé${accord(p)} ${p.classements[d]} (séries ${seriesDe(t)}).` }] };
  }
  const h = creerHasard(p.hasard);
  const tirage = ins.tirages?.[d] ?? tirer(h, p, t, d, ins.partenaires?.[d]);
  const joueur: JoueurInscrit = {
    nom: p.joueur.nom, attributs: p.etat.attributs, genre: p.joueur.genre,
    forme: p.etat.forme, formeReference: formeDeReference(date), cote: p.cotes[d],
    ...(tirage.partenaire ? { partenaire: tirage.partenaire, synergie: tirage.partenaire.synergie ?? 0 } : {}),
    mental: {
      sangFroid: p.etat.attributs.sangFroid, experience: experienceDuJoueur(p).tournoi, ...(t.gab ? { domicile: true } : {}), ...(ins.coach ? { coach: true } : {}), allegement: atout(p, "grands-jours"),
    },
    atouts: { recuperation: atout(p, "endurant"), outsider: atout(p, "tombeur") },
    ajustementJour: (verreLaVeille(p, date) ? MALUS_VERRE_VEILLE : 0) + encouragementDuClub(p, t) + effetMatch(p.motivation ?? MOTIVATION_DEPART),
  };
  const cfg: ConfigTableau = {
    nom: tirage.nom, discipline: d, genre: p.joueur.genre, series: t.series,
    inscrits: tirage.inscrits, format: t.soiree ? "poule-unique" : "poules", competition: t.competition, jours: 1,
  };
  const hasardAvant = h.etat();
  const resultat = simulerTableau(h, cfg, joueur, tirage.adversaires);
  // les matchs qui précèdent le premier match du joueur sont déjà joués quand il entre sur le terrain
  const premier = resultat.matchs.findIndex(estMatchDuJoueur);
  const verre = [
    ...(verreLaVeille(p, date) ? [{ date, type: "info" as const, texte: "Le verre d'hier soir se fait sentir : un peu moins frais ce matin." }] : []),
    ...(encouragementDuClub(p, t) ? [{ date, type: "info" as const, texte: auDeplacementClub(p, t) ? "Week-end déplacement club : tout le GAB est là, l'ambiance du gîte te porte !" : "Le club est venu en nombre : leurs encouragements te portent !" }] : []),
  ];
  return {
    ...p, hasard: h.etat(), journal: verre.length ? [...p.journal, ...verre] : p.journal,
    journee: { date, tournoiId: t.id, discipline: d, tirage, resultat, revele: Math.max(0, premier), rejeu: { hasard: hasardAvant, cfg, joueur } },
  };
}

const estMatchDuJoueur = (m: MatchJoue) => m.a.joueur || m.b.joueur;

/** joue le prochain match du joueur (et les autres matchs du tableau qui le précèdent) */
export function jouerProchainMatch(p: Partie): Partie {
  const j = p.journee;
  if (!j) return p;
  if (j.matchEnCours) return finirMatch(p);
  const matchs = j.resultat.matchs;
  let revele = j.revele;
  while (revele < matchs.length && !estMatchDuJoueur(matchs[revele])) revele++;
  revele = Math.min(matchs.length, revele + 1);
  // s'il ne reste plus de match du joueur, le reste du tableau se termine
  if (!matchs.slice(revele).some(estMatchDuJoueur)) revele = matchs.length;
  // tous les matchs qui précèdent son prochain match se jouent (autres poules, quarts de finale…) :
  // son adversaire est alors connu, et le tableau final se remplit au fur et à mesure
  while (revele < matchs.length && !estMatchDuJoueur(matchs[revele])) revele++;
  return { ...p, journee: { ...j, revele } };
}

/** prochain match à jouer par le joueur dans la journée en cours (null s'il n'en a plus) */
export function prochainMatchDuJoueur(p: Partie): MatchJoue | null {
  const j = p.journee;
  if (!j) return null;
  return j.resultat.matchs.slice(j.revele).find(estMatchDuJoueur) ?? null;
}

/** « Champion départemental vétérans de simple », « Championne régionale jeunes de double », « Champion de l'Isère de mixte » */
export function nomDuTitre(t: Tournoi, d: Discipline, genre: Genre, niveau: "departemental" | "regional"): string {
  const f = genre === "femme";
  const public_ = t.veterans ? " vétérans" : t.jeunes ? " jeunes" : "";
  const echelon = niveau === "regional" ? (f ? "régionale" : "régional") : (f ? "départementale" : "départemental");
  return `Champion${f ? "ne" : ""} ${echelon}${public_} de ${NOMS_DISCIPLINES[d].toLowerCase()}`;
}

/** applique la journée de tournoi terminée : résultats, points en attente, journal ; renvoie les matchs comme séances */
function appliquerJournee(p: Partie, j: JourneeTournoi): { partie: Partie; matchs: SeanceProgrammee[] } {
  const t = tournoiDe(p, j.tournoiId)!;
  const d = j.discipline, r = j.resultat, tirage = j.tirage;
  const mesMatchs = r.matchs.filter((m): m is MatchJoue & { pointsJoueur: number } => m.pointsJoueur != null);
  // une soirée conviviale : des matchs courts et sans enjeu, une charge bien plus légère qu'en tournoi
  const matchs = mesMatchs.map(m => ({ id: "match-competition", duree: Math.round(m.duree * (m.effort ?? 1) * (t.soiree ? PART_CHARGE_SOIREE : 1)), discipline: d }));
  const resultat: ResultatTableau = {
    date: j.date, tournoi: libelleTournoi(t), tableau: tirage.nom, discipline: d, stade: r.stade,
    teteDeSerie: tirage.teteDeSerie, inscrits: tirage.inscrits, numeroTableau: tirage.numero, nombreTableaux: tirage.nombreTableaux,
    victoires: r.victoires, defaites: r.defaites, points: r.pointsCote,
    matchs: mesMatchs.map(m => {
      const jeSuisA = m.a.joueur, adv = jeSuisA ? m.b : m.a;
      return {
        tour: m.tour, adversaires: adv.noms.join(" / "), cotesAdverses: adv.cotes,
        victoire: (m.vainqueur === "a") === jeSuisA,
        score: m.sets.map(s => (jeSuisA ? `${s.a}-${s.b}` : `${s.b}-${s.a}`)).join(" "),
        forme: Math.round(m.formeJoueur ?? 0), points: m.pointsJoueur,
      };
    }),
  };
  // ce que les résultats apportent au joueur
  const vus = mesMatchs.map(m => versMatchDuJoueur(m, p.joueur.genre, d));
  const attributs = { ...p.etat.attributs };
  const effets: string[] = [];
  for (const v of vus) {
    const effet = effetDuMatch(v, attributs);
    if (!effet) continue;
    const parts = (Object.entries(effet.gains) as [Attribut, number][]).filter(([, g]) => g >= 0.01)
      .map(([a, g]) => { attributs[a] = Math.min(100, attributs[a] + g); return `+${g.toFixed(2)} ${INFOS_ATTRIBUTS[a].nom.toLowerCase()}`; });
    if (parts.length) effets.push(`${effet.raison[0].toUpperCase()}${effet.raison.slice(1)} : ${parts.join(", ")}`);
  }
  if (effets.length) resultat.effets = effets;
  resultat.matchs.forEach((m, i) => { m.chances = Math.round(vus[i].chances * 100); });
  // championnat : le vainqueur de la première série est champion
  const niveauTitre = r.stade === "vainqueur" && tirage.numero === 1
    ? (t.competition === "championnat-departemental" ? "departemental" : t.competition === "championnat-regional" ? "regional" : undefined) : undefined;
  if (niveauTitre) resultat.titre = nomDuTitre(t, d, p.joueur.genre, niveauTitre);
  // succès
  const historiqueMatchs = [...(p.historiqueMatchs ?? []), ...vus];
  // chaque adversaire affronté se dévoile un peu plus
  const reperage = reperer(p, mesMatchs.flatMap(m => (m.a.joueur ? m.b : m.a).noms)).reperage;
  const nouveaux = succesDebloques((p.succes ?? []).map(x => x.id), {
    tousLesMatchs: historiqueMatchs, matchsDuJour: vus, stade: r.stade, teteDeSerie: tirage.teteDeSerie,
    tableauxJoues: tableauxDeTournoi(p.resultats).length + 1, meilleurClassement: meilleurClassement(p),
    ...(niveauTitre ? { titre: niveauTitre } : {}), lendemainDeVerre: verreLaVeille(p, j.date),
  });
  const bilan = r.stade === "vainqueur" ? "remporte le tableau" : r.stade === "poule" ? "sort en poule" : /^\d/.test(r.stade) ? `termine ${r.stade}` : `s'arrête en ${r.stade}`;
  // jouer ensemble : les victoires rapprochent, les séries de défaites éloignent
  const partenaireClub = tirage.partenaire?.id;
  let relations = p.relations ?? {};
  const evenementsRelation: Evenement[] = [];
  if (partenaireClub) {
    const effet = journeeEnPaire(relations[partenaireClub], vus.map(v => v.victoire), r.stade);
    const maj = renforcer(relations, [{ id: partenaireClub, gain: effet.gain, matchs: mesMatchs.length, victoires: vus.filter(v => v.victoire).length, serieDefaites: effet.serieDefaites }], j.date, false);
    relations = maj.relations;
    const nom = tirage.partenaire!.nom;
    evenementsRelation.push({ date: j.date, type: "relation", texte: `Affinité avec ${nom} : ${effet.gain >= 0 ? "+" : ""}${effet.gain} (${Math.round(relations[partenaireClub].affinite)}).` });
    if (maj.partenairesPerdus.length) evenementsRelation.push({ date: j.date, type: "relation", texte: `${nom} n'a plus envie de jouer en tournoi avec toi pour l'instant.` });
  }
  // le téléphone : l'entraîneur salue une belle performance, le groupe du club un titre
  const gagnes = resultat.matchs.filter(m => m.victoire && m.chances != null).sort((a, b) => a.chances! - b.chances!);
  const bilanTournoi = {
    tournoi: libelleTournoi(t), tableau: tirage.nom, stade: r.stade, victoires: r.victoires, defaites: r.defaites, points: r.pointsCote,
    teteDeSerie: tirage.teteDeSerie, ...(gagnes[0] ? { plusBelleVictoire: { adversaires: gagnes[0].adversaires, chances: gagnes[0].chances! } } : {}),
  };
  const messages = [...(p.messages ?? []), ...[messageEntraineur(p.joueur.nom, bilanTournoi, j.date), messageTitreGroupe(p.joueur.nom, bilanTournoi, j.date, p.effectif ?? [])]
    .filter((m): m is Message => m !== null)];
  // circuits jeunes : des points selon le résultat (une seule fois par tournoi : le premier tableau joué compte)
  const circuit = t.jeunes === "TDJ" || t.jeunes === "TRJ" ? t.jeunes : null;
  const ptsCircuit = circuit ? pointsCircuit(r.stade, mesMatchs.filter(m => m.tour.startsWith("poule") && (m.vainqueur === "a") === m.a.joueur).length) : 0;
  const dejaCompte = circuit ? p.resultats.filter(x => x.date === j.date || x.date === plusJours(j.date, -1)).some(x => x.tournoi === libelleTournoi(t)) : false;
  const circuitsJeunes = circuit && !dejaCompte ? { ...(p.circuitsJeunes ?? {}), [circuit]: (p.circuitsJeunes?.[circuit] ?? 0) + ptsCircuit } : p.circuitsJeunes;
  return {
    partie: {
      ...p,
      relations,
      messages,
      // chaque succès débloqué donne des points à placer
      etat: { ...p.etat, attributs, points: (p.etat.points ?? 0) + nouveaux.reduce((s, x) => s + x.points, 0) },
      historiqueMatchs, reperage,
      motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + pertesAdoucies(p, motivationDeLaJournee(vus.map(v => v.victoire), r.stade)) + nouveaux.length * MOTIVATION.succes),
      succes: [...(p.succes ?? []), ...nouveaux.map(x => ({ id: x.id, date: j.date }))],
      pointsEnAttente: { ...p.pointsEnAttente, [d]: p.pointsEnAttente[d] + r.pointsCote },
      matchsSaison: { ...p.matchsSaison, [d]: p.matchsSaison[d] + mesMatchs.length },
      resultats: [...p.resultats, resultat],
      ...(circuitsJeunes ? { circuitsJeunes } : {}),
      ...(resultat.titre ? { titres: [...(p.titres ?? []), { nom: resultat.titre, date: j.date, saison: p.saison ?? 0 }] } : {}),
      journal: [...p.journal,
        ...(resultat.titre ? [{ date: j.date, type: "succes" as const, texte: `🏆 ${resultat.titre} !` }] : []),
        ...(circuit && !dejaCompte ? [{ date: j.date, type: "tournoi" as const, texte: `Circuit ${circuit === "TDJ" ? "départemental" : "régional"} jeunes : +${ptsCircuit} pts (total ${circuitsJeunes![circuit]}).` }] : []),
        { date: j.date, type: "tournoi", texte: `${libelleTournoi(t)}, ${tirage.nom} : ${bilan} (${r.victoires} V / ${r.defaites} D, ${r.pointsCote >= 0 ? "+" : ""}${r.pointsCote} pts).` },
        ...effets.map(e => ({ date: j.date, type: "progres" as const, texte: e })),
        ...nouveaux.map(x => ({ date: j.date, type: "succes" as const, texte: `Succès débloqué : ${nomDuSucces(x.nom, p.joueur.genre)} (${x.description.toLowerCase()}) · +${x.points} points à placer.` })),
        ...evenementsRelation],
      journee: null,
    },
    matchs,
  };
}

// ---------------------------------------------------------------- classement

/** mise à jour hebdomadaire du classement (nuit du mercredi au jeudi) */
function miseAJourClassement(p: Partie, date: string): Partie {
  const brutes = Object.fromEntries(DISCIPLINES.map(d => [d, p.cotes[d] + p.pointsEnAttente[d]])) as Cotes;
  const cotes = ajusterCotes(brutes, p.joueur.genre);
  const classements = classementsDe(cotes, p.joueur.genre);
  const journal: Evenement[] = [];
  for (const d of DISCIPLINES) {
    const avant = p.classements[d], apres = classements[d];
    if (avant !== apres) {
      const monte = rangClassement(apres) > rangClassement(avant);
      journal.push({ date, type: "classement", texte: `${monte ? "Montée" : "Descente"} en ${apres} en ${NOMS_DISCIPLINES[d]} (cote ${cotes[d]}).` });
    }
  }
  const suite: Partie = {
    ...p, cotes, classements, pointsEnAttente: zeros(), journal: [...p.journal, ...journal],
    historiqueCotes: [...(p.historiqueCotes ?? []).filter(x => x.date !== date), { date, cotes }],
  };
  // créneaux nouvellement accessibles
  const avantAcces = new Set(creneauxAccessibles(profilAcces(p)).map(c => c.id));
  for (const c of creneauxAccessibles(profilAcces(suite)).filter(c => !avantAcces.has(c.id) && c.seance === "club-dirige"))
    suite.journal.push({ date, type: "creneau", texte: `Nouveau créneau accessible : ${c.nom}, ${c.debut}-${c.fin}.` });
  // objectifs de carrière
  const atteints = [...suite.objectifsAtteints];
  const verifier = (id: string, ok: boolean) => {
    if (ok && !atteints.includes(id)) {
      atteints.push(id);
      const o = OBJECTIFS_CLUB.find(x => x.id === id)!;
      suite.journal.push({ date, type: "objectif", texte: `Objectif atteint : ${o.nom}${o.debloque ? ` (débloque ${o.debloque})` : ""}.` });
    }
  };
  verifier("r5", rangClassement(meilleurClassement(suite)) >= rangClassement("R5"));
  verifier("n3", rangClassement(meilleurClassement(suite)) >= rangClassement("N3"));
  const nouveaux = succesDebloques((suite.succes ?? []).map(x => x.id), {
    tousLesMatchs: suite.historiqueMatchs ?? [], matchsDuJour: [], tableauxJoues: tableauxDeTournoi(suite.resultats).length, meilleurClassement: meilleurClassement(suite),
  });
  for (const x of nouveaux) suite.journal.push({ date, type: "succes", texte: `Succès débloqué : ${nomDuSucces(x.nom, p.joueur.genre)} (${x.description.toLowerCase()}) · +${x.points} points à placer.` });
  const bonus = nouveaux.reduce((s, x) => s + x.points, 0);
  return {
    ...suite, objectifsAtteints: atteints, succes: [...(suite.succes ?? []), ...nouveaux.map(x => ({ id: x.id, date }))],
    ...(bonus ? { etat: { ...suite.etat, points: (suite.etat.points ?? 0) + bonus }, motivation: borneMotivation((suite.motivation ?? MOTIVATION_DEPART) + nouveaux.length * MOTIVATION.succes) } : {}),
  };
}

// ---------------------------------------------------------------- jour par jour

/** rencontres d'interclubs du jour : résultats, points de cote des joueurs du club, journal */
function jouerInterclubsDuJour(p: Partie, date: string): Partie {
  if (!p.interclubs?.poules.some(po => po.rencontres.some(r => r.date === date && !r.jouee))) return p;
  const { interclubs, points, jouees, hasard } = simulerInterclubs(p, date);
  return appliquerInterclubs(p, date, interclubs, points, jouees, hasard);
}

/** simule les rencontres d'interclubs d'une date (le joueur dans son équipe s'il est disponible) */
function simulerInterclubs(p: Partie, date: string) {
  const h = creerHasard(p.hasard);
  const equipe = equipeDuJour(p, date);
  const present = rencontreDuJoueur(p, date) && !planDuJour(p, date).tableau && !joueurBlesseLe(p, date) && !(equipe != null && interditEnEquipe(p, equipe));
  const r = jouerRencontres(h, p.interclubs, disponiblesIC(p, date), date, present ? { equipe: equipeDuJour(p, date)!, aligne: alignementJoueur(p, date) } : undefined, p.compositionsIC ?? {});
  return { ...r, hasard: h.etat() };
}

/** applique les rencontres jouées : interclubs, cotes des membres, points et matchs du joueur, journal */
function appliquerInterclubs(
  p: Partie, date: string, resultats: Interclubs, points: Map<string, Partial<Cotes>>,
  joueesDuJour: { poule: PouleIC; rencontre: RencontreIC }[], hasardDuJour: number,
): Partie {
  // résultats définitifs : mixtes en or, puis la suite du calendrier (phase 2, barrages, phase finale)
  const hs = creerHasard(hasardDuJour);
  const equipeDuJoueur = equipeDuJour(p, date);
  const interclubs = suiteDuCalendrier(hs, resultats, p.effectif, equipeDuJoueur != null ? { equipe: equipeDuJoueur, aligne: alignementJoueur(p, date) } : undefined);
  const hasard = hs.etat();
  const jouees = joueesDuJour.map(({ poule, rencontre }) => {
    const po = interclubs.poules.find(x => x.equipeGab === poule.equipeGab)!;
    return { poule: po, rencontre: po.rencontres.find(r => r.id === rencontre.id) ?? rencontre };
  });
  const effectif = p.effectif.map(m => {
    const pts = points.get(m.id);
    if (!pts) return m;
    const cotes = { ...m.cotes };
    for (const d of DISCIPLINES) cotes[d] += pts[d] ?? 0;
    return { ...m, cotes: ajusterCotes(cotes, m.genre) };
  });
  const journal: Evenement[] = jouees.map(({ poule, rencontre: r }): Evenement | null => {
    const gabDomicile = poule.equipes.find(e => e.id === r.domicile)!.gab != null;
    if (!gabDomicile && poule.equipes.find(e => e.id === r.exterieur)!.gab == null) return null;
    const [pour, contre] = gabDomicile ? r.score! : [r.score![1], r.score![0]];
    const adv = nomEquipe(poule, gabDomicile ? r.exterieur : r.domicile);
    const issue = pour > contre ? "victoire" : pour === contre ? "match nul" : "défaite";
    return { date, type: "interclubs", texte: `Interclubs ${poule.division}, équipe ${poule.equipeGab} : ${issue} ${pour}-${contre} contre ${adv}.` };
  }).filter((e): e is Evenement => e !== null);
  // les matchs du joueur : points de cote (comptés mercredi soir) et matchs de la saison
  const ptsJoueur = points.get(ID_JOUEUR) ?? {};
  const mesMatchs = jouees.flatMap(({ rencontre }) => (rencontre.matchs ?? []).filter(m => m.joueurs.some(c => c.includes(ID_JOUEUR))));
  if (mesMatchs.length) {
    const recit = mesMatchs.map(m => {
      const camp = m.joueurs[0].includes(ID_JOUEUR) ? 0 : 1;
      const score = m.sets.map(x => (camp === 0 ? `${x.a}-${x.b}` : `${x.b}-${x.a}`)).join(" ");
      return `${m.code} ${m.vainqueur === camp ? "gagné" : "perdu"} ${score} contre ${m.noms[1 - camp].join(" / ")}`;
    }).join(" ; ");
    const total = DISCIPLINES.reduce((t, d) => t + (ptsJoueur[d] ?? 0), 0);
    journal.push({ date, type: "interclubs", texte: `Tes matchs : ${recit} (${total >= 0 ? "+" : ""}${total} pts).` });
  }
  // un dépannage : concluant si le joueur gagne au moins la moitié de ses matchs ; le capitaine s'en souviendra à l'intersaison
  let selection = p.selection, depannage = p.depannage;
  if (p.depannage?.date === date && p.depannage.renfort) {
    journal.push({ date, type: "interclubs", texte: `Renfort en équipe ${p.depannage.equipe} : ta place dans l'équipe ${p.equipe} reste acquise.` });
    depannage = null;
  } else if (p.depannage?.date === date) {
    const gagnes = mesMatchs.filter(m => m.vainqueur === (m.joueurs[0].includes(ID_JOUEUR) ? 0 : 1)).length;
    const concluant = mesMatchs.length > 0 && gagnes * 2 >= mesMatchs.length;
    if (concluant) {
      const avant = p.selection ?? SELECTION_INITIALE, e = p.depannage.equipe;
      selection = { ...avant, depannagesConcluants: { ...avant.depannagesConcluants, [e]: (avant.depannagesConcluants?.[e] ?? 0) + 1 } };
    }
    journal.push({
      date, type: "objectif",
      texte: concluant ? `Dépannage en équipe ${p.depannage.equipe} : réussi (${gagnes} victoire${gagnes > 1 ? "s" : ""} sur ${mesMatchs.length}). Les titulaires reprennent leur place, mais le capitaine s'en souviendra à l'intersaison.`
        : `Dépannage en équipe ${p.depannage.equipe} : ${mesMatchs.length ? `${gagnes} victoire${gagnes > 1 ? "s" : ""} sur ${mesMatchs.length}, pas encore assez pour convaincre` : "finalement remplaçant"}.`,
    });
    depannage = null;
  }
  // les rencontres jouées, dans la liste des résultats : une ligne par rencontre et par discipline
  const resultatsIC: ResultatTableau[] = jouees.flatMap(({ poule, rencontre: r }) => {
    const k = (r.matchs ?? []).find(m => m.joueurs[0].includes(ID_JOUEUR)) ? 0 : 1;
    const miens = (r.matchs ?? []).filter(m => m.joueurs[k].includes(ID_JOUEUR));
    if (!miens.length) return [];
    const adversaire = nomEquipe(poule, k === 0 ? r.exterieur : r.domicile);
    const disc = (code: string): Discipline => (code.startsWith("S") ? "simple" : code.startsWith("DX") || code === "MO" ? "mixte" : "double");
    return DISCIPLINES.flatMap(d => {
      const ms = miens.filter(m => disc(m.code) === d);
      if (!ms.length) return [];
      const lignes = ms.map(m => ({
        tour: m.code, adversaires: m.noms[1 - k].join(" / "), cotesAdverses: m.cotes[1 - k], victoire: m.vainqueur === k,
        score: m.sets.length ? m.sets.map(x => (k === 0 ? `${x.a}-${x.b}` : `${x.b}-${x.a}`)).join(" ") : "forfait",
        forme: Math.round(lireForme(p.etat.forme).forme), points: m.points?.[ID_JOUEUR] ?? pointsDuMatch(m, k)[ID_JOUEUR] ?? 0,
      }));
      const v = lignes.filter(l => l.victoire).length;
      const [pour, contre] = k === 0 ? r.score! : [r.score![1], r.score![0]];
      return [{
        date, tournoi: `Interclubs ${poule.division} · équipe ${poule.equipeGab} ${k === 0 ? "contre" : "chez"} ${adversaire}`,
        tableau: ms.map(m => m.code).join(" + "), discipline: d, teteDeSerie: 0, inscrits: 0, numeroTableau: 1, nombreTableaux: 1,
        stade: `${pour > contre ? "victoire" : pour === contre ? "nul" : "défaite"} ${pour}-${contre}`, victoires: v, defaites: lignes.length - v,
        points: lignes.reduce((s, l) => s + l.points, 0), matchs: lignes, interclubs: true,
      }];
    });
  });
  // les rencontres jouées comptent pour le brûlage
  // chaque rencontre où il a joué compte, même quand l'équipe en joue deux dans la journée
  const equipeJouee = equipeDuJour(p, date);
  const jouePour = jouees.filter(({ rencontre }) => (rencontre.matchs ?? []).some(m => m.joueurs.some(c => c.includes(ID_JOUEUR)))).length;
  const compteurIC = jouePour && equipeJouee != null
    ? Array.from({ length: jouePour }).reduce<CompteurIC>(c => compterRencontre(c, equipeJouee, date), p.compteurIC ?? COMPTEUR_VIDE) : p.compteurIC;
  const parDiscipline = (d: Discipline) => mesMatchs.filter(m => (m.code.startsWith("S") ? "simple" : m.code.startsWith("DX") || m.code === "MO" ? "mixte" : "double") === d).length;
  return {
    ...p, hasard, interclubs, effectif, journal: [...p.journal, ...journal], selection, depannage, ...(compteurIC ? { compteurIC } : {}),
    resultats: [...p.resultats, ...resultatsIC],
    matchsIC: (p.matchsIC ?? 0) + mesMatchs.length,
    pointsEnAttente: Object.fromEntries(DISCIPLINES.map(d => [d, p.pointsEnAttente[d] + (ptsJoueur[d] ?? 0)])) as Cotes,
    matchsSaison: Object.fromEntries(DISCIPLINES.map(d => [d, p.matchsSaison[d] + parDiscipline(d)])) as Record<Discipline, number>,
  };
}

/** créneaux du club suivis ce jour-là par le joueur */
export function creneauxSuivisLe(p: Partie, date: string) {
  if (enTreve(date)) return [];
  const { creneaux } = programmeDuJour(p, date);
  if (stageDuJour(p, date)) return [];
  return creneauxDisponibles(p).filter(c => c.jour === jourSemaine(date) && creneaux.includes(c.id) && creneauTenuLe(p, c, date));
}

/** séances du jour : le joueur joue avec quelques membres présents, l'affinité monte */
function seancesEnClub(p: Partie, date: string): Partie {
  const creneaux = creneauxSuivisLe(p, date);
  if (!creneaux.length || !p.effectif) return p;
  const valeur = valeurIC({ cotes: p.cotes });
  let relations = p.relations ?? {};
  const nouveaux: string[] = [];
  const amis = new Set(amisDe(p, ID_JOUEUR));
  let avecAmis = false;
  for (const c of creneaux) {
    const gains = rencontresDeSeance(disponibles(p, date), c.id, date, p.graine, valeur, p.joueur.profil === "jeune").map(g => ({ ...g, gain: g.gain * (1 + atout(p, "copain")) }));
    if (gains.some(g => amis.has(g.id))) avecAmis = true;
    const r = renforcer(relations, gains, date);
    // les amis de ceux avec qui il a joué, qu'il connaît déjà, l'apprécient un peu plus aussi
    const parAmis = renforcer(r.relations, gainsDesAmis(p, r.relations, gains), date, false);
    relations = parAmis.relations;
    nouveaux.push(...r.nouveauxPartenaires, ...parAmis.nouveauxPartenaires);
  }
  const journal: Evenement[] = nouveaux.map(id => {
    const m = p.effectif.find(x => x.id === id)!;
    return { date, type: "relation", texte: `${m.nom} accepte désormais de jouer en tournoi avec toi (affinité ${SEUIL_PARTENAIRE}).` };
  });
  const whatsapp = nouveaux.map(id => messagePartenaire(p.effectif.find(x => x.id === id)!, p.joueur.genre, p.joueur.nom, date));
  // s'entraîner avec ses amis du groupe : l'ambiance remonte un peu le moral
  const motivation = avecAmis ? borneMotivation((p.motivation ?? MOTIVATION_DEPART) + MORAL_SEANCE_AMIS) : p.motivation;
  return recevoir({ ...p, relations, ...(motivation != null ? { motivation } : {}), journal: journal.length ? [...p.journal, ...journal] : p.journal }, whatsapp);
}

/** ce que les succès de la vie du club regardent, au soir de cette date */
export function vieAuClub(p: Partie, date: string): VieAuClub {
  const passees = (p.social?.sorties ?? []).filter(x => x.date <= date && x.participants.length);
  const groupes = new Set(GROUPES.map(g => g.fil));
  // les membres du club seulement : un partenaire d'un autre club ne compte pas
  const liens = Object.entries(p.relations ?? {}).filter(([id]) => p.effectif.some(m => m.id === id)).map(([, r]) => r);
  const max = (xs: number[]) => xs.reduce((a, b) => Math.max(a, b), 0);
  return {
    verres: passees.filter(x => !groupes.has(x.fil)).length,
    tablee: max(passees.filter(x => x.proposeParJoueur).map(x => x.participants.length)),
    sorties: passees.filter(x => groupes.has(x.fil)).length,
    evenements: evenementsDe(p).filter(e => e.date <= date && (p.agenda?.evenements ?? []).includes(e.id)).length,
    partenaires: liens.filter(r => r.affinite >= SEUIL_PARTENAIRE).length,
    meilleureAffinite: max(liens.map(r => r.affinite)),
    victoiresEnPaire: max(liens.map(r => r.victoires ?? 0)),
    groupeAmis: amisDe(p, ID_JOUEUR).length > 0,
    capitaine: p.capitanat != null,
  };
}

/** les lignes du journal qui racontent un moment partagé avec le club : verre, soirée entre amis, sortie d'un groupe, événement */
const MOMENT_PARTAGE = /^Verre (après la séance )?avec |^Soirée entre amis |: sortie avec |: tu as passé la soirée avec /;

/** toute la carrière du joueur, pour les paliers du parcours */
export function carriereDe(p: Partie): Carriere {
  const c: Carriere = {
    tableaux: 0, finales: 0, tableauxGagnes: 0, titres: p.titres?.length ?? 0, outsider: 0, exploits: 0, troisSets: 0, retours: 0, prolongations: 0, victoiresEquipe: 0,
    joursEntrainement: (p.historiqueForme ?? []).filter(x => x.charge > 0 && !x.tournoi).length, niveau: p.etat.niveau ?? 1,
    moments: p.journal.filter(e => e.type === "relation" && MOMENT_PARTAGE.test(e.texte)).length,
    partenaires: p.effectif.filter(m => (p.relations?.[m.id]?.affinite ?? 0) >= SEUIL_PARTENAIRE).length,
  };
  for (const r of p.resultats) {
    const enEquipe = !!r.interclubs || !!r.groupe;
    if (!enEquipe) {
      c.tableaux++;
      if (r.stade === "finale" || r.stade === "vainqueur") c.finales++;
      if (r.stade === "vainqueur") c.tableauxGagnes++;
    }
    for (const m of r.matchs) {
      const sets = m.score.split(" ").map(s => s.split("-").map(Number)).filter(s => s.length === 2);
      c.prolongations += sets.filter(([a, b]) => a > b && a > 15).length;
      if (!m.victoire) continue;
      if (enEquipe) c.victoiresEquipe++;
      if (m.chances != null && m.chances < 50) c.outsider++;
      if (m.chances != null && m.chances < 25) c.exploits++;
      if (sets.length === 3) c.troisSets++;
      if (sets.length && sets[0][0] < sets[0][1]) c.retours++;
    }
  }
  return c;
}

/**
 * le soir : les paliers du parcours franchis ce jour-là. Une partie commencée avant le parcours reçoit
 * d'un coup ceux qu'elle a déjà mérités, et les choix de talents qui vont avec
 */
export function avancerParcours(p: Partie, date = p.date): Partie {
  const reprise = !p.paliers, nouveaux = nouveauxPaliers(carriereDe(p), p.paliers ?? {});
  if (!nouveaux.length) return reprise ? { ...p, paliers: {} } : p;
  const paliers: Paliers = { ...(p.paliers ?? {}) };
  for (const { theme } of nouveaux) paliers[theme.id] = [...(paliers[theme.id] ?? []), reprise ? "" : date];
  if (reprise) return { ...p, paliers };
  return {
    ...p, paliers,
    journal: [...p.journal, ...nouveaux.map(({ theme, rang }) => ({ date, type: "succes" as const, texte: `Parcours ${theme.nom} : badge en ${MATIERES[rang]} ! ${theme.paliers[rang].libelle} · un talent à renforcer (onglet Joueur, Parcours).` }))],
  };
}

/** l'effet d'un talent : son rang fois ce que donne un rang (0 s'il n'a pas été choisi) */
const atout = (p: Partie, a: Atout): number => (p.atouts?.[a] ?? 0) * ATOUTS[a].parRang;

/** les talents à renforcer : un par palier gagné et pas encore réglé */
export const talentsAChoisir = (p: Partie): number => THEMES.reduce((s, t) => s + choixARegler(p.paliers, p.atouts, t.id), 0);

/** renforce d'un rang un des deux talents d'un thème, contre un palier gagné ; c'est définitif */
export function renforcerAtout(p: Partie, a: Atout): Partie {
  if (!ATOUTS[a]) throw new Error("Talent inconnu.");
  if (!choixARegler(p.paliers, p.atouts, ATOUTS[a].theme)) throw new Error("Pas de talent à renforcer dans ce thème : gagne d'abord un palier.");
  return { ...p, atouts: { ...(p.atouts ?? {}), [a]: (p.atouts?.[a] ?? 0) + 1 } };
}

/** le soir : les succès de la vie du club */
function succesSociaux(p: Partie, date: string): Partie {
  const nouveaux = succesDebloques((p.succes ?? []).map(x => x.id), { tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", vie: vieAuClub(p, date) });
  return nouveaux.length ? crediterSucces(p, nouveaux, date) : p;
}

/** les succès obtenus ce jour-là : leurs points à placer, un peu de moral, une ligne au journal */
function crediterSucces(p: Partie, nouveaux: Succes[], date: string): Partie {
  return {
    ...p, etat: { ...p.etat, points: (p.etat.points ?? 0) + nouveaux.reduce((s, x) => s + x.points, 0) },
    motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + nouveaux.length * MOTIVATION.succes),
    succes: [...(p.succes ?? []), ...nouveaux.map(x => ({ id: x.id, date }))],
    journal: [...p.journal, ...nouveaux.map(x => ({ date, type: "succes" as const, texte: `Succès débloqué : ${nomDuSucces(x.nom, p.joueur.genre)} (${x.description[0].toLowerCase()}${x.description.slice(1)}) · +${x.points} points à placer.` }))],
  };
}

/** fin d'une journée : séances (ou matchs), interclubs, classement le mercredi soir, lendemain ; tirages le lundi */
function finirJour(p: Partie, seances: SeanceProgrammee[]): Partie {
  const date = p.date;
  const matin = lireForme(p.etat.forme);
  const charge = seances.reduce((s, sp) => s + chargeSeance(chargeDe(sp)), 0);
  const tournoi = seances.some(sp => sp.id === "match-competition")
    ? (p.resultats.at(-1)?.date === date && !p.resultats.at(-1)?.interclubs ? p.resultats.at(-1)?.tournoi
      : p.equipe != null && pouleDeLEquipe(p, p.equipe)?.rencontres.some(r => r.date === date) ? "Interclubs" : undefined) : undefined;
  const point: PointForme = {
    date, forme: Math.round(matin.forme), condition: Math.round(matin.condition), fatigue: Math.round(matin.fatigue), charge: Math.round(charge),
    ...(tournoi ? { tournoi } : {}),
  };
  const enClub = seances.some(sp => sp.id === "match-competition") ? p : seancesEnClub(p, date);
  const etat = avancerJourJoueur(p.etat, seances, parametresDuJoueur(p.joueur.profil, p.joueur.age), multiplicateurXp(p.motivation ?? MOTIVATION_DEPART) * (1 + atout(p, "applique")));
  // un niveau franchi : des points à placer
  const niveauxGagnes = (etat.niveau ?? 1) - (p.etat.niveau ?? 1);
  const journalNiveau: Evenement[] = niveauxGagnes > 0
    ? [{ date, type: "entrainement", texte: `Niveau ${etat.niveau} atteint : ${etat.points} point${(etat.points ?? 0) > 1 ? "s" : ""} à placer dans tes attributs.` }] : [];
  let partie: Partie = jouerInterclubsDuJour({
    ...enClub, etat, journal: [...enClub.journal, ...journalNiveau], historiqueForme: [...(p.historiqueForme ?? []), point],
    motivation: motivationDuJour(enClub, date, matin.forme, niveauxGagnes),
  }, date);
  // l'entraîneur remarque quand le moral flanche, ou quand le joueur est à bloc
  const avant = p.motivation ?? MOTIVATION_DEPART, apres = partie.motivation ?? MOTIVATION_DEPART;
  if (avant >= MOTIVATION_BASSE && apres < MOTIVATION_BASSE) partie = recevoir(partie, [messageMotivation(p.joueur.nom, "basse", date)]);
  if (avant <= MOTIVATION_HAUTE && apres > MOTIVATION_HAUTE) partie = recevoir(partie, [messageMotivation(p.joueur.nom, "haute", date)]);
  partie = vieDuJour(partie, date, seances);
  partie = proposerEquipe(proposerDepannage(blessuresDuJour(partie, date, charge, matin, seances.some(sp => sp.id === "match-competition")), date), date);
  if (jourSemaine(date) === 1) partie = qualifierFinaleJeunes(partie, date);
  if (jourSemaine(date) === 1) partie = proposerSortieEntreAmis(proposerTournoiEntreMembres(proposerPlanningJeunes(proposerVoyage(partie, date), date), date), date);
  if (p.joueur.profil === "etudiant" && periodesPartiels(p.saison ?? 0).some(x => x.debut === plusJours(date, 1))) {
    partie = { ...partie, journal: [...partie.journal, { date, type: "info", texte: "Partiels pendant deux semaines : pas de midi ni de séance perso, et une séance du club sur deux." }] };
  }
  if (jourSemaine(date) === 3) partie = examinerSelection(miseAJourClassement(partie, date), date);
  if (jourSemaine(date) === 0) partie = evoluerCercles(partie, date);
  partie = sonderPresences(gererAgenda(gererCreneaux(annoncerComposition(prevenirAbsencesIC(partie, date), date), date), date), date);
  partie = avancerParcours(succesSociaux(partie, date), date);
  const lendemain = plusJours(date, 1);
  if (lendemain > finSaison(partie.saison ?? 0)) {
    partie = miseAJourClassement(partie, date);
    return {
      ...partie, date: lendemain, terminee: true,
      journal: [...partie.journal, { date, type: "saison", texte: `Fin de saison : classé${accord(partie)} ${formatClassements(partie.classements)}.` }],
    };
  }
  partie = { ...partie, date: lendemain };
  return jourSemaine(lendemain) === 1
    ? effectuerTirages({ ...partie, relations: estomper(partie.relations ?? {}), entraineur: eroder(partie.entraineur ?? SUIVI_INITIAL) })
    : partie;
}

/**
 * passe à la journée suivante. Un jour de tournoi, la journée commence et
 * s'arrête là : le joueur joue ses matchs (jouerProchainMatch), puis
 * terminerJournee.
 */
export function avancerJour(p: Partie): Partie {
  // une invitation d'un entraîneur attend une réponse, ou le capitaine doit sa composition : on ne continue pas sans
  if (p.terminee || enJournee(p) || enAttente(p)) return p;
  const avecTirages = effectuerTirages(traiterInscriptions(p));
  const blesse = joueurBlesseLe(avecTirages, p.date);
  const forfait = blesse ? planDuJour(avecTirages, p.date).tableau : undefined;
  const prepare = forfait
    ? { ...avecTirages, journal: [...avecTirages.journal, { date: p.date, type: "tournoi" as const, texte: `${libelleTournoi(forfait.tournoi)} : forfait en ${NOMS_DISCIPLINES[forfait.discipline]} (blessure).` }] }
    : !blesse ? preparerJournee(avecTirages, p.date) : avecTirages;
  if (prepare.journee) return prepare;
  if (matchsICDuJoueur(prepare, prepare.date).length) return preparerJourneeIC(prepare);
  const equipes = preparerJourneeEquipes(prepare);
  if (equipes) return "seances" in equipes ? finirJour(equipes.partie, equipes.seances) : equipes.partie;
  return finirJour(prepare, seancesDuJour(prepare, prepare.date));
}

/** termine la journée de tournoi (les matchs restants sont joués) et passe au lendemain */
export function terminerJournee(p: Partie): Partie {
  // un match commencé va au bout
  if (p.journee?.matchEnCours) p = finirMatch(p);
  if (!p.journee) return p;
  const { partie, matchs } = appliquerJournee(p, p.journee);
  // un jour de tournoi, pas d'entraînement
  return finirJour(partie, matchs.length ? matchs : seancesDuJour(partie, partie.date));
}

/** avance jour après jour jusqu'au matin du prochain tournoi (ou la fin de saison) */
export function avancerJusquAuTournoi(p: Partie): Partie {
  const cible = prochainJourDeMatch(p);
  // rien de prévu : on ne bouge pas (sinon on filerait jusqu'à la fin de la saison)
  if (!cible) return p;
  let partie = p;
  while (partie.date < cible && !partie.terminee && !enJournee(partie) && !enAttente(partie)) partie = avancerJour(partie);
  // le matin du jour de match : la journée commence s'il joue (tableau, ou aligné en interclubs)
  if (partie.date === cible && !enJournee(partie) && !enAttente(partie)
    && (planDuJour(partie, cible).tableau || planDuJour(partie, cible).equipes || matchsICDuJoueur(partie, cible).length)) partie = avancerJour(partie);
  return partie;
}

/** le prochain jour où le joueur a un tableau de tournoi ou un match d'interclubs (à partir d'aujourd'hui) */
export function prochainJourDeMatch(p: Partie): string | null {
  const jours = [...p.inscriptions.flatMap(ins => {
    const t = tournoiDe(p, ins.tournoiId);
    return t ? ins.disciplines.filter(d => ins.statuts?.[d] !== "refusee").map(d => dateDuTableau(t, d)) : [];
  }), ...(p.equipesTournoi ?? []).flatMap(e => tournoiDe(p, e.tournoiId)?.date ?? [])].filter(d => d >= p.date);
  // la prochaine rencontre où il est aligné (remplaçant, il n'a pas de match ce jour-là)
  for (let d = p.date; d <= finSaison(p.saison ?? 0); d = plusJours(d, 1)) {
    const r = rencontreDuJour(p, d);
    if (r && !r.score && matchsICDuJoueur(p, d).length) { jours.push(d); break; }
  }
  return jours.sort()[0] ?? null;
}

/**
 * avance jusqu'au lundi suivant ; les journées de tournoi rencontrées sont
 * jouées d'un bloc (simulations, tests)
 */
export function avancerSemaine(p: Partie): Partie {
  let partie = p;
  do {
    if (partie.terminee) return partie;
    partie = avancerJourAuto(partie);
  } while (enJournee(partie) || jourSemaine(partie.date) !== 1);
  return partie;
}

/** les jours restants de la semaine (jusqu'au dimanche) et leurs séances prévues, hors matchs */
export function semaineAVenir(p: Partie): { date: string; seances: SeanceProgrammee[] }[] {
  const jours: { date: string; seances: SeanceProgrammee[] }[] = [];
  let d = p.date;
  do {
    jours.push({ date: d, seances: seancesDuJour(p, d) });
    d = plusJours(d, 1);
  } while (jourSemaine(d) !== 1 && d <= finSaison(p.saison ?? 0));
  return jours;
}

/** ce qui est prévu un jour donné, pour les calendriers */
export interface PlanDuJour {
  date: string;
  seances: SeanceProgrammee[];
  /** tableau auquel le joueur est inscrit ce jour-là */
  tableau?: { tournoi: Tournoi; discipline: Discipline; tirage?: Tirage };
  /** rencontre d'interclubs de l'équipe du joueur ce jour-là */
  interclubs?: RencontreDuJour;
  /** tournoi par équipes où le joueur est inscrit ce jour-là */
  equipes?: Tournoi;
  /** événement du club ce jour-là (et si le joueur y est inscrit) */
  evenement?: { nom: string; inscrit: boolean };
  /** stage du club auquel le joueur participe */
  stage?: string;
  /** créneaux du joueur annulés ce jour-là */
  annules?: string[];
  /** vacances scolaires : jeu libre à la place des entraînements */
  vacances?: boolean;
  /** le jour a un programme réglé à part */
  exception: boolean;
  treve: boolean;
  passe: boolean;
}

/** le tournoi par équipes auquel le joueur est inscrit à une date (invitation acceptée ou équipe montée) */
export function tournoiEquipesDuJour(p: Partie, date: string): Tournoi | undefined {
  // un grand tableau se joue sur deux jours : poules, puis tableau final le lendemain
  const e = (p.equipesTournoi ?? []).find(x => {
    const t = tournoiDe(p, x.tournoiId);
    return !!t && (t.date === date || (!!t.parEquipes && surDeuxJours(t.parEquipes.equipes) && plusJours(t.date, 1) === date));
  });
  return e ? tournoiDe(p, e.tournoiId) : undefined;
}

/** charge d'un jour de tournoi par équipes : ses rencontres possibles ce jour-là, deux matchs chacune */
export function chargeJourEquipes(t: Tournoi, date: string): number {
  const [samedi, dimanche] = rencontresParJour(t.parEquipes?.equipes ?? 8);
  return (date === t.date ? samedi : dimanche) * MATCHS_PAR_RENCONTRE * chargeSeance(chargeDe({ id: "match-competition" }));
}

export function planDuJour(p: Partie, date: string): PlanDuJour {
  let tableau: PlanDuJour["tableau"];
  for (const ins of p.inscriptions) {
    const t = tournoiDe(p, ins.tournoiId);
    if (!t || t.date < plusJours(date, -1) || t.date > date) continue;
    const d = ins.disciplines.find(x => dateDuTableau(t, x) === date && ins.statuts?.[x] !== "refusee");
    if (d) tableau = { tournoi: t, discipline: d, ...(ins.tirages?.[d] ? { tirage: ins.tirages[d] } : {}) };
  }
  const interclubs = rencontreDuJour(p, date);
  const equipes = tournoiEquipesDuJour(p, date);
  const saison = p.saison ?? 0;
  const ev = evenementsDe(p).find(e => (e.date === date || e.fin === date) && (!e.femmes || p.joueur.genre === "femme"));
  const stage = stageDuJour(p, date);
  const prevus = programmeDuJour(p, date).creneaux;
  const annules = creneauxDisponibles(p).filter(c => c.jour === jourSemaine(date) && prevus.includes(c.id) && !creneauTenuLe(p, c, date)).map(c => c.nom);
  return {
    date,
    seances: seancesDuJour(p, date),
    ...(tableau ? { tableau } : {}),
    ...(interclubs ? { interclubs } : {}),
    ...(equipes ? { equipes } : {}),
    ...(ev ? { evenement: { nom: ev.nom, inscrit: (p.agenda?.evenements ?? []).includes(ev.id) } } : {}),
    ...(stage ? { stage: stage.nom } : {}),
    ...(annules.length ? { annules } : {}),
    ...(enVacances(date, saison) ? { vacances: true } : {}),
    exception: date in p.programme.exceptions,
    treve: enTreve(date),
    passe: date < p.date,
  };
}

/** charge estimée d'une journée de tournoi : 3 à 4 matchs d'environ 28 minutes à intensité 8 */
export const CHARGE_JOURNEE_TOURNOI = Math.round(3.5 * 28 * 8);
/** une soirée conviviale : des matchs comptés pour moitié de leur durée (courts, sans enjeu) */
export const PART_CHARGE_SOIREE = 0.5;
/** charge estimée d'une soirée conviviale : une poule de 4 à 5, soit 3 à 4 matchs, légers */
export const CHARGE_SOIREE = Math.round(3.5 * 28 * 8 * PART_CHARGE_SOIREE);
/** charge estimée d'une rencontre d'interclubs : 2 matchs */
export const CHARGE_RENCONTRE_IC = Math.round(2 * 28 * 8);
/** charge estimée d'une journée de tournoi par équipes à 8 (3 rencontres de poule, 2 matchs chacune) ; voir chargeJourEquipes */
export const CHARGE_JOURNEE_EQUIPES = Math.round(3 * MATCHS_PAR_RENCONTRE * 35 * 8);

/** combien de rencontres l'équipe du joueur joue ce jour-là (deux par journée en régionale, parfois) */
function rencontresDuJour(p: Partie, date: string): number {
  const equipe = equipeDuJour(p, date);
  const poule = equipe != null ? pouleDeLEquipe(p, equipe) : undefined;
  return Math.max(1, poule?.rencontres.filter(r => r.date === date && [r.domicile, r.exterieur].includes(`gab-${equipe}`)).length ?? 1);
}

/** une rencontre d'interclubs vue du joueur (à venir ou jouée) */
export interface RencontreDuJour { equipe: number; division: string; adversaire: string; domicile: boolean; score?: [number, number] }

/** la rencontre de l'équipe du joueur (ou de son dépannage) à une date, jouée ou non */
export function rencontreDuJour(p: Partie, date: string): RencontreDuJour | null {
  const equipe = equipeDuJour(p, date);
  if (equipe == null) return null;
  const poule = pouleDeLEquipe(p, equipe);
  const gab = poule?.equipes.find(e => e.gab === equipe);
  const r = gab && poule!.rencontres.find(x => x.date === date && (x.domicile === gab.id || x.exterieur === gab.id));
  if (!poule || !gab || !r) return null;
  const domicile = r.domicile === gab.id;
  return {
    equipe, division: poule.division, adversaire: nomEquipe(poule, domicile ? r.exterieur : r.domicile), domicile,
    ...(r.score ? { score: domicile ? r.score : [r.score[1], r.score[0]] as [number, number] } : {}),
  };
}

/** les rencontres d'interclubs le jour d'un tournoi, la veille ou le lendemain (charge, absence) */
export function conflitsInterclubs(p: Partie, t: Tournoi): { date: string; quand: "meme-jour" | "veille" | "lendemain"; rencontre: RencontreDuJour; disciplines: Discipline[] }[] {
  const jours = [...new Set(t.disciplines.map(d => dateDuTableau(t, d)))].sort();
  const res: ReturnType<typeof conflitsInterclubs> = [];
  for (const [date, quand] of [[plusJours(jours[0], -1), "veille"], ...jours.map(j => [j, "meme-jour"]), [plusJours(jours.at(-1)!, 1), "lendemain"]] as const) {
    const rencontre = rencontreDuJour(p, date);
    if (rencontre && !rencontre.score) res.push({ date, quand: quand as "meme-jour" | "veille" | "lendemain", rencontre, disciplines: t.disciplines.filter(d => dateDuTableau(t, d) === date) });
  }
  return res;
}

/**
 * projection de la forme sur les jours à venir avec le programme prévu
 * (semaine type, jours réglés à part, midis) et les tournois inscrits,
 * chaque jour de tableau comptant comme une journée de matchs
 */
export function projeterForme(p: Partie, jours = 56): PointForme[] {
  const points: PointForme[] = [];
  let forme = p.etat.forme;
  for (let i = 0, d = p.date; i < jours && d <= finSaison(p.saison ?? 0); i++, d = plusJours(d, 1)) {
    const plan = planDuJour(p, d);
    const blesse = joueurBlesseLe(p, d);
    const ic = plan.interclubs && !plan.interclubs.score && !blesse ? plan.interclubs : undefined;
    const charge = plan.tableau ? (plan.tableau.tournoi.soiree ? CHARGE_SOIREE : CHARGE_JOURNEE_TOURNOI) : plan.equipes && !blesse ? chargeJourEquipes(plan.equipes, d)
      : ic ? CHARGE_RENCONTRE_IC * rencontresDuJour(p, d) : plan.seances.reduce((s, sp) => s + chargeSeance(chargeDe(sp)), 0);
    const evenement = plan.tableau ? `${libelleTournoi(plan.tableau.tournoi)}, ${NOMS_DISCIPLINES[plan.tableau.discipline]}`
      : plan.equipes ? `${libelleTournoi(plan.equipes)} (par équipes${surDeuxJours(plan.equipes.parEquipes?.equipes ?? 0) ? (d === plan.equipes.date ? ", poules" : ", tableau final si qualifiés") : ""})`
      : ic ? `Interclubs ${ic.division}, équipe ${ic.equipe} ${ic.domicile ? "contre" : "chez"} ${ic.adversaire}` : undefined;
    const l = lireForme(forme);
    points.push({
      date: d, forme: Math.round(l.forme), condition: Math.round(l.condition), fatigue: Math.round(l.fatigue), charge: Math.round(charge),
      ...(evenement ? { tournoi: evenement } : {}),
    });
    forme = avancerJourForme(forme, charge);
  }
  return points;
}

/** le joueur ouvre une conversation de son téléphone : ses messages sont lus */
export const lireFil = (p: Partie, fil: string): Partie => ({ ...p, messages: marquerLus(p.messages ?? [], fil) });

// ---------------------------------------------------------------- entraîneur et vie du club

const membreDe = (p: Partie, id: string) => p.effectif.find(m => m.id === id);
const nomsDe = (p: Partie, ids: readonly string[]) => ids.map(id => membreDe(p, id)?.nom).filter(Boolean).join(", ");

/** gains d'affinité hors des terrains ; un membre qui passe le seuil écrit sur WhatsApp */
function rapprocher(p: Partie, gains: { id: string; gain: number }[], date: string): Partie {
  if (!gains.length) return p;
  // un moment avec le club remonte le moral
  p = { ...p, motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + MOTIVATION.social) };
  // entre jeunes ou entre adultes, on se rapproche plus vite
  const jeune = p.joueur.profil === "jeune";
  gains = gains.map(g => ({ ...g, gain: gainSelonGeneration(g.gain, jeune, !!membreDe(p, g.id)?.jeune) * (g.gain > 0 ? 1 + atout(p, "copain") : 1) }));
  const r0 = renforcer(p.relations ?? {}, gains, date, false);
  const r1 = renforcer(r0.relations, gainsDesAmis(p, r0.relations, gains), date, false);
  const r = { relations: r1.relations, nouveauxPartenaires: [...r0.nouveauxPartenaires, ...r1.nouveauxPartenaires] };
  const journal: Evenement[] = r.nouveauxPartenaires.map(id => ({
    date, type: "relation" as const, texte: `${membreDe(p, id)!.nom} accepte désormais de jouer en tournoi avec toi (affinité ${SEUIL_PARTENAIRE}).`,
  }));
  const whatsapp = r.nouveauxPartenaires.map(id => messagePartenaire(membreDe(p, id)!, p.joueur.genre, p.joueur.nom, date));
  return recevoir({ ...p, relations: r.relations, journal: [...p.journal, ...journal] }, whatsapp);
}

/**
 * ce qui se passe autour des séances, en fin de journée : présence aux
 * séances encadrées (et retour demandé par l'entraîneur), verre proposé
 * par le joueur, invitations des membres, sorties des groupes
 */
function vieDuJour(p: Partie, date: string, seances: SeanceProgrammee[]): Partie {
  if (!p.effectif?.length) return p;
  const enTournoi = seances.some(sp => sp.id === "match-competition");
  let suivi = p.entraineur ?? SUIVI_INITIAL;
  let social = p.social ?? VIE_INITIALE;
  const recus: Message[] = [];
  const journal: Evenement[] = [];
  const gains: { id: string; gain: number }[] = [];

  // présence aux séances encadrées : une séance de la semaine type manquée compte comme une absence
  const suivis = enTournoi ? [] : creneauxSuivisLe(p, date);
  if (!enTreve(date) && !enTournoi && !joueurBlesseLe(p, date)) {
    const encadres = enVacances(date, p.saison ?? 0) || stageDuJour(p, date) ? []
      : creneauxDisponibles(p).filter(c => c.jour === jourSemaine(date) && c.entraineur && creneauTenuLe(p, c, date));
    for (const c of encadres) {
      const present = suivis.some(x => x.id === c.id);
      if (!present && (!p.programme.creneaux.includes(c.id) || enPartiels(p.joueur.profil, date, p.saison ?? 0))) continue;
      suivi = noterSeance(suivi, present);
      if (!present && suivi.absencesDeSuite === 2) recus.push(messageAbsences(p.joueur.nom, date, c.entraineur!));
      const enAttente = (p.messages ?? []).some(m => m.action?.type === "retour-seance" && !m.reponse && !reponseExpiree(m, date));
      if (present && !enAttente && aleaDeCle(`${p.graine}|${date}|${c.id}|retour`) < 0.3) {
        const seance = seancesDuJour(p, date).find(sp => sp.theme);
        if (seance?.theme) recus.push(demandeRetour(p.joueur.nom, seance.theme.nom, themePourProgresser(p.etat.attributs), date, seance.variation ?? 1, c.entraineur!));
      }
    }
  }

  // les membres présents ce soir
  const soirs = suivis.filter(c => c.debut >= "14:00");
  const presents = [...new Map(soirs.flatMap(c => presentsAuCreneau(disponibles(p, date), c.id, date, p.graine)).map(m => [m.id, m])).values()];
  const filClub = { fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, canal: "whatsapp" as const };

  // le verre proposé par le joueur : presque personne au début, ceux qui l'apprécient ensuite
  const verre = social.sorties.find(x => x.date === date && x.proposeParJoueur);
  if (verre) {
    const venus = venusAuVerre(presents, p.relations ?? {}, `${p.graine}|${date}`, id => amisDe(p, id));
    let heure = "21:35";
    for (const id of venus) {
      heure = heureApres(heure, `${date}|${id}|verre`, 1, 6);
      recus.push(reponseDe(filClub, membreDe(p, id)!.nom, choisirReponse(`${date}|${id}|oui`, REPONSES_VERRE_OUI), date, heure, `verre|${id}`));
    }
    const refus = presents.find(m => !m.jeune && !venus.includes(m.id));
    if (!venus.length && refus) recus.push(reponseDe(filClub, refus.nom, choisirReponse(`${date}|${refus.id}|non`, REPONSES_VERRE_NON), date, "21:58", `verre|non|${refus.id}`));
    social = { ...social, sorties: social.sorties.map(x => (x === verre ? { ...x, participants: venus } : x)) };
    if (venus.length) {
      gains.push(...venus.map(id => ({ id, gain: GAIN_VERRE })));
      journal.push({ date, type: "relation", texte: `Verre après la séance avec ${nomsDe(p, venus)}.` });
    } else journal.push({ date, type: "relation", texte: "Personne n'est venu boire le verre proposé après la séance… ça viendra !" });
  } else if (presents.length && !social.sorties.some(x => x.date === plusJours(date, 1)) && !occupeLeSoir(p, plusJours(date, 1))
    // au plus une invitation tous les dix jours
    && !(p.messages ?? []).some(m => m.action?.type === "invitation-verre" && m.date > plusJours(date, -10))) {
    // un membre qui apprécie le joueur l'invite à boire un verre le lendemain
    const invitation = invitationVerre(presents, p.relations ?? {}, `${p.graine}|${date}`, id => amisDe(p, id));
    if (invitation) recus.push(messageInvitationVerre(invitation.hote, p.joueur.nom, date, plusJours(date, 1), invitation.participants));
  }

  let soireesAmis = 0;
  // sorties prévues ce jour-là (groupes, verres acceptés)
  for (const x of social.sorties.filter(x => x.date === date && !x.proposeParJoueur && x.participants.length)) {
    const groupe = GROUPES.find(g => g.fil === x.fil);
    // une sortie de groupe un jour de compétition (inscrit depuis) : le joueur la manque
    const plan = groupe ? planDuJour(p, date) : null;
    if (plan && (plan.tableau || plan.equipes || (plan.interclubs && !plan.interclubs.score))) {
      journal.push({ date, type: "relation", texte: `${groupe!.titre} : sortie manquée, tu étais en compétition.` });
      continue;
    }
    gains.push(...x.participants.map(id => ({ id, gain: groupe ? GAIN_SORTIE : x.activite ? GAIN_SOIREE_AMIS : GAIN_VERRE })));
    // une soirée avec son groupe d'amis remonte le moral
    if (x.activite) soireesAmis++;
    journal.push({
      date, type: "relation",
      texte: groupe ? `${groupe.titre} : sortie avec ${nomsDe(p, x.participants)}.` : x.activite ? `Soirée entre amis (${x.activite}) avec ${nomsDe(p, x.participants)}.` : `Verre avec ${nomsDe(p, x.participants)}.`,
    });
    const auteur = membreDe(p, x.participants[0]);
    if (groupe && auteur) {
      recus.push(reponseDe({ fil: groupe.fil, titreFil: groupe.titre, canal: "whatsapp" }, auteur.nom,
        choisirReponse(`${date}|${groupe.fil}|merci`, ["Merci pour la sortie, à la prochaine 💪", "Super sortie ce matin ! 🙌", "Belle sortie, les jambes sont lourdes 😅"]),
        date, "13:05", `${groupe.fil}|merci`));
    }
  }

  // les groupes se lancent, puis proposent leurs sorties le lundi
  for (const g of GROUPES) {
    const membres = membresDuGroupe(g, p.effectif, p.graine);
    if (g.lancement === date && membres[0]) recus.push(annonceGroupe(g, membres[0], date));
    const dimanche = plusJours(date, (7 + g.jour - jourSemaine(date)) % 7 || 7);
    // celui qui propose n'a pas de rencontre d'interclubs ce dimanche-là
    const libres = membres.filter(m => !equipeJoueLe(p, m.equipe, dimanche));
    if (jourSemaine(date) === 1 && social.groupes.includes(g.fil) && !enTreve(dimanche) && sortieProposee(g, dimanche, p.graine) && libres.length) {
      const proposition = messageSortie(g, libres[Math.floor(aleaDeCle(`${p.graine}|${dimanche}|${g.fil}|auteur`) * libres.length)], date, dimanche);
      // un tournoi, un tournoi par équipes ou les interclubs ce dimanche-là : le joueur décline d'office
      const plan = planDuJour(p, dimanche);
      const pris = plan.tableau ? "j'ai un tournoi dimanche 🏸" : plan.equipes ? "j'ai un tournoi par équipes dimanche 🏸"
        : plan.interclubs && !plan.interclubs.score ? "j'ai les interclubs dimanche 🏸" : null;
      if (pris) {
        recus.push({ ...proposition, reponse: "non", lu: true },
          messageDuJoueur({ fil: g.fil, titreFil: g.titre, canal: "whatsapp" }, p.joueur.nom, `Pas cette fois, ${pris}`, date, heureApres(proposition.heure, `${proposition.id}|tournoi`, 5, 60), `${proposition.id}|tournoi`));
      } else recus.push(proposition);
    }
  }

  const q = recevoir({ ...p, entraineur: suivi, social, journal: [...p.journal, ...journal],
    // une soirée avec son groupe d'amis remonte le moral
    ...(soireesAmis ? { motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + MORAL_SOIREE_AMIS * soireesAmis) } : {}) }, recus);
  return rapprocher(q, gains, date);
}

/** un tournoi de soirée (ou une journée de tournoi par équipes) occupe la soirée du joueur : pas de verre */
function occupeLeSoir(p: Partie, date: string): boolean {
  const plan = planDuJour(p, date);
  return !!plan.tableau?.tournoi.soiree || !!plan.equipes;
}

/** une réponse proposée n'a plus de sens une fois la date passée (sortie, verre) */
export function reponseExpiree(m: Message, date: string): boolean {
  const a = m.action;
  if (a?.type === "retour-seance") return plusJours(m.date, DELAI_RETOUR) < date;
  if (a?.type === "stage") return a.date <= date;
  return (a?.type === "sortie" || a?.type === "invitation-verre" || a?.type === "depannage" || a?.type === "evenement") && a.date < date;
}

/** délai pour répondre à l'entraîneur après une séance */
export const DELAI_RETOUR = 7;

const HEURE_REPONSE = (m: Message, p: Partie) => (m.date === p.date ? heureApres(m.heure, `${m.id}|moi`, 1, 15) : heureApres("07:50", `${m.id}|moi`, 0, 60));

/** le joueur répond à un message par l'un des choix proposés */
export function repondre(p: Partie, id: string, choixId: string): Partie {
  const messages = p.messages ?? [];
  const m = messages.find(x => x.id === id);
  const choix = m?.choix?.find(c => c.id === choixId);
  if (!m || !choix || m.reponse) throw new Error("Ce message n'attend pas de réponse.");
  if (reponseExpiree(m, p.date)) throw new Error("C'est passé, trop tard pour répondre.");
  const a = m.action;
  const groupe = a?.type === "rejoindre" || a?.type === "sortie" ? GROUPES.find(g => g.fil === a.groupe) : undefined;
  if (a?.type === "sortie" && choixId === "oui") {
    // inscrit depuis la proposition : un tournoi, un tournoi par équipes ou les interclubs ce jour-là
    const plan = planDuJour(p, a.date);
    if (plan.tableau) throw new Error("Tu joues un tournoi ce jour-là.");
    if (plan.equipes) throw new Error("Tu joues un tournoi par équipes ce jour-là.");
    if (plan.interclubs && !plan.interclubs.score) throw new Error("Tu joues les interclubs ce jour-là.");
  }
  if (a?.type === "invitation-verre" && choixId === "oui" && occupeLeSoir(p, a.date)) throw new Error("Tu joues un tournoi ce soir-là : pas de verre possible.");

  const base = { fil: m.fil, titreFil: m.titreFil, canal: m.canal };
  const heure = HEURE_REPONSE(m, p);
  const apres = heureApres(heure, `${id}|suite`, 2, 25);
  let q: Partie = {
    ...p,
    messages: [...messages.map(x => (x.id === id ? { ...x, reponse: choixId, lu: true } : x)), messageDuJoueur(base, p.joueur.nom, choix.libelle, p.date, heure, `${id}|${choixId}`)],
  };
  const suite: Message[] = [];
  const oui = choixId === "oui";
  switch (a?.type) {
    case "retour-seance":
      q = { ...q, entraineur: donnerRetour(q.entraineur ?? SUIVI_INITIAL, p.date, choixId === "theme" ? a.themeSouhaite : undefined, gainRetour(choixId, a.qualite ?? 1)) };
      suite.push(reponseDe(base, m.de, TEXTES_RETOUR[choixId](a.themeSouhaite), p.date, apres, `${id}|reponse`));
      break;
    case "plan":
      if (choixId === "appliquer") q = appliquerPlan(q, a.plan);
      suite.push(reponseDe(base, ENTRAINEUR, choixId === "appliquer"
        ? "Parfait, c'est en place dans ton programme. On fait le point dans un mois 👊"
        : "Ça marche, on en reparle à la prochaine séance si tu veux.", p.date, apres, `${id}|reponse`));
      break;
    case "rejoindre":
      if (oui && groupe) {
        const social = q.social ?? VIE_INITIALE;
        q = { ...q, social: { ...social, groupes: [...new Set([...social.groupes, groupe.fil])] } };
        const membres = membresDuGroupe(groupe, q.effectif, q.graine);
        const filGroupe = { fil: groupe.fil, titreFil: groupe.titre, canal: "whatsapp" as const };
        if (membres[0]) suite.push({ ...reponseDe(filGroupe, "", `${membres[0].nom} a ajouté ${p.joueur.nom}`, p.date, apres, `${groupe.fil}|ajout`) });
        if (membres[1]) suite.push(reponseDe(filGroupe, membres[1].nom, "Bienvenue dans le groupe ! 🙌", p.date, heureApres(apres, `${groupe.fil}|bienvenue`), `${groupe.fil}|bienvenue`));
        q = { ...q, journal: [...q.journal, { date: p.date, type: "relation", texte: `Tu rejoins le groupe « ${groupe.titre} ».` }] };
      }
      break;
    case "sortie":
      if (oui && groupe) {
        // la sortie s'ajoute au programme du jour, et les présents se décident
        const jour = programmeDuJour(q, a.date);
        q = definirJour(q, a.date, { creneaux: jour.creneaux, perso: [...jour.perso, { ...groupe.seance }] });
        // ceux dont l'équipe joue en interclubs ce jour-là ne viennent pas
        const disponiblesSortie = membresDuGroupe(groupe, q.effectif, q.graine).filter(m => !equipeJoueLe(q, m.equipe, a.date));
        const participants = participantsSortie(disponiblesSortie, q.relations ?? {}, `${q.graine}|${a.date}|${groupe.fil}`, id => amisDe(q, id));
        const social = q.social ?? VIE_INITIALE;
        q = { ...q, social: { ...social, sorties: [...social.sorties, { date: a.date, type: "groupe", fil: groupe.fil, participants }] } };
        const auteur = membreDe(q, participants[0] ?? "");
        if (auteur) suite.push(reponseDe(base, auteur.nom, choisirReponse(`${id}|top`, ["Top ! 👟", "Cool, à dimanche !", "Génial 🙌"]), p.date, apres, `${id}|reponse`));
      }
      break;
    case "capitanat":
      if (oui) {
        q = { ...q, capitanat: a.equipe, journal: [...q.journal, { date: p.date, type: "objectif", texte: `Tu deviens capitaine de l'équipe ${a.equipe} : à toi les compositions.` }] };
        suite.push(reponseDe(base, m.titreFil, "Super, merci ! Je préviens l'équipe. Les compos sont dans l'onglet Interclubs 💪", p.date, apres, `${id}|reponse`));
      } else suite.push(reponseDe(base, m.titreFil, "Pas de souci, l'offre tient pour plus tard.", p.date, apres, `${id}|reponse`));
      break;
    case "equipe":
      if (oui) {
        const t = tournoiDe(q, a.tournoiId);
        const pris = t ? prisLe(q, t.date, a.tournoiId) : "tournoi inconnu";
        if (pris || !t || !modifiable(q, t)) {
          suite.push(reponseDe(base, m.titreFil, "Ah mince, tu es déjà pris ce jour-là. Une prochaine fois !", p.date, apres, `${id}|reponse`));
          break;
        }
        q = { ...q, equipesTournoi: [...(q.equipesTournoi ?? []).filter(e => e.tournoiId !== a.tournoiId), { tournoiId: a.tournoiId, capitaine: a.capitaine, coequipiers: a.coequipiers, envoyee: p.date }] };
        // une journée entière de matchs : à côté d'une rencontre d'interclubs, la fatigue se paie
        const ic = [plusJours(t.date, -1), plusJours(t.date, 1)].map(d => ({ d, r: rencontreDuJour(q, d) })).find(x => x.r && !x.r.score);
        const alerte = ic ? ` Attention : interclubs ${ic.d < t.date ? "la veille" : "le lendemain"} (équipe ${ic.r!.equipe}), grosse charge sur deux jours.` : "";
        q = { ...q, journal: [...q.journal, { date: p.date, type: "tournoi", texte: `${m.titreFil} t'inscrit dans son équipe au ${libelleTournoi(t)}.${alerte}` }] };
        suite.push(reponseDe(base, m.titreFil, "Top ! Je nous inscris 🙌", p.date, apres, `${id}|reponse`));
      } else suite.push(reponseDe(base, m.titreFil, "Pas de souci, ce sera pour une autre fois !", p.date, apres, `${id}|reponse`));
      break;
    case "depannage":
      if (oui) {
        q = { ...q, depannage: { date: a.date, equipe: a.equipe, ...(a.renfort ? { renfort: true } : {}) } };
        suite.push(reponseDe(base, m.titreFil, a.renfort ? "Top, je te mets dans la compo ! 🙌" : "Merci, tu nous sauves ! Je te mets dans la compo 🙏", p.date, apres, `${id}|reponse`));
      } else suite.push(reponseDe(base, m.titreFil, "Pas de souci, on trouvera quelqu'un.", p.date, apres, `${id}|reponse`));
      break;
    case "voyage":
      if (oui) {
        const t = tournoiDe(q, a.tournoiId);
        const membre = q.effectif.find(x => x.id === m.fil);
        const d = a.discipline as Discipline;
        try {
          // c'est lui qui a proposé : il fait l'inscription, en paire avec lui en double ou en mixte, et elle est validée
          const refus = membre && t && d !== "simple" ? refusPaire(t, { classement: q.classements[d], cote: q.cotes[d] }, { classement: classementsMembre(membre)[d], cote: membre.cotes[d] }) : null;
          if (refus) throw new Error(refus);
          q = inscrire(q, a.tournoiId, [d]);
          q = {
            ...q, inscriptions: q.inscriptions.map(x => (x.tournoiId !== a.tournoiId ? x : {
              ...x, statuts: { ...x.statuts, [d]: "validee" as const }, traitee: { ...x.traitee, [d]: p.date },
              ...(membre && d !== "simple" ? { partenaires: { ...x.partenaires, [d]: membre.id } } : {}),
            })),
          };
          if (membre) q = rapprocher(q, [{ id: membre.id, gain: 3 }], p.date);
          suite.push(reponseDe(base, m.titreFil, t && t.distance > 150 ? "Top ! Je passe te prendre, départ tôt le samedi matin 🚗" : "Top, c'est fait ! On va tout casser 💪", p.date, apres, `${id}|reponse`));
        } catch (e) {
          suite.push(reponseDe(base, m.titreFil, `Ah mince : ${(e as Error).message}. Une prochaine fois !`, p.date, apres, `${id}|reponse`));
        }
      } else suite.push(reponseDe(base, m.titreFil, "Pas de souci, je te raconterai !", p.date, apres, `${id}|reponse`));
      break;
    case "creneau": {
      const c = creneauDe(a.creneau);
      const accepte = choixId === "oui" || choixId.startsWith("remplacer:");
      if (accepte) q = attribuerCreneau(q, a.creneau, choixId.startsWith("remplacer:") ? choixId.slice(10) : undefined);
      suite.push(reponseDe(base, m.de, reponseInvitationCreneau(accepte, c, `${id}|reponse`), p.date, apres, `${id}|reponse`));
      break;
    }
    case "finale-jeunes":
      if (oui) {
        const t = a.tournoi;
        q = {
          ...q, calendrier: q.calendrier.some(x => x.id === t.id) ? q.calendrier : [...q.calendrier, t].sort((x, y) => x.date.localeCompare(y.date)),
          inscriptions: [...q.inscriptions.filter(x => x.tournoiId !== t.id), { tournoiId: t.id, disciplines: ["simple"], envoyee: p.date, statuts: { simple: "validee" }, traitee: { simple: p.date } }],
        };
      }
      break;
    case "planning-jeunes":
      if (oui) {
        // l'entraîneur inscrit le joueur en simple, et viendra le coacher
        for (const tid of a.tournois) {
          if (inscriptionA(q, tid)) continue;
          q = { ...q, inscriptions: [...q.inscriptions, { tournoiId: tid, disciplines: ["simple"], envoyee: p.date, statuts: { simple: "validee" }, traitee: { simple: p.date }, coach: true }] };
        }
        suite.push(reponseDe(base, ENTRAINEUR, "Top, c'est noté ! Je te tiens au courant pour les convocations. On bosse en attendant 💪", p.date, apres, `${id}|reponse`));
      } else suite.push(reponseDe(base, ENTRAINEUR, "Ok, pas de souci. Repose-toi bien, on en reparle plus tard.", p.date, apres, `${id}|reponse`));
      break;
    case "evenement":
      if (oui) {
        const agenda = q.agenda ?? { evenements: [], stages: [] };
        q = { ...q, agenda: { ...agenda, evenements: [...new Set([...agenda.evenements, a.id])] } };
        const t = a.id === "deplacement" ? tournoiDuDeplacement(q) : undefined;
        if (t && !inscriptionA(q, t.id)) {
          suite.push(reponseDe(base, PRESIDENT, `Super, on te compte pour le gîte ! N'oublie pas de t'inscrire au ${libelleTournoi(t)} dans l'onglet Tournois, avant le ${clotureInscriptions(t).slice(8, 10)}/${clotureInscriptions(t).slice(5, 7)} 😉`, p.date, apres, `${id}|reponse`));
        }
      }
      break;
    case "stage":
      if (oui) {
        const agenda = q.agenda ?? { evenements: [], stages: [] };
        q = { ...q, agenda: { ...agenda, stages: [...new Set([...agenda.stages, a.id])] } };
        suite.push(reponseDe(base, "GAB · Stages", "Inscription bien reçue ! Prévois ton pique-nique et deux paires de chaussettes 🙂", p.date, apres, `${id}|reponse`));
      }
      break;
    case "invitation-verre":
      if (oui) {
        const social = q.social ?? VIE_INITIALE;
        q = { ...q, social: { ...social, sorties: [...social.sorties, { date: a.date, type: "verre", fil: m.fil, participants: a.participants, ...(a.activite ? { activite: a.activite } : {}) }] } };
        suite.push(reponseDe(base, m.de, choisirReponse(`${id}|oui`, ["Super ! Je t'envoie l'adresse 🍻", "Cool, à demain !", "Top 😄"]), p.date, apres, `${id}|reponse`));
      } else suite.push(reponseDe(base, m.de, "Pas de souci, une prochaine fois !", p.date, apres, `${id}|reponse`));
      break;
  }
  // le joueur a la conversation sous les yeux : la réponse qu'on lui fait dans ce fil est lue aussitôt
  return recevoir(q, suite.map(x => (x.fil === m.fil && !x.choix ? { ...x, lu: true } : x)));
}

/** ce soir, le joueur va à une séance du club et n'a pas encore proposé de verre */
export const peutProposerVerre = (p: Partie): boolean =>
  !enJournee(p) && !p.terminee && creneauxSuivisLe(p, p.date).some(c => c.debut >= "14:00")
  && !(p.social?.sorties ?? []).some(x => x.date === p.date && x.type === "verre");

/** le joueur propose un verre après la séance du soir, sur le groupe du club */
export function proposerVerre(p: Partie): Partie {
  if (!peutProposerVerre(p)) throw new Error("Pas de séance ce soir, ou un verre déjà prévu.");
  const social = p.social ?? VIE_INITIALE;
  const message = messageDuJoueur({ fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, canal: "whatsapp" }, p.joueur.nom, TEXTE_PROPOSITION_VERRE, p.date,
    heureApres("17:30", `${p.date}|verre`, 0, 60), "verre");
  return {
    ...p,
    messages: [...(p.messages ?? []), message],
    social: { ...social, sorties: [...social.sorties, { date: p.date, type: "verre", fil: GROUPE_CLUB.fil, participants: [], proposeParJoueur: true }] },
  };
}

/** le joueur demande un plan d'entraînement à l'entraîneur, qui le lui envoie dans la journée */
export function demanderPlan(p: Partie): Partie {
  const suivi = p.entraineur ?? SUIVI_INITIAL;
  if (!peutDemanderPlan(suivi, p.date)) throw new Error("L'entraîneur ne te connaît pas encore assez, ou t'a déjà fait un plan récemment.");
  const tournois = p.inscriptions.flatMap(ins => {
    const t = tournoiDe(p, ins.tournoiId);
    return t ? ins.disciplines.filter(d => ins.statuts?.[d] !== "refusee").map(d => ({ date: dateDuTableau(t, d), nom: libelleTournoi(t) })) : [];
  });
  // les rencontres d'interclubs de son équipe comptent aussi
  for (let d = plusJours(p.date, 1); d <= plusJours(p.date, 28); d = plusJours(d, 1)) {
    const r = rencontreDuJour(p, d);
    if (r && !r.score) tournois.push({ date: d, nom: `Interclubs (équipe ${r.equipe} ${r.domicile ? "contre" : "chez"} ${r.adversaire})` });
  }
  const plan = proposerPlan({
    date: p.date, attributs: p.etat.attributs, tournois,
    creneauxEncadres: creneauxDisponibles(p).filter(c => c.entraineur).map(c => c.id),
    creneauxActuels: p.programme.creneaux,
    nomsAttributs: Object.fromEntries(ATTRIBUTS.map(a => [a, INFOS_ATTRIBUTS[a].nom])) as Record<Attribut, string>,
  });
  const heure = heureApres("12:10", `${p.date}|plan`, 0, 40);
  const demande = messageDuJoueur(FIL_ENTRAINEUR, p.joueur.nom,
    "Salut Jordan ! Tu pourrais me préparer un plan d'entraînement pour les prochaines semaines ? J'aimerais progresser et préparer mes tournois.",
    p.date, heure, "plan");
  return {
    ...p,
    entraineur: { ...suivi, dernierPlan: p.date },
    messages: [...(p.messages ?? []), demande, messagePlan(plan, p.date, heureApres(heure, `${p.date}|plan-reponse`, 60, 300))],
  };
}

/** met en place le plan de l'entraîneur : semaine type, séance perso, jours aménagés autour des tournois */
export function appliquerPlan(p: Partie, plan: PlanEntrainement): Partie {
  const exceptions = Object.fromEntries(Object.entries(plan.exceptions).filter(([d]) => d >= p.date));
  return definirProgramme(p, {
    creneaux: plan.creneaux,
    perso: { ...p.programme.perso, ...plan.perso },
    exceptions: { ...p.programme.exceptions, ...exceptions },
  });
}

// ---------------------------------------------------------------- sélection en interclubs

/** le joueur tel qu'il apparaît dans une composition d'interclubs : cotes officielles, niveau du jour */
export function alignementJoueur(p: Partie, date?: string, forme = lireForme(p.etat.forme).forme): Aligne {
  const niveau = niveauJoueur(p.etat.attributs, p.joueur.genre, forme, formeDeReference(date ?? p.date));
  // le jour de la rencontre : la pression, selon la division, l'expérience des interclubs et le sang-froid
  const r = date ? rencontreDuJour(p, date) : null;
  const stress = r ? effetStress({ sangFroid: p.etat.attributs.sangFroid, experience: experienceDuJoueur(p).interclubs, domicile: r.domicile, allegement: atout(p, "grands-jours") },
    pressionInterclubs(r.division), "interclubs") : 0;
  const verre = date && verreLaVeille(p, date) ? MALUS_VERRE_VEILLE : 0;
  // la motivation : plus ou moins concentré
  const moral = date ? effetMatch(p.motivation ?? MOTIVATION_DEPART) : 0;
  for (const d of DISCIPLINES) niveau[d] = { ...niveau[d], cote: niveau[d].cote + stress + verre + moral + (r ? atout(p, "maillot") : 0) };
  return {
    id: ID_JOUEUR, nom: p.joueur.nom, genre: p.joueur.genre, cotes: p.cotes,
    niveau: Object.fromEntries(DISCIPLINES.map(d => [d, niveau[d].cote])) as Cotes,
    ...(joueurMute(p) ? { mute: true } : {}), style: styleDuJoueur(p),
  };
}

/** expérience des compétitions : ce qu'il avait à l'arrivée, plus les matchs joués depuis */
export function experienceDuJoueur(p: Partie): { tournoi: number; interclubs: number } {
  const depart = EXPERIENCE_DE_DEPART[p.joueur.profil ?? "aucun"] ?? EXPERIENCE_DE_DEPART.aucun;
  return { tournoi: depart.tournoi + (p.historiqueMatchs?.length ?? 0), interclubs: depart.interclubs + (p.matchsIC ?? 0) };
}

/** effet du stress sur le prochain match du joueur (tournoi ou interclubs), pour l'interface */
export function pressionDuProchainMatch(p: Partie): { effet: number; texte: string; niveau: string; raison: string } | null {
  const sangFroid = p.etat.attributs.sangFroid;
  const exp = experienceDuJoueur(p);
  if (p.journee) {
    const m = prochainMatchDuJoueur(p);
    const t = tournoiDe(p, p.journee.tournoiId);
    if (!m || !t) return null;
    const effet = effetStress({ sangFroid, experience: exp.tournoi, domicile: !!t.gab, allegement: atout(p, "grands-jours") }, pressionDuTour(m.tour));
    return { effet, ...ressentiPression(effet), raison: `${m.tour}${t.gab ? ", à domicile" : ""}` };
  }
  if (p.journeeIC) {
    const r = rencontreDuJour(p, p.date);
    if (!r) return null;
    const effet = effetStress({ sangFroid, experience: exp.interclubs, domicile: r.domicile, allegement: atout(p, "grands-jours") }, pressionInterclubs(r.division), "interclubs");
    return { effet, ...ressentiPression(effet), raison: `interclubs ${r.division}${r.domicile ? ", à domicile" : ""}` };
  }
  const x = rencontreEnCoursEquipes(p);
  if (x) {
    const effet = stressEnEquipe(p, x.rencontre);
    return { effet, ...ressentiPression(effet), raison: `${x.rencontre.tour.toLowerCase()}, par équipes` };
  }
  return null;
}

/** la pression d'une rencontre de tournoi par équipes : celle du même tour en tournoi */
const stressEnEquipe = (p: Partie, r: RencontreTournoiEquipes) =>
  effetStress({ sangFroid: p.etat.attributs.sangFroid, experience: experienceDuJoueur(p).tournoi, allegement: atout(p, "grands-jours") }, pressionDuTour(r.tour.toLowerCase()));

/** malus de niveau le lendemain d'un verre (fatigue, sommeil écourté), en points de cote */
export const MALUS_VERRE_VEILLE = -30;

/** le joueur a bu un verre (avec du monde) la veille de cette date */
export const verreLaVeille = (p: Partie, date: string): boolean =>
  (p.social?.sorties ?? []).some(x => x.type === "verre" && x.date === plusJours(date, -1) && x.participants.length > 0);

/** arrivé d'un autre club, le joueur est muté pendant sa première saison au GAB */
export const joueurMute = (p: Partie): boolean => (p.saison ?? 0) === 0 && (p.joueur.incarne ? !!p.joueur.mute : true);

/** division de chaque équipe du club */
export const divisionsDuClub = (p: Partie): Record<number, string> =>
  Object.fromEntries((p.interclubs?.poules ?? []).map(po => [po.equipeGab, po.division]));

/** pourquoi le joueur ne peut plus jouer dans une équipe (brûlé), ou null */
export const interditEnEquipe = (p: Partie, equipe: number): string | null =>
  motifInterdit(p.compteurIC ?? COMPTEUR_VIDE, equipe, divisionsDuClub(p));

/** valeur réglementaire d'une équipe du club, avec ou sans le joueur (3 hommes + 3 femmes, art. 5) */
export function valeurEquipeDuClub(p: Partie, equipe: number, avecJoueur: boolean): number {
  const nationale = equipe === 1 && niveauDivision(divisionsDuClub(p)[1] ?? "") === "national";
  const membres = p.effectif.filter(m => m.equipe === equipe)
    .map(m => ({ genre: m.genre, valeur: valeurReglementaire(classementsMembre(m), m.cotes, m.genre, nationale) }));
  return valeurEquipe(avecJoueur ? [...membres, { genre: p.joueur.genre, valeur: valeurReglementaire(p.classements, p.cotes, p.joueur.genre, nationale) }] : membres);
}

const pouleDeLEquipe = (p: Partie, equipe: number) => p.interclubs?.poules.find(po => po.equipeGab === equipe);

/** la rencontre de l'équipe du joueur à une date, s'il y en a une à jouer */
export function rencontreDuJoueur(p: Partie, date: string) {
  const equipe = equipeDuJour(p, date);
  if (equipe == null) return null;
  const poule = pouleDeLEquipe(p, equipe);
  const rencontre = poule?.rencontres.find(r => r.date === date && !r.jouee);
  return poule && rencontre ? { poule, rencontre } : null;
}

/** le joueur ne peut pas être aligné ce jour-là : tournoi, blessure, ou règlement */
const joueurIndisponibleIC = (p: Partie, date: string) => {
  const equipe = equipeDuJour(p, date);
  const plan = planDuJour(p, date);
  return !!plan.tableau || !!plan.equipes || joueurBlesseLe(p, date) || (equipe != null && interditEnEquipe(p, equipe));
};


/** la composition de l'équipe du joueur pour la rencontre du jour, et les présents (d'après les cotes) */
export function compositionIC(p: Partie, date: string) {
  const rd = rencontreDuJoueur(p, date);
  if (!rd) return null;
  const equipe = equipeDuJour(p, date)!;
  const nous = sansMutesEnTrop([...disponiblesIC(p, date).filter(m => m.equipe === equipe), ...(joueurIndisponibleIC(p, date) ? [] : [alignementJoueur(p)])]);
  // le capitaine compose pour gagner, face à la composition probable de l'adversaire
  const { poule, rencontre } = rd;
  const gab = poule.equipes.find(e => e.gab === equipe)!;
  const adverse = poule.equipes.find(e => e.id === (rencontre.domicile === gab.id ? rencontre.exterieur : rencontre.domicile))!;
  // capitaine, le joueur a fixé sa composition : elle s'applique si elle reste réglementaire avec les présents
  const codes = poule.codes ?? CODES_IC;
  const choisie = p.capitanat === equipe ? p.compositionsIC?.[rencontre.id] : undefined;
  if (choisie && !erreurCompositionIC(codes, nous, choisie)) return { compo: alignerComposition(codes, nous, choisie), presents: nous };
  const compo = adverse.gab == null ? composerPourGagner(nous, composer(adverse.joueurs), tempsDeJeuDansLaPoule(poule, gab, nous)) : composer(nous);
  return { compo, presents: nous };
}

// ---------------------------------------------------------------- capitanat

/** la prochaine rencontre de l'équipe dont le joueur est capitaine */
export function prochaineRencontreCapitaine(p: Partie): { poule: PouleIC; rencontre: RencontreIC } | null {
  if (p.capitanat == null) return null;
  const poule = pouleDeLEquipe(p, p.capitanat);
  const gab = `gab-${p.capitanat}`;
  const rencontre = poule?.rencontres.filter(r => !r.jouee && r.date >= p.date && (r.domicile === gab || r.exterieur === gab)).sort((a, b) => a.date.localeCompare(b.date))[0];
  return poule && rencontre ? { poule, rencontre } : null;
}

/** les joueurs que le capitaine peut aligner à une rencontre : les membres de l'équipe disponibles, et lui s'il peut jouer */
export function candidatsIC(p: Partie, rencontreId: string): Aligne[] {
  const equipe = p.capitanat;
  const poule = equipe != null ? pouleDeLEquipe(p, equipe) : undefined;
  const r = poule?.rencontres.find(x => x.id === rencontreId);
  if (equipe == null || !r) return [];
  // lui-même, s'il joue dans cette équipe ce jour-là (pas en dépannage ailleurs, ni blessé, ni en tournoi)
  const joueur = p.equipe === equipe && p.depannage?.date !== r.date && !joueurIndisponibleIC(p, r.date) ? [{ ...alignementJoueur(p), id: ID_JOUEUR }] : [];
  return [...disponiblesIC(p, r.date).filter(m => m.equipe === equipe), ...joueur];
}

/**
 * ce que le joueur capitaine doit faire avant que le temps n'avance : la composition de la rencontre
 * d'interclubs ou du tournoi par équipes du lendemain (ou du jour), si elle manque ou ne tient plus
 * (un joueur blessé entre-temps). Rien si aucune composition n'est possible : l'équipe fera avec.
 */
export function compositionAFaire(p: Partie): { type: "interclubs"; rencontre: RencontreIC; compo: CompositionIC; aRefaire: boolean } | { type: "equipes"; tournoi: Tournoi; compo: Composition; aRefaire: boolean } | null {
  if (p.terminee || enJournee(p)) return null;
  const demain = plusJours(p.date, 1);
  const prochaine = prochaineRencontreCapitaine(p);
  if (prochaine && prochaine.rencontre.date <= demain) {
    const { poule, rencontre } = prochaine, codes = poule.codes ?? CODES_IC, candidats = candidatsIC(p, rencontre.id);
    const choisie = p.compositionsIC?.[rencontre.id];
    if (!choisie || erreurCompositionIC(codes, candidats, choisie)) {
      const compo = compositionProposeeIC(p, rencontre.id);
      if (Object.values(compo).some(ids => ids?.length) && !erreurCompositionIC(codes, candidats, compo)) return { type: "interclubs", rencontre, compo, aRefaire: !!choisie };
    }
  }
  for (const e of p.equipesTournoi ?? []) {
    const t = tournoiDe(p, e.tournoiId);
    if (e.capitaine !== "joueur" || !t?.parEquipes || t.date < p.date || t.date > demain) continue;
    const joueurs = joueursDeLEquipe(p, t.id), format = t.parEquipes.format;
    if (e.composition && !erreurComposition(format, joueurs, e.composition)) continue;
    const compo = composerAuto(format, joueurs);
    if (!erreurComposition(format, joueurs, compo)) return { type: "equipes", tournoi: t, compo, aRefaire: !!e.composition };
  }
  return null;
}

/** une action obligatoire attend le joueur : le temps n'avance pas */
const enAttente = (p: Partie): boolean => !!invitationEnAttente(p) || !!compositionAFaire(p);

/** pour les simulations : le capitaine valide la composition proposée */
function composerAutomatiquement(p: Partie): Partie {
  for (let i = 0; i < 4; i++) {
    const a = compositionAFaire(p);
    if (!a) return p;
    p = a.type === "interclubs" ? definirCompositionIC(p, a.rencontre.id, a.compo) : definirCompositionEquipe(p, a.tournoi.id, a.compo);
  }
  return p;
}

/** la composition affichée au capitaine : la sienne si elle tient toujours, ou celle que proposerait un capitaine d'après les cotes */
export function compositionProposeeIC(p: Partie, rencontreId: string): CompositionIC {
  const choisie = p.compositionsIC?.[rencontreId];
  const poule = p.capitanat != null ? pouleDeLEquipe(p, p.capitanat) : undefined;
  const r = poule?.rencontres.find(x => x.id === rencontreId);
  if (!poule || !r) return choisie ?? {};
  if (choisie && !erreurCompositionIC(poule.codes ?? CODES_IC, candidatsIC(p, rencontreId), choisie)) return choisie;
  const nous = sansMutesEnTrop(candidatsIC(p, rencontreId));
  const gab = poule.equipes.find(e => e.gab === p.capitanat)!;
  const adverse = poule.equipes.find(e => e.id === (r.domicile === gab.id ? r.exterieur : r.domicile))!;
  const compo = composerPourGagner(nous, composer(adverse.joueurs), tempsDeJeuDansLaPoule(poule, gab, nous));
  return Object.fromEntries((poule.codes ?? CODES_IC).map(code => [code, compo[code].map(j => j.id)]));
}

/** le joueur capitaine fixe la composition d'une rencontre */
export function definirCompositionIC(p: Partie, rencontreId: string, compo: CompositionIC): Partie {
  const poule = p.capitanat != null ? pouleDeLEquipe(p, p.capitanat) : undefined;
  const r = poule?.rencontres.find(x => x.id === rencontreId);
  if (!poule || !r) throw new Error("tu n'es pas capitaine de l'équipe de cette rencontre");
  if (r.jouee || r.date < p.date) throw new Error("cette rencontre est déjà jouée");
  const erreur = erreurCompositionIC(poule.codes ?? CODES_IC, candidatsIC(p, rencontreId), compo);
  if (erreur) throw new Error(erreur);
  return { ...p, compositionsIC: { ...(p.compositionsIC ?? {}), [rencontreId]: compo } };
}

/** confiance de l'entraîneur à partir de laquelle on propose le capitanat à un joueur qui stagne dans son équipe */
export const CONFIANCE_CAPITANAT = 70;

/** à l'intersaison : un joueur resté toute la saison dans son équipe, qui a la confiance de l'entraîneur, se voit proposer le capitanat */
function proposerCapitanat(p: Partie, date: string): Message[] {
  if (p.equipe == null || p.capitanat === p.equipe || p.equipeDebutSaison !== p.equipe) return [];
  if ((p.entraineur?.confiance ?? 0) < CONFIANCE_CAPITANAT) return [];
  const poule = pouleDeLEquipe(p, p.equipe);
  return [messageCapitanat(p.joueur.nom, p.equipe, poule?.division ?? "", date)];
}

/** les matchs que le joueur jouerait lors de la rencontre du jour (composition d'après les cotes) ; vide s'il est remplaçant ou pris par un tournoi */
export function matchsICDuJoueur(p: Partie, date: string): CodeMatchIC[] {
  if (joueurIndisponibleIC(p, date)) return [];
  const c = compositionIC(p, date);
  return c ? CODES_IC.filter(code => c.compo[code].some(j => j.id === ID_JOUEUR)) : [];
}

/** le capitaine d'une équipe ; aucun membre quand c'est le joueur */
const capitaineDe = (p: Partie, equipe: number): MembreClub | undefined => (p.capitanat === equipe ? undefined
  : p.effectif.find(m => m.equipe === equipe && m.capitaine) ?? p.effectif.filter(m => m.equipe === equipe).sort((a, b) => valeurIC(b) - valeurIC(a))[0]);

/** où en est le joueur pour l'équipe du dessus : utile à l'interface comme à l'examen hebdomadaire */
/**
 * sans équipe, l'équipe visée : la meilleure, de la 6 à la dernière, dont il dépasse un titulaire de son genre,
 * ou dont son niveau est proche avec un soutien (un partenaire de l'équipe, l'entraîneur) ; sinon celle dont il
 * est proche ; sinon la dernière (une joueuse D7 vise le départemental)
 */
function equipeViseeSansEquipe(effectif: readonly MembreClub[], cotes: Cotes, genre: Genre, soutenu: (n: number) => boolean = () => false): number {
  // seulement les équipes qui existent (une ancienne sauvegarde n'a pas encore le départemental)
  const candidates = Array.from({ length: NOMBRE_EQUIPES - 5 }, (_, k) => 6 + k).filter(n => n === 6 || effectif.some(m => m.equipe === n));
  return candidates.find(n => auDessusDesTitulaires(cotes, titulairesVises(effectif, n, genre)).oui || (niveauProche(cotes, effectif, n, genre) && soutenu(n)))
    ?? candidates.find(n => niveauProche(cotes, effectif, n, genre)) ?? candidates[candidates.length - 1];
}

export function etatSelection(p: Partie) {
  const coachSoutient = entraineurSoutient((p.entraineur ?? SUIVI_INITIAL).confiance, tauxPresence(p.entraineur ?? SUIVI_INITIAL));
  const visee = p.equipe == null
    ? equipeViseeSansEquipe(p.effectif, p.cotes, p.joueur.genre, n => coachSoutient || !!partenaireSoutien(p.effectif, n, p.relations ?? {}))
    : equipeAuDessus(p.equipe);
  if (visee == null) return null;
  const suivi = p.selection ?? SELECTION_INITIALE;
  const titulaires = titulairesVises(p.effectif, visee, p.joueur.genre);
  const auDessus = auDessusDesTitulaires(p.cotes, titulaires);
  const proche = niveauProche(p.cotes, p.effectif, visee, p.joueur.genre);
  const partenaire = partenaireSoutien(p.effectif, visee, p.relations ?? {});
  const coach = p.entraineur ?? SUIVI_INITIAL;
  return {
    visee, division: pouleDeLEquipe(p, visee)?.division ?? "", titulaires, auDessus, proche,
    semaines: suivi.equipeVisee === visee ? suivi.semainesAuDessus : 0,
    partenaire, entraineur: entraineurSoutient(coach.confiance, tauxPresence(coach)),
  };
}

/** dépannages concluants de la saison dans une équipe */
const depannagesReussis = (p: Partie, equipe: number) => p.selection?.depannagesConcluants?.[equipe] ?? 0;

/**
 * examen hebdomadaire, après la mise à jour du classement. Sans équipe, le
 * joueur intègre l'équipe 6 par n'importe quelle voie. Avec une équipe, en
 * cours de saison, seuls le règlement et le classement le font monter (un
 * trimestre au-dessus d'un titulaire), et une fois par saison au plus : les
 * soutiens comptent à l'intersaison
 */
function examinerSelection(p: Partie, date: string): Partie {
  const e = etatSelection(p);
  if (!e) return p;
  const semaines = e.auDessus.oui ? e.semaines + 1 : 0;
  const q: Partie = { ...p, selection: { ...(p.selection ?? SELECTION_INITIALE), equipeVisee: e.visee, semainesAuDessus: semaines } };
  // le règlement d'abord : brûlé dans son équipe, ou une équipe qui dépasserait la valeur de celle du dessus
  const brule = p.equipe != null ? interditEnEquipe(p, p.equipe) : null;
  const divisions = divisionsDuClub(p);
  const horsNationale = (n: number) => n !== 1 && niveauDivision(divisions[n] ?? "") !== "national";
  const depasse = p.equipe != null && horsNationale(p.equipe) && horsNationale(e.visee)
    && valeurEquipeDuClub(p, p.equipe, true) > valeurEquipeDuClub(p, e.visee, true) && valeurEquipeDuClub(p, p.equipe, false) <= valeurEquipeDuClub(p, e.visee, true);
  const sansEquipe = p.equipe == null;
  // déjà monté cette saison : on attend l'intersaison
  const dejaMonte = !sansEquipe && p.equipeDebutSaison != null && p.equipe !== p.equipeDebutSaison;
  const voie: VoieSelection | null = brule && !interditEnEquipe(p, e.visee) ? "brule" : depasse ? "valeur"
    : dejaMonte ? null
    : semaines >= SEMAINES_TRIMESTRE ? "classement"
    : !sansEquipe ? null
    : e.proche && e.partenaire ? "partenaire" : e.proche && e.entraineur ? "entraineur" : null;
  if (!voie) return q;
  return integrer(q, date, e, voie, brule, false);
}

/**
 * à l'intersaison, le capitaine de l'équipe du dessus fait le bilan : il
 * prend le joueur s'il est au-dessus d'un titulaire, ou si son niveau est
 * proche et qu'un partenaire, l'entraîneur ou ses dépannages le recommandent
 */
function selectionIntersaison(p: Partie, date: string): Partie {
  if (p.equipe == null) return p;
  const e = etatSelection(p);
  if (!e) return p;
  const voie: VoieSelection | null = e.auDessus.oui ? "classement" : !e.proche ? null
    : depannagesReussis(p, e.visee) >= DEPANNAGES_SOUTIEN ? "depannage"
    : e.partenaire ? "partenaire" : e.entraineur ? "entraineur" : null;
  return voie ? integrer(p, date, e, voie, null, true) : p;
}

/** le joueur intègre l'équipe du dessus : messages du capitaine, du groupe, journal et objectifs */
function integrer(q: Partie, date: string, e: NonNullable<ReturnType<typeof etatSelection>>, voie: VoieSelection, brule: string | null, intersaison: boolean): Partie {
  const p = q;
  const capitaine = capitaineDe(q, e.visee);
  const recus: Message[] = [];
  const detail = voie === "classement" ? (e.auDessus.simple ? "en simple" : "en mixte") : voie === "partenaire" ? e.partenaire!.nom
    : voie === "brule" ? brule! : voie === "valeur" ? `l'équipe ${p.equipe}` : voie === "depannage" ? String(depannagesReussis(p, e.visee)) : "";
  if (voie === "partenaire") recus.push(messageSoutienPartenaire(e.partenaire!, p.joueur.nom, e.visee, date));
  if (voie === "entraineur") recus.push(messageSoutienEntraineur(p.joueur.nom, e.visee, date));
  if (capitaine) {
    const selection = messageSelection(capitaine, p.joueur.nom, e.visee, e.division, voie, detail, date, intersaison);
    recus.push(selection);
    const groupe = filEquipe(e.visee, e.division);
    recus.push(reponseDe(groupe, "", `${capitaine.nom} a ajouté ${p.joueur.nom}`, date, heureApres(selection.heure, `${date}|ajout-equipe`, 1, 5), `equipe-${e.visee}|ajout`));
    const coequipier = q.effectif.find(m => m.equipe === e.visee && m.id !== capitaine.id);
    if (coequipier) recus.push(reponseDe(groupe, coequipier.nom, choisirReponse(`${date}|equipe|bienvenue`, ["Bienvenue dans l'équipe ! 🔥", "Yes, bienvenue ! 💪", "Trop bien, bienvenue 🙌"]),
      date, heureApres(selection.heure, `${date}|bienvenue-equipe`, 6, 30), `equipe-${e.visee}|bienvenue`));
  }
  const raison = {
    classement: intersaison ? `cote au-dessus des titulaires ${detail}` : `cote au-dessus des titulaires ${detail} depuis un trimestre`, partenaire: `soutien de ${detail}`,
    entraineur: "recommandation de l'entraîneur", depannage: `${detail} dépannages réussis dans la saison`,
    brule: `règlement : brûlé pour l'équipe ${p.equipe} (${brule})`,
    valeur: `règlement : avec toi, l'équipe ${p.equipe} dépasserait la valeur de l'équipe ${e.visee} (art. 5)`,
  }[voie];
  q = {
    ...q, equipe: e.visee, selection: SELECTION_INITIALE, capitanat: q.capitanat === q.equipe ? null : q.capitanat,
    // la première équipe de la saison (la première sélection de la première saison) : pour voir s'il y stagne
    equipeDebutSaison: intersaison ? e.visee : q.equipeDebutSaison === undefined && q.equipe == null ? e.visee : q.equipeDebutSaison ?? q.equipe,
    journal: [...q.journal, { date, type: "objectif", texte: `Sélection${intersaison ? " pour la nouvelle saison" : ""} : tu intègres l'équipe ${e.visee} (${e.division}), ${raison}.` }] };
  // objectifs de carrière liés aux équipes
  const atteints = [...q.objectifsAtteints];
  for (const [id, n] of [["equipe-2", 2], ["equipe-1", 1]] as const) {
    if (e.visee <= n && !atteints.includes(id)) {
      atteints.push(id);
      const o = OBJECTIFS_CLUB.find(x => x.id === id)!;
      q.journal.push({ date, type: "objectif", texte: `Objectif atteint : ${o.nom}${o.debloque ? ` (débloque ${o.debloque})` : ""}.` });
    }
  }
  return recevoir({ ...q, objectifsAtteints: atteints }, recus);
}

/** la veille d'une rencontre, le capitaine annonce la composition */
/** combien de jours avant une rencontre les absences prévues sont annoncées sur le groupe de l'équipe */
export const ANNONCE_ABSENCE_IC = 4;

/**
 * les joueurs de l'équipe absents à la prochaine rencontre le disent sur
 * le groupe : un empêchement dès quatre jours avant, une blessure dès
 * qu'elle arrive ; le joueur lui-même prévient s'il est blessé ou en tournoi
 */
function prevenirAbsencesIC(p: Partie, date: string): Partie {
  if (p.equipe == null) return p;
  const poule = pouleDeLEquipe(p, p.equipe);
  const gab = poule?.equipes.find(e => e.gab === p.equipe);
  const r = gab && poule!.rencontres.filter(x => !x.jouee && x.date > date && x.date <= plusJours(date, ANNONCE_ABSENCE_IC)
    && (x.domicile === gab.id || x.exterieur === gab.id)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!poule || !r) return p;
  const jour = r.date, equipe = p.equipe;
  const deja = new Set((p.messages ?? []).map(m => m.id));
  const annonce = (id: string) => [...deja].some(x => x.endsWith(`|absence-ic|${id}|${jour}`));
  const capitaine = capitaineDe(p, equipe);
  const recus: Message[] = [];
  for (const m of p.effectif.filter(x => x.equipe === equipe)) {
    if (annonce(m.id)) continue;
    // une blessure se dit quand elle est là, pas quand elle est tirée à l'avance
    const blesse = (p.blessuresMembres ?? []).some(b => b.id === m.id && b.debut <= date && estBlesseLe(b, jour));
    const motif = blesse ? "blessure" : absentIC(p, m.id, jour) && !blessureDuMembre(p, m.id, jour) ? "absence" : null;
    if (motif) recus.push(...messagesAbsenceIC(m, false, motif, capitaine, equipe, poule.division, jour, date));
  }
  if (!annonce(ID_JOUEUR)) {
    const motif = p.blessure && p.blessure.debut <= date && estBlesseLe(p.blessure, jour) ? "blessure" : planDuJour(p, jour).tableau ? "tournoi" : null;
    if (motif) recus.push(...messagesAbsenceIC({ id: ID_JOUEUR, nom: p.joueur.nom, genre: p.joueur.genre }, true, motif, capitaine, equipe, poule.division, jour, date));
  }
  return recus.length ? recevoir(p, recus) : p;
}

function annoncerComposition(p: Partie, date: string): Partie {
  const demain = plusJours(date, 1);
  const r = rencontreDuJoueur(p, demain);
  if (!r) return p;
  const equipe = equipeDuJour(p, demain)!;
  const capitaine = capitaineDe(p, equipe);
  if (!capitaine) {
    // le joueur est capitaine : il a envoyé sa composition, ou laissé faire (les cotes décident)
    const choisie = p.compositionsIC?.[r.rencontre.id];
    return { ...p, journal: [...p.journal, { date, type: "interclubs", texte: choisie ? `Interclubs demain : ta composition est envoyée à l'équipe ${equipe}.` : `Interclubs demain : pas de composition de ta part, l'équipe ${equipe} jouera la composition d'après les cotes.` }] };
  }
  const adverse = r.rencontre.domicile === `gab-${equipe}` ? r.rencontre.exterieur : r.rencontre.domicile;
  // la compo complète, annoncée à toute l'équipe sur le groupe
  const { compo, presents } = compositionIC(p, demain)!;
  const nomDe = (j: { id: string; nom: string }) => (j.id === ID_JOUEUR ? p.joueur.nom : j.nom);
  const lignes = CODES_IC.filter(code => compo[code].length).map(code => ({ code, noms: compo[code].map(nomDe) }));
  const alignes = new Set(CODES_IC.flatMap(code => compo[code].map(j => j.id)));
  const remplacants = presents.filter(j => !alignes.has(j.id)).map(nomDe);
  const annonce = messageComposition(capitaine, equipe, r.poule.division, lignes, remplacants, nomEquipe(r.poule, adverse), date);
  if (planDuJour(p, demain).tableau || joueurBlesseLe(p, demain)) {
    return recevoir({ ...p, journal: [...p.journal, { date, type: "interclubs", texte: `Interclubs demain : tu es absent·e (${joueurBlesseLe(p, demain) ? "blessure" : "tournoi"}), l'équipe ${equipe} jouera sans toi.` }] }, [annonce]);
  }
  const codes = matchsICDuJoueur(p, demain);
  const recus = [annonce];
  // le dimanche, l'équipe a ses habitudes : un verre après la rencontre
  if (jourSemaine(demain) === 0 && !(p.social?.sorties ?? []).some(x => x.date === demain)) {
    const coequipiers = presents.filter(j => j.id !== ID_JOUEUR).map(j => membreDe(p, j.id)).filter((m): m is MembreClub => !!m && !m.jeune);
    const auteur = coequipiers.find(m => m.id !== capitaine.id) ?? capitaine;
    if (coequipiers.length) recus.push(messageVerreApresIC(auteur, equipe, r.poule.division, date, demain, participantsVerreIC(p, demain, auteur, coequipiers)));
  }
  // remplaçant : l'équipe du dessous, si elle joue aussi demain et si le règlement le permet encore, lui propose de venir
  const dessous = equipe + 1;
  const pouleDessous = pouleDeLEquipe(p, dessous);
  const gabDessous = pouleDessous?.equipes.find(e => e.gab === dessous);
  const joueDemain = gabDessous && pouleDessous!.rencontres.some(x => x.date === demain && !x.jouee && (x.domicile === gabDessous.id || x.exterieur === gabDessous.id));
  const capitaineDessous = joueDemain ? capitaineDe(p, dessous) : undefined;
  if (!codes.length && !p.depannage && joueDemain && capitaineDessous && !interditEnEquipe(p, dessous)) {
    recus.push(messageRenfort(capitaineDessous, p.joueur.nom, dessous, equipe, pouleDessous!.division, date, demain));
  }
  return recevoir(p, recus);
}

/** à l'arrivée, un classement déjà au-dessus d'un titulaire de l'équipe 6 vaut un trimestre (la saison passée) */
function selectionALArrivee(effectif: MembreClub[], cotes: Cotes, genre: Genre): SuiviSelection {
  const visee = equipeViseeSansEquipe(effectif, cotes, genre);
  const auDessus = auDessusDesTitulaires(cotes, titulairesVises(effectif, visee, genre)).oui;
  return { equipeVisee: visee, semainesAuDessus: auDessus ? SEMAINES_TRIMESTRE - 1 : 0 };
}

// ---------------------------------------------------------------- journée d'interclubs du joueur

/** le matin d'une rencontre où le joueur est aligné : tout est simulé, rien n'est encore dévoilé */
function preparerJourneeIC(p: Partie): Partie {
  const { interclubs, points, jouees, hasard } = simulerInterclubs(p, p.date);
  const ordre = jouees
    // seules les rencontres de l'équipe du joueur (la poule joue aussi d'autres rencontres ce jour-là)
    .filter(x => x.poule.equipeGab === equipeDuJour(p, p.date) && [x.rencontre.domicile, x.rencontre.exterieur].includes(`gab-${equipeDuJour(p, p.date)}`))
    .sort((a, b) => a.rencontre.journee - b.rencontre.journee)
    .flatMap(({ rencontre }) => (rencontre.matchs ?? []).flatMap(m => (m.code === "MO" ? [] : [{ rencontre: rencontre.id, code: m.code, joueur: m.joueurs.some(c => c.includes(ID_JOUEUR)) }])));
  return {
    ...p,
    journeeIC: {
      date: p.date, equipe: equipeDuJour(p, p.date)!, interclubs, points: [...points.entries()], hasard,
      jouees: jouees.map(x => ({ equipe: x.poule.equipeGab, rencontre: x.rencontre.id })), ordre, revele: 0,
    },
  };
}

/** le prochain match du joueur dans la journée d'interclubs, s'il en reste un */
export const prochainMatchICDuJoueur = (p: Partie) => {
  const j = p.journeeIC;
  if (!j) return null;
  const i = j.ordre.findIndex((m, k) => k >= j.revele && m.joueur);
  return i >= 0 ? { ...j.ordre[i], index: i } : null;
};

/** dévoile le match suivant de la journée d'interclubs, quel qu'il soit */
export function jouerMatchSuivantIC(p: Partie): Partie {
  const j = p.journeeIC;
  return j ? { ...p, journeeIC: { ...j, revele: Math.min(j.ordre.length, j.revele + 1) } } : p;
}

/** dévoile les matchs qui précèdent le prochain match du joueur, sans jouer le sien */
export function allerAMonMatchIC(p: Partie): Partie {
  const j = p.journeeIC, prochain = prochainMatchICDuJoueur(p);
  return j && prochain ? { ...p, journeeIC: { ...j, revele: prochain.index } } : p;
}

/** joue jusqu'au prochain match du joueur inclus (les matchs qui le précèdent se jouent avant) */
export function jouerProchainMatchIC(p: Partie): Partie {
  const j = p.journeeIC;
  if (!j) return p;
  if (j.matchEnCours) return finirMatch(p);
  const prochain = prochainMatchICDuJoueur(p);
  return { ...p, journeeIC: { ...j, revele: prochain ? prochain.index + 1 : j.ordre.length } };
}

/** termine la journée d'interclubs (les matchs restants sont joués) et passe au lendemain */
export function terminerJourneeIC(p: Partie): Partie {
  // un match commencé va au bout
  if (p.journeeIC?.matchEnCours) p = finirMatch(p);
  const j = p.journeeIC;
  if (!j) return p;
  const jouees = j.jouees.map(({ equipe, rencontre }) => {
    const poule = j.interclubs.poules.find(x => x.equipeGab === equipe)!;
    return { poule, rencontre: poule.rencontres.find(r => r.id === rencontre)! };
  });
  // les adversaires du joueur se dévoilent un peu plus
  const mesAdversaires = j.ordre.filter(m => m.joueur).flatMap(o => { const x = matchICDuJoueur(j, o.rencontre, o.code); return x ? x.m.noms[1 - x.k] : []; });
  const mesResultats = j.ordre.filter(m => m.joueur).flatMap(o => { const x = matchICDuJoueur(j, o.rencontre, o.code); return x && x.m.sets.length ? [x.m.vainqueur === x.k] : []; });
  const avecMoral = { ...p, journeeIC: null, motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + pertesAdoucies(p, motivationDeLaJournee(mesResultats))) };
  const q = appliquerInterclubs(reperer(avecMoral, mesAdversaires), j.date, j.interclubs, new Map(j.points), jouees, j.hasard);
  const disc = (code: string): Discipline => (code.startsWith("S") ? "simple" : code.startsWith("DX") || code === "MO" ? "mixte" : "double");
  // un match géré fatigue moins, un match joué à fond fatigue plus
  return finirJour(q, j.ordre.filter(m => m.joueur).map((m, i) => ({ id: "match-competition", duree: Math.round(35 * (j.depenses?.[i]?.effort ?? 1)), discipline: disc(m.code) })));
}

/** une perte de moral, adoucie par le talent « Bonne humeur » */
const pertesAdoucies = (p: Partie, delta: number) => (delta < 0 ? delta * (1 - atout(p, "bonne-humeur")) : delta);

/** variation de motivation d'une journée de compétition : victoires, défaites (une série pèse plus), finale, titre */
function motivationDeLaJournee(victoires: boolean[], stade?: string): number {
  let delta = 0, suite = 0;
  for (const v of victoires) {
    suite = v ? 0 : suite + 1;
    delta += v ? MOTIVATION.victoire : MOTIVATION.defaite + (suite > 2 ? MOTIVATION.serieDefaites : 0);
  }
  return delta + (stade === "vainqueur" ? MOTIVATION.titre : stade === "finale" ? MOTIVATION.finale : 0);
}

/**
 * la motivation au soir d'une journée ordinaire : elle revient vers son
 * niveau habituel ; un niveau franchi la remonte ; épuisé, ou sans
 * compétition depuis trois semaines, on se lasse
 */
function motivationDuJour(p: Partie, date: string, forme: number, niveauxGagnes: number): number {
  let m = p.motivation ?? MOTIVATION_DEPART;
  m += (MOTIVATION_HABITUELLE - m) * RETOUR_PAR_JOUR;
  m += niveauxGagnes * MOTIVATION.niveau;
  if (forme < 45) m += pertesAdoucies(p, MOTIVATION.epuise);
  // le soir d'un troisième week-end de compétition d'affilée : la lassitude
  const samedi = jourSemaine(date) === 0 ? plusJours(date, -1) : jourSemaine(date) === 6 ? date : null;
  if (samedi && jourSemaine(date) === 0) {
    const competition = (s: string) => p.resultats.some(r => r.date === s || r.date === plusJours(s, 1));
    if ([0, 7, 14].every(k => competition(plusJours(samedi, -k)))) m += pertesAdoucies(p, MOTIVATION.enchainement);
  }
  const derniere = [...p.resultats.map(r => r.date), debutSaison(p.saison ?? 0)].sort().at(-1)!;
  if (plusJours(derniere, SEUIL_ROUTINE) < date && !enVacances(date, p.saison ?? 0)) m += pertesAdoucies(p, MOTIVATION.routine);
  return borneMotivation(m);
}

/** un jour de plus, en jouant d'un bloc la journée de tournoi ou d'interclubs en cours (simulations, tests) */
export const avancerJourAuto = (p: Partie): Partie =>
  p.journee ? terminerJournee(p) : p.journeeIC ? terminerJourneeIC(p) : p.journeeEquipes ? terminerJourneeEquipes(p) : avancerJour(composerAutomatiquement(repondreInvitationAuto(p)));

/** événements qui méritent qu'on s'arrête : sélection, objectif, classement, créneau, fin de saison, tirage */
const TYPES_MAJEURS: readonly TypeEvenement[] = ["objectif", "classement", "creneau", "saison", "tirage", "blessure"];
export const estMajeur = (e: Evenement) => TYPES_MAJEURS.includes(e.type);
/** messages auxquels il faut répondre avant une date */
const ACTIONS_MAJEURES = ["sortie", "invitation-verre", "rejoindre", "depannage", "voyage", "creneau", "evenement", "stage", "planning-jeunes"];

/** ce qui s'est passé de majeur entre deux états de la partie */
export function evenementsMajeurs(avant: Partie, apres: Partie): { journal: Evenement[]; messages: Message[] } {
  return {
    journal: apres.journal.slice(avant.journal.length).filter(estMajeur),
    messages: (apres.messages ?? []).slice((avant.messages ?? []).length).filter(m => m.action && ACTIONS_MAJEURES.includes(m.action.type)),
  };
}

/**
 * avance jusqu'au lundi suivant, mais s'arrête le matin d'un jour de match
 * (tournoi, interclubs) pour le jouer, et après un jour qui apporte un
 * événement majeur, pour ne pas le manquer
 */
export function avancerJusquAuLundi(p: Partie): Partie {
  let partie = p;
  do {
    if (partie.terminee || enJournee(partie) || enAttente(partie)) return partie;
    const avant = partie;
    partie = avancerJour(partie);
    const majeurs = evenementsMajeurs(avant, partie);
    if (majeurs.journal.length || majeurs.messages.length) return partie;
  } while (jourSemaine(partie.date) !== 1 && !enJournee(partie));
  return partie;
}

/** une rencontre de l'équipe du joueur est-elle à venir ? */
export const rencontreAVenir = (p: Partie): boolean =>
  p.equipe != null && !!p.interclubs?.poules.find(x => x.equipeGab === p.equipe)?.rencontres.some(r => !r.jouee && r.date >= p.date);

/** affinité avec les connaissances de départ : juste au-dessus du seuil de partenaire */
export const AFFINITE_CONNAISSANCE = SEUIL_PARTENAIRE + 2;

/** deux adultes du mardi du niveau du joueur : un pour le double (même genre), un pour le mixte */
function connaissancesDeDepart(effectif: MembreClub[], cotes: Cotes, genre: Genre): MembreClub[] {
  const proche = (d: Discipline, g: Genre) => effectif
    .filter(m => !m.jeune && m.genre === g && m.creneaux?.includes("mardi"))
    .sort((a, b) => Math.abs(a.cotes[d] - cotes[d]) - Math.abs(b.cotes[d] - cotes[d]))[0];
  return [proche("double", genre), proche("mixte", genre === "homme" ? "femme" : "homme")].filter((m): m is MembreClub => !!m);
}

// ---------------------------------------------------------------- saisons suivantes

/** le bilan d'interclubs de la saison qui s'achève (montées, descentes) */
export const bilanDeSaison = (p: Partie) => bilanInterclubs(p.interclubs);

/** un été tranquille : un peu de jeu, une condition modeste à la reprise */
function etePasse() {
  let forme = ETAT_FORME_REPOS;
  for (let j = 0; j < 42; j++) forme = avancerJourForme(forme, j % 7 === 2 ? 450 : 0);
  return forme;
}

/**
 * passe à la saison suivante : montées et descentes en interclubs, membres
 * qui évoluent (les jeunes progressent), équipes conservées à un échange
 * près entre équipes voisines, nouveau calendrier, été de repos ; le joueur garde son équipe, ses
 * attributs, ses classements et ses relations (un peu estompées)
 */
export function saisonSuivante(p: Partie): Partie {
  if (!p.terminee) throw new Error("La saison n'est pas terminée.");
  const saison = (p.saison ?? 0) + 1;
  const h = creerHasard(p.hasard);
  const debut = debutSaison(saison);
  const bilan = bilanInterclubs(p.interclubs);
  const niveaux = Object.fromEntries(bilan.map(b => [b.equipe, b.nouvelle]));
  // les équipes restent les mêmes, à un échange près entre équipes voisines
  // une ancienne sauvegarde sans équipes départementales : elles se forment à la rentrée
  const avecDepartemental = p.effectif.some(m => (m.equipe ?? 0) >= 7) ? p.effectif : completerEquipesDepartementales(p.effectif, m => !/^m\d+$/.test(m.id) || DONNEES_CLUB.membres[Number(m.id.slice(1)) - 1]?.anonyme !== true);
  // l'intersaison : chacun prend un an, des membres partent, de nouveaux arrivent (les proches du joueur restent)
  const proches = new Set(Object.entries(p.relations ?? {}).filter(([, r]) => r.affinite >= SEUIL_PARTENAIRE).map(([id]) => id));
  const renouvele = renouvelerEffectif(h, evoluerEffectif(h, avecDepartemental), saison, proches);
  const reparti = affecterCreneaux(ajusterEquipes(renouvele.effectif), p.graine + saison);
  // les cercles sont recalculés (équipes et âges changent) ; le joueur garde sa place dans ceux qui ressemblent aux siens
  const cerclesBruts = cerclesDuClub(reparti, p.graine + saison);
  const effectif = alignerCreneauxSurCercles(reparti, cerclesBruts, p.graine + saison);
  const siens = cerclesDe(p).filter(c => c.includes(ID_JOUEUR));
  const cercles = cerclesBruts.map(c => (siens.some(s => s.filter(x => c.includes(x)).length >= Math.max(2, s.length / 2)) ? [...c, ID_JOUEUR] : c));
  // la ligue régionale de la saison suivante : montées et descentes de toutes les poules (celles du club jouées, les autres simulées)
  const ligue = p.interclubs.ligue
    ? ligueSuivante(p.interclubs.ligue, classementsLigue(p.interclubs.ligue, p.graine, n => {
      const q = p.interclubs.poules.find(x => x.equipeGab === n);
      return q ? classementPouleIC(q).map(l => l.equipe.code ?? "") : null;
    }), niveaux, p.graine)
    : null;
  const interclubs = genererInterclubs(h, niveaux, saison, ligue);
  const calendrier = genererCalendrier(h, [], saison, DONNEES_CLUB.tournoisRecurrents, CALENDRIER_REGIONAL, weekendsInterclubsRegionaux(saison), CIRCUITS_JEUNES_ISERE, CHAMPIONNATS);
  // l'été estompe un peu les relations et la confiance de l'entraîneur
  // ceux qui sont partis ne comptent plus parmi les relations
  const partis = new Set(renouvele.partis.map(m => m.id));
  let relations = Object.fromEntries(Object.entries(p.relations ?? {}).filter(([id]) => !partis.has(id)));
  for (let i = 0; i < 8; i++) relations = estomper(relations);
  const entraineur = p.entraineur ? { ...p.entraineur, confiance: Math.max(0, p.entraineur.confiance - 8), absencesDeSuite: 0 } : SUIVI_INITIAL;
  const journal: Evenement[] = [
    ...bilan.filter(b => b.evolution !== "maintien").map(b => ({
      date: finSaison(saison - 1), type: "interclubs" as const,
      texte: `Équipe ${b.equipe} : ${b.rang}e en ${b.division}, ${b.evolution === "montée" ? "monte" : "descend"} en ${b.nouvelle}.`,
    })),
    { date: debut, type: "saison", texte: `Début de la saison ${libelleSaison(saison)}, classé${accord(p)} ${formatClassements(p.classements)}${p.equipe ? `, en équipe ${p.equipe}` : ""}.` },
    ...(renouvele.partis.length ? [{ date: debut, type: "info" as const, texte: `Intersaison : ${renouvele.partis.length} membres ont quitté le club, ${renouvele.arrives.length} nouveaux adhérents arrivent.` }] : []),
  ];
  const atteints = [...p.objectifsAtteints];
  // le Top 12 de 2026-2027 devient l'Élite (1 et 2) en 2027-2028
  if (p.equipe === 1 && ["Top 12", "Élite 1", "Élite 2"].includes(niveaux[1]) && !atteints.includes("top-12")) {
    atteints.push("top-12");
    journal.push({ date: debut, type: "objectif", texte: "Objectif atteint : Faire monter l'équipe 1 en Top 12." });
  }
  const suite: Partie = {
    ...p,
    saison, date: debut, terminee: false, hasard: h.etat(),
    joueur: p.joueur.age != null ? { ...p.joueur, age: p.joueur.age + 1 } : p.joueur,
    calendrier, interclubs, effectif, relations, entraineur, cercles,
    blessuresMembres: blessuresDesMembres(creerHasard((p.graine + saison) ^ 0x5eed), effectif, debut, 300), depannage: null, compteurIC: COMPTEUR_VIDE,
    etat: { ...p.etat, forme: etePasse() },
    attributsDebutSaison: { ...p.etat.attributs },
    matchsSaison: zeros(), inscriptions: [], equipesTournoi: [], journee: null, journeeIC: null, journeeEquipes: null,
    programme: { ...p.programme, exceptions: {} },
    social: p.social ? { ...p.social, sorties: [] } : p.social,
    // les soirées et les stages reviennent chaque année : il faudra s'y réinscrire
    agenda: undefined,
    palmares: [...(p.palmares ?? []), ...bilan.map(b => ({ ...b, saison: saison - 1 }))],
    objectifsAtteints: atteints,
    journal: [...p.journal, ...journal],
    // le téléphone garde les derniers messages, plus le mail de rentrée du président
    // les messages de la saison passée sont considérés comme lus pendant l'été
    messages: [...(p.messages ?? []).slice(-150).map(m => ({ ...m, lu: true })), messageNouvelleSaison(p.joueur.nom, libelleSaison(saison), bilan, p.equipe, debut)],
    compositionsIC: {},
    historiqueCotes: [...(p.historiqueCotes ?? []), { date: debut, cotes: p.cotes }],
  };
  // le bilan du capitaine du dessus ; sinon, le capitanat peut être proposé à qui est resté toute la saison
  const choisi = selectionIntersaison(suite, debut);
  const monte = choisi.equipe !== p.equipe;
  return avecDatesDeSaison({
    ...choisi,
    messages: [...(choisi.messages ?? []), ...(monte ? [] : proposerCapitanat({ ...p, interclubs }, debut))],
    equipeDebutSaison: choisi.equipe,
    // les dépannages de la saison passée sont oubliés
    selection: { ...(choisi.selection ?? SELECTION_INITIALE), depannagesConcluants: {} },
  });
}

// ---------------------------------------------------------------- blessures

/** les membres qui ne sont pas blessés ce jour-là */
export const disponibles = (p: Partie, date: string): MembreClub[] => {
  const blesses = membresBlessesLe(p.blessuresMembres, date);
  return blesses.size ? p.effectif.filter(m => !blesses.has(m.id)) : p.effectif;
};

/** chance qu'un membre soit absent un jour d'interclubs (travail, déplacement, famille) */
export const CHANCE_ABSENCE_IC = 0.04;
export const absentIC = (p: Partie, id: string, date: string) => aleaDeCle(`${p.graine}|${date}|${id}|absent-ic`) < CHANCE_ABSENCE_IC;
/** les membres disponibles pour une rencontre d'interclubs : ni blessés, ni absents */
const disponiblesIC = (p: Partie, date: string) => disponibles(p, date).filter(m => !absentIC(p, m.id, date));

export const joueurBlesseLe = (p: Partie, date: string) => estBlesseLe(p.blessure, date);

/** la blessure d'un membre en cours à une date, s'il en a une */
export const blessureDuMembre = (p: Partie, id: string, date: string) => (p.blessuresMembres ?? []).find(b => b.id === id && estBlesseLe(b, date));

/** fin de journée : le joueur peut se blesser s'il a joué (plus en surcharge), ou revenir de blessure */
function blessuresDuJour(p: Partie, date: string, charge: number, matin: LectureForme, match: boolean): Partie {
  const lendemain = plusJours(date, 1);
  if (p.blessure && lendemain > p.blessure.fin) {
    return recevoir({ ...p, blessure: null, journal: [...p.journal, { date, type: "blessure", texte: `Retour de blessure (${p.blessure.nom.toLowerCase()}) : tu peux rejouer.` }] },
      [messageRetourBlessure(p.joueur.nom, date)]);
  }
  if (p.blessure && date >= p.blessure.debut) return p;
  if (aleaDeCle(`${p.graine}|${date}|blessure`) >= risqueDuJour(charge, matin, match) * (1 - atout(p, "solide"))) return p;
  const b = tirerBlessure(aleaDeCle(`${p.graine}|${date}|blessure-type`), aleaDeCle(`${p.graine}|${date}|blessure-duree`), lendemain);
  const fourchette = `entre le ${Number(b.estimation[0].slice(8))}/${b.estimation[0].slice(5, 7)} et le ${Number(b.estimation[1].slice(8))}/${b.estimation[1].slice(5, 7)}`;
  return recevoir({
    ...p, blessure: b,
    journal: [...p.journal, { date, type: "blessure", texte: `Blessure : ${b.nom.toLowerCase()}. Retour estimé ${fourchette} ; pas d'entraînement ni de compétition d'ici là.` }],
  }, [messageBlessure(p.joueur.nom, b.nom, fourchette, date)]);
}

/** l'équipe dans laquelle le joueur joue à une date : la sienne, ou celle qu'il dépanne */
export const equipeDuJour = (p: Partie, date: string): number | null => (p.depannage?.date === date ? p.depannage.equipe : p.equipe);

/**
 * deux jours avant une rencontre de l'équipe du dessus, s'il y manque des
 * joueurs de son genre (blessés, absents) au point de ne plus pouvoir couvrir
 * les matchs, et que le joueur est libre, le capitaine lui demande de dépanner
 */
function proposerDepannage(p: Partie, date: string): Partie {
  const visee = equipeAuDessus(p.equipe);
  const jour = plusJours(date, 2);
  if (visee == null || p.depannage || joueurBlesseLe(p, jour) || planDuJour(p, jour).tableau) return p;
  const poule = pouleDeLEquipe(p, visee);
  const r = poule?.rencontres.find(x => x.date === jour && !x.jouee && [x.domicile, x.exterieur].includes(`gab-${visee}`));
  if (!poule || !r) return p;
  const blesses = membresBlessesLe(p.blessuresMembres, jour);
  // le capitaine ne cherche un dépanneur que s'il lui manque vraiment du monde de ce genre
  const deSonGenre = p.effectif.filter(m => m.equipe === visee && m.genre === p.joueur.genre);
  const manquants = deSonGenre.filter(m => blesses.has(m.id) || absentIC(p, m.id, jour));
  const absent = manquants[0];
  if (!absent || deSonGenre.length - manquants.length >= MINIMUM_PAR_GENRE) return p;
  if ((p.messages ?? []).some(m => m.action?.type === "depannage" && (m.action as { date: string }).date === jour)) return p;
  const capitaine = capitaineDe(p, visee);
  // jouer là-haut peut brûler le joueur pour sa propre équipe : le capitaine le prévient
  const brulees = equipesQueBruleraitUneRencontre(p.compteurIC ?? COMPTEUR_VIDE, visee, jour, divisionsDuClub(p));
  // sa propre équipe joue peut-être le même jour : il manquerait sa rencontre (le règlement l'autorise, dans la limite du brûlage)
  const memeJour = p.equipe != null && pouleDeLEquipe(p, p.equipe)?.rencontres.some(x => x.date === jour && !x.jouee && [x.domicile, x.exterieur].includes(`gab-${p.equipe}`));
  const avertissement = [
    memeJour ? `L'équipe ${p.equipe} joue aussi ce jour-là : tu manquerais sa rencontre, son capitaine s'arrangera.` : "",
    p.equipe != null && brulees.includes(p.equipe) ? `Attention : avec cette rencontre, tu ne pourras plus jouer en équipe ${p.equipe} cette saison (règlement), tu resterais avec nous.` : "",
  ].filter(Boolean).join(" ") || undefined;
  return capitaine ? recevoir(p, [messageDepannage(capitaine, absent, p.joueur.nom, visee, poule.division, date, jour, avertissement)]) : p;
}

// ---------------------------------------------------------------- les joueurs N partent loin

/** part de tournois hors région supposée pour un joueur N sans historique */
const HORS_REGION_N = 0.35;

/**
 * le lundi, quand le joueur approche du niveau N (R5 ou mieux), un membre N
 * qui a l'habitude de jouer hors région lui propose parfois un gros tournoi
 * national, covoiturage compris
 */
function proposerVoyage(p: Partie, date: string): Partie {
  if (rangClassement(meilleurClassement(p)) < rangClassement("R5") || aleaDeCle(`${p.graine}|${date}|voyage`) >= 0.2) return p;
  const voyageurs = disponibles(p, date).filter(m => !m.jeune && rangClassement(DISCIPLINES.map(d => classementsMembre(m)[d]).reduce((a, b) => (rangClassement(b) > rangClassement(a) ? b : a))) >= rangClassement("N3")
    && (m.horsRegion ?? HORS_REGION_N) >= 0.3);
  if (!voyageurs.length) return p;
  const deja = new Set([...p.inscriptions.map(i => i.tournoiId), ...(p.messages ?? []).flatMap(x => (x.action?.type === "voyage" ? [x.action.tournoiId] : []))]);
  const membre = voyageurs[Math.floor(aleaDeCle(`${p.graine}|${date}|voyageur`) * voyageurs.length)];
  // le premier gros tournoi lointain où ils peuvent jouer : en simple de préférence ; en double ou en mixte
  // seulement si la paire est permise par le règlement
  for (const t of p.calendrier.filter(x => x.distance > 200 && x.gros && x.date >= plusJours(date, 21) && !deja.has(x.id))) {
    const pairePermise = (x: Discipline) => x === "simple" || ((x === "mixte") === (membre.genre !== p.joueur.genre)
      && !refusPaire(t, { classement: p.classements[x], cote: p.cotes[x] }, { classement: classementsMembre(membre)[x], cote: membre.cotes[x] }));
    const d = t.disciplines.find(x => etatInscription(p, t, x) === "ouverte" && x === "simple")
      ?? t.disciplines.find(x => etatInscription(p, t, x) === "ouverte" && pairePermise(x));
    if (d) return recevoir(p, [messageVoyage(membre, p.joueur.nom, t, NOMS_DISCIPLINES[d], date)]);
  }
  return p;
}

// ---------------------------------------------------------------- plan de match

/** le style de jeu du joueur : celui choisi à la création, sinon celui qui ressemble à ses attributs */
export const styleDuJoueur = (p: Partie): StyleJeu => p.joueur.style ?? styleProche(p.etat.attributs);
/** complémentarité du joueur avec un partenaire, en points de cote */
export const complementariteAvec = (p: Partie, nom: string) => complementarite(styleDuJoueur(p), styleDeNom(nom));

/** les adversaires du prochain match du joueur en tournoi : noms, cotes, genres */
export function adversairesDuProchainMatch(p: Partie): { nom: string; cote: number; genre: Genre }[] | null {
  const j = p.journee, m = prochainMatchDuJoueur(p);
  if (!j || !m) return null;
  const adv = m.a.joueur ? m.b : m.a;
  const genres: Genre[] = j.discipline === "mixte" ? ["homme", "femme"] : [p.joueur.genre, p.joueur.genre];
  return adv.noms.map((nom, n) => ({ nom, cote: adv.cotes[n], genre: adv.noms.length === 1 ? p.joueur.genre : genres[n] }));
}

/** les stats du joueur en ce moment (forme entamée par les matchs du jour, moral), dans cette discipline */
export function statsEnMatch(p: Partie, d: Discipline): StatsDuMoment {
  const date = (p.journee ?? p.journeeIC ?? p.journeeEquipes)?.date ?? p.date;
  return statsDuMoment(p.etat.attributs, { matin: lireForme(p.etat.forme).forme, forme: formeDuMoment(p), reference: formeDeReference(date), moral: effetMatch(p.motivation ?? MOTIVATION_DEPART), d, cle: `${p.graine}|${date}` });
}
const attributsEnMatch = (p: Partie, d: Discipline) => statsEnMatch(p, d).attributs;

/** effet d'un plan de jeu contre des adversaires, en points de cote (en double : le ciblage, et un poids moindre du plan) */
function effetDuPlan(p: Partie, plan: PlanDeJeu, adv: { nom: string; cote: number; genre: Genre }[], d: Discipline, habitudes: Habitudes = {}): number {
  const visee = cibleDuPlan(plan, adv.map(a => ficheAdversaire(a.nom, a.cote, a.genre, d)), adv.map(a => a.cote));
  return Math.round((bonusPlan(plan, attributsEnMatch(p, d), visee.lui, habitudes) + effortDuPlan(plan).points) * (d === "simple" ? 1 : POIDS_PLAN_DOUBLE)
    + visee.bonus * (visee.bonus > 0 ? 1 - habitudeDe(habitudes, "cible", plan.cible ?? 0) : 1));
}

// ---------------------------------------------------------------- agenda du club

/**
 * chaque soir : annonces des créneaux annulés, invitations aux événements du
 * club (dix jours avant), propositions de stage (deux semaines et demie
 * avant), et ce que le joueur en retire le jour venu
 */
function gererAgenda(p: Partie, date: string): Partie {
  const saison = p.saison ?? 0;
  const recus: Message[] = [];
  const journal: Evenement[] = [];
  const gains: { id: string; gain: number }[] = [];
  let relations = p.relations ?? {};
  let suivi = p.entraineur;
  let moral = 0;
  for (const a of annulationsDeLaSaison(p.graine, saison).filter(x => x.annonce === date)) recus.push(messageAnnulation(a));
  const inscrit = p.agenda ?? { evenements: [], stages: [] };
  // des membres de tout le club, pas seulement ceux de ses créneaux
  const rencontrer = (cle: string, n: number, filtre: (m: MembreClub) => boolean) => p.effectif
    .filter(m => filtre(m) && !absentIC(p, m.id, date))
    .map(m => ({ m, x: aleaDeCle(`${p.graine}|${cle}|${m.id}`) })).sort((a, b) => a.x - b.x).slice(0, n).map(({ m }) => m);
  for (const e of evenementsDe(p)) {
    const tournoi = e.id === "deplacement" ? tournoiDuDeplacement(p) : undefined;
    const annonce = e.id === "deplacement" ? ANNONCE_DEPLACEMENT : ANNONCE_EVENEMENT;
    if (plusJours(e.date, -annonce) === date && (!e.femmes || p.joueur.genre === "femme")) {
      recus.push(messageEvenement(e, date, tournoi && { nom: libelleTournoi(tournoi), ville: tournoi.ville, cloture: clotureInscriptions(tournoi) }));
    }
    if (e.date === date && inscrit.evenements.includes(e.id)) {
      const jeune = p.joueur.profil === "jeune";
      // au gîte du déplacement : ceux qui jouent le tournoi (des adultes, de tous niveaux), tout un week-end ensemble
      const auGite = e.id === "deplacement" && tournoi;
      const croises = auGite
        ? rencontrer(e.id, e.rencontres, m => !m.jeune && membreJoueCeTournoi(p, tournoi, m) && DISCIPLINES.some(d => peutSInscrire(classementsMembre(m)[d], tournoi)))
        : rencontrer(e.id, e.rencontres, m => (e.femmes ? m.genre === "femme" : true) && (jeune || !m.jeune || e.id === "badnoel"));
      const gain = auGite ? GAIN_DEPLACEMENT : GAIN_EVENEMENT;
      const nouveaux = croises.filter(m => !relations[m.id]);
      // une première rencontre : on fait connaissance
      for (const m of nouveaux) relations = { ...relations, [m.id]: { affinite: AFFINITE_NOUVELLE_RENCONTRE - gain, seances: 0, matchs: 0 } };
      gains.push(...croises.map(m => ({ id: m.id, gain })));
      if (auGite) moral += MORAL_DEPLACEMENT;
      journal.push({ date, type: "relation", texte: `${e.nom} : tu as passé la soirée avec ${croises.map(m => m.nom).join(", ")}${nouveaux.length ? ` (${nouveaux.length} nouvelle${nouveaux.length > 1 ? "s" : ""} connaissance${nouveaux.length > 1 ? "s" : ""})` : ""}.` });
    }
  }
  for (const st of stagesDeLaSaison(saison)) {
    const niveau = rangClassement(meilleurClassement(p)) >= rangClassement("D8") ? "performance" : "progression";
    if (plusJours(st.debut, -18) === date && st.niveau === niveau) {
      // ce qui tombe le week-end juste après le stage : on prévient que la fatigue va peser
      const weekEnd = [plusJours(st.fin, 2), plusJours(st.fin, 3)];
      const tournois = p.inscriptions.flatMap(i => { const t = tournoiDe(p, i.tournoiId); return t && i.disciplines.some(dd => i.statuts?.[dd] !== "refusee" && weekEnd.includes(dateDuTableau(t, dd))) ? [`le tournoi « ${libelleTournoi(t)} »`] : []; });
      const ic = weekEnd.some(d => rencontreDuJour(p, d)) ? ["une rencontre d'interclubs"] : [];
      recus.push(messageStage(st, p.joueur.nom, date, [...new Set([...tournois, ...ic])]));
    }
    if (st.fin === date && inscrit.stages.includes(st.id)) {
      const croises = rencontrer(st.id, 6, m => Math.abs(valeurIC(m) - valeurIC({ cotes: p.cotes })) < 350);
      gains.push(...croises.map(m => ({ id: m.id, gain: 5 })));
      for (const m of croises.filter(m => !relations[m.id])) relations = { ...relations, [m.id]: { affinite: AFFINITE_NOUVELLE_RENCONTRE - 5, seances: 0, matchs: 0 } };
      // quatre jours avec Jordan : il te connaît mieux
      if (st.entraineur === "Jordan THIRIET") suivi = { ...(suivi ?? SUIVI_INITIAL), confiance: Math.min(100, (suivi ?? SUIVI_INITIAL).confiance + 8) };
      journal.push({ date, type: "info", texte: `${st.nom} terminé : quatre journées avec ${st.entraineur.split(" ")[0]}${croises.length ? `, et du temps passé avec ${croises.map(m => m.nom).join(", ")}` : ""}.` });
    }
  }
  const q = recevoir({ ...p, relations, ...(suivi ? { entraineur: suivi } : {}), ...(moral ? { motivation: borneMotivation((p.motivation ?? MOTIVATION_DEPART) + moral) } : {}),
    journal: journal.length ? [...p.journal, ...journal] : p.journal }, recus);
  return proposerDeplacement(rapprocher(q, gains, date), date);
}

/** affinité gagnée avec chaque membre au gîte du déplacement (un week-end entier), et le moral au retour */
export const GAIN_DEPLACEMENT = 10;
export const MORAL_DEPLACEMENT = 6;

// ---------------------------------------------------------------- filière jeunes

/** à partir de quel classement l'entraîneur prend en main le planning d'un jeune */
export const NIVEAU_PLANNING_JEUNES = "R5";

/**
 * un jeune bien classé : toutes les six semaines, Jordan lui propose les gros
 * tournois à venir (TRJ, circuit national jeunes), l'y inscrit et vient le
 * coacher sur place
 */
function proposerPlanningJeunes(p: Partie, date: string): Partie {
  if (!categorieJeune(p) || rangClassement(meilleurClassement(p)) < rangClassement(NIVEAU_PLANNING_JEUNES)) return p;
  if (p.planningJeunes && plusJours(p.planningJeunes, 42) > date) return p;
  const candidats = p.calendrier
    .filter(t => t.jeunes && ["TRJ", "CEJ", "France"].includes(t.jeunes) && t.date > plusJours(date, 14) && t.date <= plusJours(date, 70))
    .filter(t => !inscriptionA(p, t.id) && (accesJeunes(p, t) == null || accesJeunes(p, t) === "selection") && !planDuJour(p, t.date).tableau)
    .slice(0, 3);
  if (!candidats.length) return p;
  return recevoir({ ...p, planningJeunes: date }, [messagePlanningJeunes(p.joueur.nom, candidats.map(t => ({ id: t.id, nom: libelleTournoi(t), date: t.date })), date)]);
}

// ---------------------------------------------------------------- week-end déplacement club

/**
 * le tournoi du week-end déplacement club : ce week-end-là, celui où le
 * club va en nombre (proche, ouvert aux séries du club)
 */
export function tournoiDuDeplacement(p: Partie): Tournoi | undefined {
  const e = evenementsDeLaSaison(p.saison ?? 0).find(x => x.id === "deplacement");
  if (!e) return undefined;
  // un tournoi de la mi-mai (à trois semaines près), pas trop loin, où le club vient le plus nombreux
  const ecart = (t: Tournoi) => Math.abs(Date.parse(t.date) - Date.parse(e.date)) / 86400000;
  return p.calendrier
    .filter(t => ecart(t) <= 21 && !t.jeunes && !t.soiree && !t.gros && t.distance >= 15 && t.distance <= 200)
    .sort((a, b) => b.joueursClub - a.joueursClub || ecart(a) - ecart(b))[0];
}

/** les événements de la saison du joueur : le week-end club suit la date de son tournoi */
export function evenementsDe(p: Partie) {
  const t = tournoiDuDeplacement(p);
  return evenementsDeLaSaison(p.saison ?? 0).map(e => (e.id === "deplacement" && t ? { ...e, date: t.date, fin: plusJours(t.date, 1) } : e));
}

/** le joueur joue le tournoi commun du week-end club, auquel il a dit venir (le gîte) */
export const auDeplacementClub = (p: Partie, t: Tournoi): boolean =>
  (p.agenda?.evenements ?? []).includes("deplacement") && tournoiDuDeplacement(p)?.id === t.id;

/** le tournoi du week-end déplacement club */
export const estTournoiDuDeplacement = (p: Partie, t: Tournoi): boolean => tournoiDuDeplacement(p)?.id === t.id;

/** l'encouragement du club au tournoi du déplacement, en points de cote : tout le GAB est là, et plus encore pour qui partage le gîte */
export const ENCOURAGEMENT_CLUB = 15;
export const encouragementDuClub = (p: Partie, t: Tournoi): number =>
  !estTournoiDuDeplacement(p, t) ? 0 : auDeplacementClub(p, t) ? BOOST_DEPLACEMENT : ENCOURAGEMENT_CLUB;

/** jours avant le déplacement où des membres proposent au joueur de jouer ensemble */
export const PROPOSITIONS_DEPLACEMENT = [35, 21];

/**
 * le déplacement approche : un membre qui y va et apprécie le joueur lui
 * propose de faire un tableau de double ou de mixte ensemble (le joueur n'y
 * est pas encore inscrit dans cette discipline, les inscriptions sont ouvertes)
 */
function proposerDeplacement(p: Partie, date: string): Partie {
  const t = tournoiDuDeplacement(p);
  if (!t) return p;
  const avant = PROPOSITIONS_DEPLACEMENT.findIndex(j => plusJours(t.date, -j) === date);
  if (avant < 0) return p;
  const ins = inscriptionA(p, t.id);
  const deja = new Set((p.messages ?? []).filter(m => m.action?.type === "voyage" && (m.action as { tournoiId: string }).tournoiId === t.id).map(m => m.fil));
  for (const d of (["double", "mixte"] as const).filter(x => t.disciplines.includes(x) && !ins?.disciplines.includes(x))) {
    if (etatInscription(p, t, d) !== "ouverte" || planDuJour(p, dateDuTableau(t, d)).tableau) continue;
    const m = partenairesPossibles(p, t, d).find(x => !deja.has(x.id) && !partenaireDejaPris(p, t, d, x));
    if (m) return recevoir(p, [messagePropositionDeplacement(m, p.joueur.nom, { id: t.id, nom: libelleTournoi(t), date: t.date }, NOMS_DISCIPLINES[d], date)]);
  }
  return p;
}

// ---------------------------------------------------------------- les membres proposent des tournois

/** chance, chaque lundi, qu'un membre propose un tournoi proche au joueur */
export const CHANCE_PROPOSITION_TOURNOI = 0.3;
/** en plus, pour un joueur qui fait partie d'un groupe d'amis */
export const BONUS_PROPOSITION_AMIS = 0.15;

/**
 * un membre qui apprécie le joueur (partenaire possible) lui propose de
 * faire équipe sur un tournoi proche, dans deux à huit semaines ; pas si le
 * joueur a déjà un tournoi dans les trois semaines, ni une proposition en
 * attente
 */
function proposerTournoiEntreMembres(p: Partie, date: string): Partie {
  // dans un groupe d'amis, on se propose des tournois plus souvent
  const amis = new Set(amisDe(p, ID_JOUEUR));
  if (aleaDeCle(`${p.graine}|${date}|proposition`) >= CHANCE_PROPOSITION_TOURNOI + (amis.size ? BONUS_PROPOSITION_AMIS : 0)) return p;
  const enAttente = (p.messages ?? []).some(m => m.action?.type === "voyage" && !m.reponse && !reponseExpiree(m, date));
  const bientot = p.inscriptions.some(i => { const t = tournoiDe(p, i.tournoiId); return !!t && t.date >= date && t.date <= plusJours(date, 21); });
  if (enAttente || bientot) return p;
  const deja = new Set([...p.inscriptions.map(i => i.tournoiId), ...(p.messages ?? []).flatMap(x => (x.action?.type === "voyage" ? [x.action.tournoiId] : []))]);
  const proches = p.calendrier.filter(t => !deja.has(t.id) && t.distance <= 80 && t.date >= plusJours(date, 12) && t.date <= plusJours(date, 56)
    && (!t.jeunes || categorieJeune(p) != null));
  const idees: { t: Tournoi; d: Discipline; m: MembreClub }[] = [];
  for (const t of proches) {
    for (const d of ["double", "mixte"] as const) {
      if (!t.disciplines.includes(d) || etatInscription(p, t, d) !== "ouverte" || planDuJour(p, dateDuTableau(t, d)).tableau) continue;
      for (const m of partenairesPossibles(p, t, d)) if (!refusDuMembre(p, t, d, m)) idees.push({ t, d, m });
    }
  }
  if (!idees.length) return p;
  // ses amis d'abord, s'ils ont une idée
  const entreAmis = idees.filter(x => amis.has(x.m.id));
  const choix = entreAmis.length ? entreAmis : idees;
  const { t, d, m } = choix[Math.floor(aleaDeCle(`${p.graine}|${date}|idee`) * choix.length)];
  return recevoir(p, [messagePropositionTournoi(m, p.joueur.nom, { id: t.id, nom: libelleTournoi(t), date: t.date }, NOMS_DISCIPLINES[d], date)]);
}

// ---------------------------------------------------------------- plan de match en interclubs

/** le match du joueur dans la journée d'interclubs, et son camp (0 domicile, 1 extérieur) */
function matchICDuJoueur(j: JourneeIC, rencontre: string, code: CodeMatchIC) {
  for (const poule of j.interclubs.poules) {
    const r = poule.rencontres.find(x => x.id === rencontre);
    const m = r?.matchs?.find(x => x.code === code);
    if (r && m) return { poule, r, m, k: (m.joueurs[0].includes(ID_JOUEUR) ? 0 : 1) as 0 | 1 };
  }
  return null;
}

/** le match du joueur dans la rencontre, point par point */
export interface MatchEnCoursIC extends MatchEnCours {
  rencontre: string;
  code: CodeMatchIC;
}

/** en double, le joueur n'est que la moitié de la paire : son plan pèse moins */
const POIDS_PLAN_DOUBLE = 0.6;

const disciplineDuCode = (code: CodeMatch): Discipline => (code.startsWith("S") ? "simple" : code.startsWith("DX") || code === "MO" ? "mixte" : "double");

/** le coéquipier qui vient coacher : celui de l'équipe qui lit le mieux le jeu (le mieux classé), hors le joueur et son partenaire */
function coachDuMatch(x: NonNullable<ReturnType<typeof matchICDuJoueur>>): { nom: string; cote: number } | null {
  // dans une rencontre, le club joue toujours du même côté (domicile ou extérieur) : celui du joueur
  const pris = new Set(x.m.joueurs[x.k]);
  const candidats = new Map<string, { nom: string; cote: number }>();
  for (const m of x.r.matchs ?? []) m.joueurs[x.k].forEach((id, n) => {
    if (pris.has(id)) return;
    candidats.set(id, { nom: m.noms[x.k][n], cote: Math.max(candidats.get(id)?.cote ?? 0, m.cotes[x.k][n]) });
  });
  return [...candidats.values()].sort((a, b) => b.cote - a.cote)[0] ?? null;
}

/** les adversaires du joueur dans un match d'interclubs : noms, cotes, genres */
function adversairesIC(x: NonNullable<ReturnType<typeof matchICDuJoueur>>, genre: Genre) {
  const d = disciplineDuCode(x.m.code);
  const genres: Genre[] = d === "mixte" ? ["homme", "femme"] : [genre, genre];
  return x.m.noms[1 - x.k].map((nom, n) => ({ nom, cote: x.m.cotes[1 - x.k][n], genre: x.m.noms[1 - x.k].length === 1 ? genre : genres[n] }));
}

/**
 * ce que le joueur sait d'un adversaire : les matchs joués contre lui, et ce
 * qu'en savent ses coéquipiers (adversaire que le club croise souvent en
 * tournoi, ou déjà affronté en interclubs cette saison)
 */
/**
 * matchs déjà joués contre lui dans la journée en cours (poule avant le tableau final, rencontre du matin
 * en interclubs) : le repérage de fin de journée ne les compte pas encore
 */
function affrontesAujourdhui(p: Partie, nom: string): number {
  if (p.journee) {
    return p.journee.resultat.matchs.slice(0, p.journee.revele)
      .filter(m => (m.a.joueur || m.b.joueur) && (m.a.joueur ? m.b : m.a).noms.includes(nom)).length;
  }
  const j = p.journeeIC;
  if (!j) return 0;
  const rencontres = j.interclubs.poules.flatMap(po => po.rencontres);
  return j.ordre.slice(0, j.revele).filter(o => o.joueur).filter(o => {
    const m = rencontres.find(r => r.id === o.rencontre)?.matchs?.find(x => x.code === o.code);
    const k = m?.joueurs[0].includes(ID_JOUEUR) ? 0 : 1;
    return !!m && m.noms[1 - k].includes(nom);
  }).length;
}

/** les partenaires du joueur aujourd'hui : en tournoi celui du tableau, en interclubs ceux de ses matchs de la journée */
function partenairesDuJour(p: Partie): string[] {
  if (p.journee) return p.journee.tirage.partenaire ? [p.journee.tirage.partenaire.nom] : [];
  const j = p.journeeIC;
  if (!j) return [];
  return j.interclubs.poules.flatMap(po => po.rencontres).filter(r => r.date === j.date).flatMap(r => (r.matchs ?? []).flatMap(m => {
    const k = m.joueurs[0].includes(ID_JOUEUR) ? 0 : m.joueurs[1].includes(ID_JOUEUR) ? 1 : null;
    return k == null ? [] : m.noms[k].filter((_, i) => m.joueurs[k][i] !== ID_JOUEUR);
  }));
}

/** deux joueurs jouent habituellement ensemble (base régionale : partenaires réguliers, paire attitrée) */
const jouentEnsemble = (a: string, b: string): boolean => {
  const pa = profilRegional(a), pb = profilRegional(b);
  const partenaires = (x: ProfilRegional | undefined) => (x?.partenaires ?? []).filter(q => q.matchs >= 5).map(q => PROFILS_REGIONAUX[q.index]?.nom);
  return partenaires(pa).includes(b) || partenaires(pb).includes(a);
};

export function connaissanceDe(p: Partie, nom: string): number {
  // un match joué contre lui aujourd'hui compte déjà, avant d'être enregistré au soir
  const propre = (p.reperage?.[nom]?.matchs ?? 0) + affrontesAujourdhui(p, nom);
  const reservoir = Object.values(DONNEES_CLUB.adversaires).flat().some(a => a.noms.includes(nom) && a.rencontres >= 3) ? 1 : 0;
  const deja = (p.interclubs?.poules ?? []).flatMap(po => po.rencontres).filter(r => r.jouee && (r.matchs ?? []).some(m => m.noms.some(c => c.includes(nom)))).length;
  // un membre du club : on le voit aux entraînements (son style au moins), davantage si on s'entraîne souvent avec lui, presque
  // tout si c'est un coéquipier d'interclubs
  const membre = p.effectif.find(m => m.nom === nom);
  const seances = membre ? p.relations?.[membre.id]?.seances ?? 0 : 0;
  const club = !membre ? 0 : membre.equipe != null && membre.equipe === p.equipe ? 3 : seances >= 10 ? 2 : 1;
  // le partenaire du jour joue habituellement avec lui : il raconte tout de son jeu
  // (un adversaire d'un autre club n'est le partenaire habituel de personne au club)
  const parLePartenaire = partenairesDuJour(p).some(x => jouentEnsemble(x, nom) || (!!membre && p.effectif.some(m => m.nom === x && m.partenaireHabituel === membre.id))) ? SEUILS_REPERAGE.complet : 0;
  const lynx = aleaDeCle(`${p.graine}|${nom}|lynx`) < atout(p, "lynx") ? SEUILS_REPERAGE.forces : 0;
  return Math.max(propre + Math.min(2, reservoir + Math.min(1, deja)) + club, parLePartenaire, lynx);
}

/** le repérage d'un adversaire mis à jour : un match de plus, et un attribut révélé par un coéquipier */
function reperer(p: Partie, noms: readonly string[], revele?: { nom: string; attribut: Attribut }): Partie {
  const reperage = { ...(p.reperage ?? {}) };
  for (const nom of noms) reperage[nom] = { ...(reperage[nom] ?? { matchs: 0 }), matchs: (reperage[nom]?.matchs ?? 0) + 1 };
  if (revele) {
    const r = reperage[revele.nom] ?? { matchs: 0 };
    reperage[revele.nom] = { ...r, reveles: [...new Set([...(r.reveles ?? []), revele.attribut])] };
  }
  return { ...p, reperage };
}

/** la fiche d'un adversaire d'interclubs et ce qu'on en sait */
export function ficheAdversaireIC(p: Partie, nom: string, cote: number, genre: Genre, d: Discipline) {
  const fiche = ficheAdversaire(nom, cote, genre, d);
  const connaissance = connaissanceDe(p, nom);
  return { nom, cote, fiche, connaissance, connus: attributsConnus(fiche, connaissance, p.reperage?.[nom]?.reveles) };
}

/** le match terminé remplace celui simulé le matin : score de la rencontre et points de cote suivent */
function finirMatchIC(p: Partie, j: JourneeIC, mc: MatchEnCoursIC, x: NonNullable<ReturnType<typeof matchICDuJoueur>>): Partie {
  const d = disciplineDuCode(mc.code);
  const sets = mc.sets.map(([moi, eux]) => (x.k === 0 ? { a: moi, b: eux } : { a: eux, b: moi }));
  const gagne = mc.sets.filter(([a, b]) => a > b).length === 2;
  const nouveau: MatchIC = { ...x.m, sets, vainqueur: (gagne ? x.k : 1 - x.k) as 0 | 1 };
  const points = pointsDuMatch(nouveau, x.k);
  nouveau.points = points;
  const totaux = new Map(j.points.map(([id, c]) => [id, { ...c }]));
  for (const [id, v] of Object.entries(x.m.points ?? pointsDuMatch(x.m, x.k))) { const c = totaux.get(id) ?? {}; c[d] = (c[d] ?? 0) - v; totaux.set(id, c); }
  for (const [id, v] of Object.entries(points)) { const c = totaux.get(id) ?? {}; c[d] = (c[d] ?? 0) + v; totaux.set(id, c); }
  const interclubs: Interclubs = {
    poules: j.interclubs.poules.map(po => po !== x.poule ? po : {
      ...po, rencontres: po.rencontres.map(r => {
        if (r.id !== x.r.id) return r;
        const matchs = r.matchs!.map(m => (m.code === nouveau.code ? nouveau : m));
        return { ...r, matchs, score: [matchs.filter(m => m.vainqueur === 0).length, matchs.filter(m => m.vainqueur === 1).length] as [number, number] };
      }),
    }),
  };
  const index = j.ordre.findIndex(o => o.rencontre === mc.rencontre && o.code === mc.code);
  // le match terminé, les curseurs reviennent au centre pour le suivant (entre deux sets, ils restent)
  return { ...p, planDeJeu: undefined, journeeIC: { ...j, interclubs, points: [...totaux.entries()], revele: Math.max(j.revele, index + 1), matchEnCours: undefined } };
}

// ---------------------------------------------------------------- le match du joueur, point par point (tournois et interclubs)

/** tout ce qu'il faut pour jouer le match en cours, ou le prochain */
interface ContexteMatch {
  /** identifie le match, pour des tirages toujours les mêmes */
  cle: string;
  d: Discipline;
  /** chances de victoire avec le jeu habituel */
  proba: number;
  adversaires: { nom: string; cote: number; genre: Genre }[];
  /** en double et en mixte */
  partenaire?: string;
  /** qui conseille entre les sets ; null : personne, le joueur se débrouille */
  coach: { nom: string; cote: number; vision?: number } | null;
  /** le banc est à fond derrière lui (tournoi par équipes) : on le conseille aussi à la pause, en plein set */
  conseilALaPause?: boolean;
  /** le match en cours, s'il a commencé */
  enCours?: MatchEnCours;
}

/** cote d'un entraîneur qui coache : il lit très bien le jeu */
const COTE_ENTRAINEUR = 2800;

/** le match du joueur en cours, ou le prochain s'il n'y en a plus avant lui ; null quand il n'a plus de match */
export function contexteMatch(p: Partie): ContexteMatch | null {
  if (p.journee) {
    const j = p.journee, m = prochainMatchDuJoueur(p), adversaires = adversairesDuProchainMatch(p);
    if (!m || !adversaires || !j.rejeu) return null;
    const rang = j.resultat.matchs.filter(estMatchDuJoueur).indexOf(m);
    const entraineur = p.inscriptions.find(i => i.tournoiId === j.tournoiId)?.coach;
    const partenaire = j.tirage.partenaire;
    return {
      cle: `${p.graine}|${j.date}|${j.tournoiId}|${j.discipline}|${rang}`, d: j.discipline, proba: m.a.joueur ? m.probaA : 1 - m.probaA, adversaires, partenaire: partenaire?.nom,
      coach: entraineur ? { nom: DIRECTEUR_SPORTIF, cote: COTE_ENTRAINEUR } : partenaire ? { nom: partenaire.nom, cote: partenaire.cote } : null,
      enCours: j.matchEnCours,
    };
  }
  if (p.journeeEquipes) return contexteMatchEquipes(p);
  const j = p.journeeIC, mc = j?.matchEnCours, prochain = mc ?? prochainMatchICDuJoueur(p);
  const x = j && prochain ? matchICDuJoueur(j, prochain.rencontre, prochain.code) : null;
  if (!j || !x) return null;
  const d = disciplineDuCode(x.m.code);
  const moy = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  // le joueur joue à son niveau du jour (forme, stress, verre de la veille) ; son partenaire et ses adversaires à leur cote
  const niveauMoi = alignementJoueur(p, j.date, formeApresCharge(p, chargeDesMatchs(p))).niveau[d]
    + (moy(x.m.cotes[1 - x.k]) > moy(x.m.cotes[x.k]) ? atout(p, "tombeur") : 0);
  const nous = moy(x.m.joueurs[x.k].map((id, n) => (id === ID_JOUEUR ? niveauMoi : x.m.cotes[x.k][n])));
  const adversaires = adversairesIC(x, p.joueur.genre);
  // en double, la complémentarité des styles : la nôtre, et celle de la paire adverse
  const partenaire = x.m.noms[x.k].find((_, i) => x.m.joueurs[x.k][i] !== ID_JOUEUR);
  const styles = d === "simple" ? 0 : (partenaire ? complementariteAvec(p, partenaire) : 0) - (adversaires.length === 2 ? complementarite(styleDeNom(adversaires[0].nom), styleDeNom(adversaires[1].nom)) : 0);
  return {
    cle: `${p.graine}|${j.date}|${x.m.code}|${x.r.id}`, d, proba: probaVictoire(nous + styles, moy(x.m.cotes[1 - x.k]), d), adversaires, partenaire, coach: coachDuMatch(x), enCours: mc,
  };
}

/** le match du joueur dans la rencontre en cours d'un tournoi par équipes */
function contexteMatchEquipes(p: Partie): ContexteMatch | null {
  const j = p.journeeEquipes!, x = rencontreEnCoursEquipes(p);
  if (!x?.mien) return null;
  const m = x.mien.match, d = m.discipline, [nous, eux] = m.joueurs;
  const moy = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  // le joueur à son niveau du moment (forme, verre de la veille, moral, pression du tour) ; les autres à leur niveau du jour
  const niveauMoi = alignementJoueur(p, j.date, formeDuMoment(p)).niveau[d] + stressEnEquipe(p, x.rencontre) + atout(p, "maillot")
    + (moy(eux.map(a => a.cotes[d])) > moy(nous.map(a => a.cotes[d])) ? atout(p, "tombeur") : 0);
  const camp = moy(nous.map(a => (a.id === ID_JOUEUR ? niveauMoi : a.niveau[d]))) + bonusPaire(nous);
  const surLeTerrain = new Set(nous.map(a => a.id));
  // au bord du terrain : les coéquipiers qui ne jouent pas ce match ; si personne n'y lit bien le jeu, son partenaire
  const meilleure = (a: Aligne) => ({ nom: a.nom, cote: Math.max(...DISCIPLINES.map(y => a.cotes[y])) });
  const banc = conseilDuBanc(j.equipes[0].joueurs.filter(a => !surLeTerrain.has(a.id)).map(meilleure));
  const partenaire = nous.find(a => a.id !== ID_JOUEUR);
  return {
    cle: `${p.graine}|${j.date}|${j.tournoiId}|${x.index}|${m.libelle}`, d, proba: probaVictoire(camp, moy(eux.map(a => a.niveau[d])) + bonusPaire(eux), d),
    adversaires: eux.map(a => ({ nom: a.nom, cote: a.cotes[d], genre: a.genre })), partenaire: partenaire?.nom,
    coach: banc ?? (partenaire ? meilleure(partenaire) : null), conseilALaPause: !!banc, enCours: j.matchEnCours,
  };
}

/** les chances de gagner le match en cours (d'après le score) ou le prochain, sans compter l'effet du plan */
export function chancesDuMatch(p: Partie): number | null {
  const c = contexteMatch(p);
  return c && (c.enCours ? chancesActuelles(c.proba, c.enCours) : c.proba);
}

/** les matchs du joueur déjà terminés aujourd'hui dans un tournoi par équipes */
function matchsFaitsEquipes(p: Partie): { minutes: number; effort: number }[] {
  const j = p.journeeEquipes!;
  return (bilanJourneeEquipes(p)?.rencontres ?? []).flatMap((r, k) => (r.jour !== (j.jour ?? 0) || k > j.revele ? []
    : r.matchs.filter((m, i) => matchDuJoueurEquipes(m) && (k < j.revele || i < (j.matchsReveles ?? 0)))
      .map(m => ({ minutes: (m.sets.reduce((s, x) => s + x.a + x.b, 0) * SECONDES_PAR_POINT) / 60, effort: j.matchsJoues?.[`${k}|${m.libelle}`]?.effort ?? 1 }))));
}

/** la charge des matchs que le joueur a déjà terminés aujourd'hui (UA) */
function chargeDesMatchs(p: Partie): number {
  const faits = p.journeeEquipes ? matchsFaitsEquipes(p) : p.journee ? p.journee.resultat.matchs.slice(0, p.journee.revele).filter(estMatchDuJoueur).map(m => ({ minutes: m.duree, effort: m.effort ?? 1 })) : p.journeeIC?.depenses ?? [];
  return faits.reduce((s, m) => s + m.minutes * m.effort * INTENSITE_MATCH, 0);
}
/** sa forme du matin, entamée par cette charge ; une bonne récupération l'atténue */
const formeApresCharge = (p: Partie, charge: number) => lireForme(ajouterCharge(p.etat.forme, charge * facteurRecuperation(p.etat.attributs.recuperation) * (1 - atout(p, "endurant")))).forme;
/** sa forme maintenant, entre deux matchs de la journée */
export const formeDuMoment = (p: Partie) => formeApresCharge(p, chargeDesMatchs(p));

/** points d'un match ordinaire, pour prévoir ce qu'il coûtera */
const POINTS_PAR_MATCH = 56;

/** ce que donnerait chaque réglage de l'énergie : ses chances de gagner ce match, et sa forme prévue ensuite */
export function choixEffort(p: Partie): { valeur: number; nom: string; chances: number; forme: number }[] {
  const c = contexteMatch(p);
  if (!c) return [];
  const m = c.enCours, deja = m ? pointsJoues(m) : 0, depense = m?.depense ?? deja;
  const reste = Math.max(10, POINTS_PAR_MATCH - deja);
  return EFFORTS.map(e => {
    const proba = avecBonus(c.proba, effetDuPlan(p, { ...PLAN_NEUTRE, effort: e.valeur }, c.adversaires, c.d), c.d);
    const minutes = ((depense + reste * e.fatigue) * SECONDES_PAR_POINT) / 60;
    return { valeur: e.valeur, nom: e.nom, chances: m ? chancesActuelles(proba, m) : proba, forme: formeApresCharge(p, chargeDesMatchs(p) + minutes * INTENSITE_MATCH) };
  });
}

/** ce à quoi les adversaires du match en cours se sont habitués ; en double, le meilleur lecteur des deux guide l'autre */
function habitudesDuMatch(c: ContexteMatch, plans: readonly PlanDeJeu[]): Habitudes {
  return habitudesPrises(plans, Math.max(...c.adversaires.map(a => ficheAdversaire(a.nom, a.cote, a.genre, c.d).attributs.lectureJeu)));
}

/** la confiance du joueur dans le match en cours, de -1 à 1 */
export const confianceDuJoueur = (p: Partie) => confianceDuMatch(contexteMatch(p)?.enCours ?? {}, sangFroidEnMatch(p));
const sangFroidEnMatch = (p: Partie) => sangFroidRenforce(p.etat.attributs.sangFroid, atout(p, "tete-froide"));

/** pour chaque jeu qui rapporte (« zone+ » : au filet), à quel point les adversaires s'y sont habitués */
export function jeuxLus(p: Partie): Habitudes {
  const c = contexteMatch(p);
  if (!c?.enCours) return {};
  const lui = cibleDuPlan(PLAN_NEUTRE, c.adversaires.map(a => ficheAdversaire(a.nom, a.cote, a.genre, c.d)), c.adversaires.map(a => a.cote)).lui;
  return Object.fromEntries(Object.entries(habitudesDuMatch(c, c.enCours.plans)).filter(([cle]) => {
    const curseur = CURSEURS_PLAN.find(x => cle.startsWith(x));
    return curseur && bonusPlan({ ...PLAN_NEUTRE, [curseur]: cle.endsWith("+") ? 2 : -2 }, attributsEnMatch(p, c.d), lui) > 0;
  }));
}

/** joue une étape du match (jusqu'à la pause, ou la fin du set) avec ce plan ; le match terminé, il compte dans la journée */
function jouerEtapeDuMatch(p: Partie, c: ContexteMatch, m: MatchEnCours, plan: PlanDeJeu): Partie {
  const visee = cibleDuPlan(plan, c.adversaires.map(a => ficheAdversaire(a.nom, a.cote, a.genre, c.d)), c.adversaires.map(a => a.cote));
  const n = m.plans.length + 1;
  const h = creerHasard(Math.floor(aleaDeCle(`${c.cle}|etape${n}|${CURSEURS_PLAN.map(x => plan[x]).join("")}${plan.cible ?? 0}${plan.effort ? `e${plan.effort}` : ""}`) * 2 ** 31));
  const suite = jouerEtape(h, m, avecBonus(c.proba, effetDuPlan(p, plan, c.adversaires, c.d, habitudesDuMatch(c, m.plans)), c.d), plan,
    { d: c.d, sangFroid: sangFroidEnMatch(p), pointsCles: (avantagePointsCles(attributsEnMatch(p, c.d), visee.lui) + atout(p, "tueur")) * (c.d === "simple" ? 1 : POIDS_PLAN_DOUBLE) });
  const q: Partie = { ...p, planDeJeu: { ...plan } };
  if (matchFini(suite)) return terminerMatch(q, suite);
  const habitudes = habitudesDuMatch(c, suite.plans);
  suite.reaction = reactionAdverse(plan, habitudes, attributsEnMatch(p, c.d), visee.lui, c.adversaires.length > 1);
  // en plein set : le joueur sent si son plan fonctionne
  if (suite.sets.length === m.sets.length) {
    suite.sensation = sensationDuPlan(plan, attributsEnMatch(p, c.d), visee.lui, `${c.cle}|${n}`, habitudesDuMatch(c, m.plans));
    if (!c.conseilALaPause) return avecMatchEnCours(q, suite);
  }
  // entre deux sets : on lui dit ce qu'on a vu de l'un des adversaires
  const cible = c.adversaires[Math.floor(aleaDeCle(`${c.cle}|cible${n}`) * c.adversaires.length)];
  const info = ficheAdversaireIC(p, cible.nom, cible.cote, cible.genre, c.d);
  const coaching = { ...coacher(c.coach && { ...c.coach, vision: Math.min(0.97, (c.coach.vision ?? visionDe(c.coach.cote)) + atout(p, "vestiaire")) }, info.fiche, attributsEnMatch(p, c.d), plan, info.connus, `${c.cle}|coaching${n}`, cible.genre, c.adversaires.length > 1 ? cible.nom : undefined, habitudes), adversaire: cible.nom };
  return avecMatchEnCours(reperer(q, [], { nom: cible.nom, attribut: coaching.revele }), { ...suite, coaching });
}

function avecMatchEnCours(p: Partie, m: MatchEnCours): Partie {
  if (p.journee) return { ...p, journee: { ...p.journee, matchEnCours: m } };
  if (p.journeeEquipes) return { ...p, journeeEquipes: { ...p.journeeEquipes, matchEnCours: m } };
  return { ...p, journeeIC: { ...p.journeeIC!, matchEnCours: { ...p.journeeIC!.matchEnCours!, ...m } } };
}

/** un 15-0, ou un match gagné après avoir sauvé assez de volants de match : le succès tombe tout de suite, en tournoi comme en interclubs */
function succesDuMatch(p: Partie, m: MatchEnCours): { partie: Partie; match: MatchEnCours } {
  const gagne = m.sets.filter(([a, b]) => a > b).length === 2;
  const nouveaux = succesDebloques((p.succes ?? []).map(x => x.id), {
    tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", setsDuMatch: m.sets, volantsSauves: gagne ? volantsDeMatchSauves(m.deroules ?? []) : 0,
  });
  if (!nouveaux.length) return { partie: p, match: m };
  return {
    match: { ...m, succes: nouveaux.map(x => ({ nom: nomDuSucces(x.nom, p.joueur.genre), points: x.points })) },
    partie: crediterSucces(p, nouveaux, p.date),
  };
}

/** le match est fini : son score prend sa place dans le tableau, ou dans la rencontre */
function terminerMatch(avant: Partie, fini: MatchEnCours): Partie {
  const { partie: p, match: m } = succesDuMatch(avant, fini);
  if (p.journeeEquipes) {
    // la rencontre se rejoue à l'identique, avec le score de ce match ; les curseurs reviennent au centre
    const j = p.journeeEquipes, x = rencontreEnCoursEquipes(p)!, cle = `${x.index}|${x.mien!.match.libelle}`;
    return {
      ...p, planDeJeu: undefined,
      journeeEquipes: {
        ...j, matchsJoues: { ...(j.matchsJoues ?? {}), [cle]: { sets: m.sets, effort: effortMoyen(m) } },
        matchsReveles: x.mien!.index + 1, matchEnCours: undefined, dernierMatch: { ...m, cle },
      },
    };
  }
  if (p.journeeIC) {
    const j = p.journeeIC, mc = { ...j.matchEnCours!, ...m };
    const depenses = [...(j.depenses ?? []), { minutes: (pointsJoues(m) * SECONDES_PAR_POINT) / 60, effort: effortMoyen(m) }];
    return finirMatchIC(p, { ...j, dernierMatch: m, depenses }, mc, matchICDuJoueur(j, mc.rencontre, mc.code)!);
  }
  // le tableau se rejoue à l'identique jusqu'à ce match, qui garde son score ; la suite en découle
  const j = p.journee!, rejeu = j.rejeu!;
  const rang = j.resultat.matchs.filter(estMatchDuJoueur).indexOf(prochainMatchDuJoueur(p)!);
  const joueur = { ...rejeu.joueur, matchsJoues: { ...(rejeu.joueur.matchsJoues ?? {}), [rang]: m.sets }, efforts: { ...(rejeu.joueur.efforts ?? {}), [rang]: effortMoyen(m) } };
  const resultat = simulerTableau(creerHasard(rejeu.hasard), rejeu.cfg, joueur, j.tirage.adversaires);
  // le match joué, les curseurs reviennent au centre pour le suivant
  return jouerProchainMatch({ ...p, planDeJeu: undefined, journee: { ...j, resultat, rejeu: { ...rejeu, joueur }, matchEnCours: undefined, dernierMatch: m } });
}

/** le match du joueur en train de se jouer, et le dernier joué point par point, quelle que soit la compétition */
export const matchEnCoursDe = (p: Partie): MatchEnCours | undefined => p.journee?.matchEnCours ?? p.journeeEquipes?.matchEnCours ?? p.journeeIC?.matchEnCours;
export const dernierMatchDe = (p: Partie): MatchEnCours | undefined => p.journee?.dernierMatch ?? p.journeeEquipes?.dernierMatch ?? p.journeeIC?.dernierMatch;

/** le joueur entre sur le terrain pour son prochain match, avec son plan de jeu : il joue jusqu'à la première pause */
export function commencerMatch(p: Partie, plan: PlanDeJeu = p.planDeJeu ?? PLAN_NEUTRE): Partie {
  if (matchEnCoursDe(p)) return p;
  let q = matchSuivantEquipes(p, true);
  const prochain = prochainMatchICDuJoueur(p);
  // les matchs qui le précèdent se jouent d'abord
  if (p.journeeIC && prochain) q = { ...p, journeeIC: { ...p.journeeIC, revele: prochain.index, matchEnCours: { rencontre: prochain.rencontre, code: prochain.code, sets: [], plans: [] } } };
  const c = contexteMatch(q);
  if (!c) return p.journee ? jouerProchainMatch(p) : p;
  return jouerEtapeDuMatch(q, c, { sets: [], plans: [] }, plan);
}

/** à une pause ou entre deux sets : la suite, avec le plan éventuellement ajusté */
export function continuerMatch(p: Partie, plan: PlanDeJeu): Partie {
  const c = contexteMatch(p);
  if (!c?.enCours) throw new Error("Aucun match en cours.");
  return jouerEtapeDuMatch(p, c, c.enCours, plan);
}

/** la fin du match d'un coup, avec le même plan (le match entier s'il n'a pas commencé) */
export function finirMatch(p: Partie, plan: PlanDeJeu = p.planDeJeu ?? PLAN_NEUTRE): Partie {
  const enCours = matchEnCoursDe;
  let q = enCours(p) ? p : commencerMatch(p, plan);
  // un match dure trois sets au plus, de deux étapes chacun
  for (let i = 0; i < 6 && enCours(q); i++) q = continuerMatch(q, plan);
  return q;
}

// ---------------------------------------------------------------- classement du circuit départemental jeunes

/** le classement du joueur au circuit départemental jeunes, face aux autres jeunes de sa catégorie */
export function classementCircuitJeunes(p: Partie): { points: number; rang: number; sur: number; etapes: number } | null {
  if (!categorieJeune(p)) return null;
  const etapes = p.calendrier.filter(t => t.jeunes === "TDJ" && t.date < p.date).length;
  const points = p.circuitsJeunes?.TDJ ?? 0;
  if (!etapes) return null;
  return { points, etapes, ...rangAuCircuit(points, pointsDesConcurrents(p.graine, "TDJ", p.saison ?? 0, etapes)) };
}

/**
 * après la dernière étape du circuit départemental : les six premiers sont
 * convoqués à la finale (championnats de l'Isère jeunes, mi-juin), les
 * autres l'apprennent
 */
function qualifierFinaleJeunes(p: Partie, date: string): Partie {
  const saison = p.saison ?? 0;
  if (p.finaleJeunes === saison || !categorieJeune(p) || !(p.circuitsJeunes?.TDJ)) return p;
  const etapes = p.calendrier.filter(t => t.jeunes === "TDJ").sort((a, b) => a.date.localeCompare(b.date));
  if (!etapes.length) return p;
  // la finale : mi-juin, et au moins une semaine après la dernière étape (avant la fin de saison)
  const auPlusTot = samediProche(plusJours(etapes.at(-1)!.date, 7));
  const finale = [samediProche(dateDeSaison("2027-06-12", saison)), auPlusTot].sort().at(-1)!;
  if (etapes.some(t => t.date >= date) || date > plusJours(finale, -5) || finale > finSaison(saison)) return p;
  const c = classementCircuitJeunes(p)!;
  const q: Partie = { ...p, finaleJeunes: saison };
  if (c.rang > QUALIFIES_FINALE) {
    return { ...q, journal: [...q.journal, { date, type: "tournoi", texte: `Circuit départemental jeunes terminé : ${c.points} pts, ${c.rang}e sur ${c.sur}. Les ${QUALIFIES_FINALE} premiers vont en finale, ce sera pour l'an prochain !` }] };
  }
  const lieu = etapes.at(-1)!;
  const t: Tournoi = {
    id: `finale-jeunes-${saison}`, nom: "Championnats de l'Isère jeunes", ville: lieu.ville, distance: lieu.distance, lat: lieu.lat, lon: lieu.lon, date: finale,
    competition: "championnat-departemental", series: lieu.series, disciplines: ["simple"], inscrits: { simple: 8 }, capacite: { simple: 8 },
    gros: false, complet: {}, joueursClub: 2, jeunes: "autre",
  };
  return recevoir({ ...q, journal: [...q.journal, { date, type: "objectif", texte: `Circuit départemental jeunes : ${c.rang === 1 ? "1er" : `${c.rang}e`} sur ${c.sur} avec ${c.points} pts, qualifié pour la finale !` }] },
    [messageFinaleJeunes(p.joueur.nom, t, c.rang, date)]);
}

// ---------------------------------------------------------------- réparation des vieux calendriers

/**
 * une sauvegarde d'une ancienne version peut avoir un calendrier qui
 * s'arrête avant la fin de la saison (sans tournois en juin, par exemple) :
 * on complète les semaines vides restantes avec un calendrier généré, sans
 * toucher aux tournois existants ni aux inscriptions
 */
export function completerCalendrier(p: Partie): Partie {
  const saison = p.saison ?? 0;
  const fin = finSaison(saison);
  const dernier = p.calendrier.map(t => t.date).sort().at(-1) ?? debutSaison(saison);
  // un calendrier complet a des tournois jusqu'aux dernières semaines de la saison
  if (dernier >= plusJours(fin, -21)) return p;
  const debut = [dernier, p.date].sort().at(-1)!;
  const ajouts = genererCalendrier(creerHasard(p.graine ^ (0x7ca1 + saison)), [], saison, DONNEES_CLUB.tournoisRecurrents, CALENDRIER_REGIONAL, weekendsInterclubsRegionaux(saison), CIRCUITS_JEUNES_ISERE, CHAMPIONNATS)
    .filter(t => t.date > debut && t.date <= fin)
    .map(t => ({ ...t, id: `complement-${t.id}` }));
  return ajouts.length ? { ...p, calendrier: [...p.calendrier, ...ajouts].sort((a, b) => a.date.localeCompare(b.date)) } : p;
}

// ---------------------------------------------------------------- incarner un membre du club

/**
 * des attributs qui donnent à peu près le niveau de chaque tableau : on part
 * d'attributs uniformes au niveau moyen, puis on corrige chaque attribut selon
 * son poids dans les tableaux où le joueur est trop fort ou trop faible
 * (un spécialiste du simple a le physique et le fond de court qui vont avec)
 */
function attributsPourCotes(cotes: Cotes, genre: Genre, ecarts: Partial<Record<Attribut, number>> = {}): Attributs {
  // la note visée dans chaque tableau : coteDeNote est croissante, on l'inverse par dichotomie
  const noteVisee = (d: Discipline) => {
    let bas = 0, haut = 110;
    for (let i = 0; i < 30; i++) { const m = (bas + haut) / 2; if (coteDeNote(m, genre, d) < cotes[d]) bas = m; else haut = m; }
    return (bas + haut) / 2;
  };
  const visees = Object.fromEntries(DISCIPLINES.map(d => [d, noteVisee(d)])) as Record<Discipline, number>;
  const depart = DISCIPLINES.reduce((s, d) => s + visees[d], 0) / DISCIPLINES.length;
  // ses vrais points forts et faibles (base régionale) d'abord ; les corrections gardent ces écarts
  const a = attributsUniformes(depart);
  for (const x of ATTRIBUTS) a[x] += ecarts[x] ?? 0;
  for (let iteration = 0; iteration < 200; iteration++) {
    const ecarts = Object.fromEntries(DISCIPLINES.map(d => [d, visees[d] - noteDiscipline(a, d)])) as Record<Discipline, number>;
    for (const x of ATTRIBUTS) {
      const poids = DISCIPLINES.map(d => POIDS_DISCIPLINES[d][x] ?? 0);
      const total = poids.reduce((s, w) => s + w, 0);
      if (!total) continue;
      const correction = DISCIPLINES.reduce((s, d, i) => s + poids[i] * ecarts[d], 0) / total;
      a[x] = Math.max(5, Math.min(99, a[x] + 0.5 * correction));
    }
  }
  return Object.fromEntries(ATTRIBUTS.map(x => [x, Math.round(a[x] * 10) / 10])) as Attributs;
}

/** âge d'après la catégorie FFBaD (« Cadet 2 », « Senior », « Veteran 3 ») */
function ageDeCategorie(categorie: string): number {
  const [nom, rang] = categorie.split(" ");
  const jeunes: Record<string, number> = { Minibad: 8, Poussin: 10, Benjamin: 12, Minime: 14, Cadet: 16, Junior: 18 };
  if (nom in jeunes) return jeunes[nom] - (rang === "1" ? 1 : 0);
  if (nom.startsWith("Vet")) return 35 + 5 * (Number(rang || 1) - 1);
  return 26;
}

/**
 * qui connaît déjà le membre incarné : ses partenaires de tournoi au club (base régionale, d'autant plus
 * proches qu'ils ont joué ensemble), son partenaire habituel, ses coéquipiers d'interclubs, et ceux de ses
 * créneaux (sa cohorte d'entraînement), un peu
 */
function relationsDeDepart(membre: MembreClub, effectif: readonly MembreClub[], regional?: ProfilRegional): Partie["relations"] {
  const relations: Partie["relations"] = {};
  const lier = (id: string, affinite: number, seances: number, matchs: number) => {
    const r = relations[id];
    if (!r || r.affinite < affinite) relations[id] = { affinite, seances: Math.max(seances, r?.seances ?? 0), matchs: Math.max(matchs, r?.matchs ?? 0) };
  };
  for (const m of effectif) {
    if (membre.creneaux?.some(c => !c.startsWith("midi-") && m.creneaux?.includes(c))) lier(m.id, 20, 6, 0);
    if (membre.equipe != null && m.equipe === membre.equipe) lier(m.id, 45, 10, 4);
  }
  if (membre.partenaireHabituel) lier(membre.partenaireHabituel, 70, 20, 15);
  for (const q of regional?.partenaires ?? []) {
    const nom = PROFILS_REGIONAUX[q.index]?.nom;
    const m = nom && effectif.find(x => x.nom === nom);
    if (m) lier(m.id, affiniteDePartenaire(q.matchs, q.saison), 10, q.matchs);
  }
  return relations;
}

/**
 * ses partenaires de tournoi qui jouent dans d'autres clubs (base régionale) : au moins 5 matchs ensemble,
 * dans la discipline où ils jouent (double entre joueurs du même genre, mixte avec l'autre) ; affinité selon
 * les matchs ensemble, comme pour un membre
 */
function partenairesExterieurs(nom: string, genre: Genre, regional: ProfilRegional | undefined, graine: number): { partenaire: PartenaireExterieur; relation: Relations[string] }[] {
  const membres = new Set(DONNEES_CLUB.membres.flatMap(m => (m.anonyme ? [] : [m.nom])));
  const h = creerHasard(graine ^ 0x5e17);
  return (regional?.partenaires ?? []).flatMap(q => {
    const x = PROFILS_REGIONAUX[q.index];
    // trop ancien (vous ne jouez plus ensemble depuis des saisons) : on a perdu le contact
    if (!x || x.nom === nom || membres.has(x.nom) || x.club === "GAB38" || !x.club || q.matchs < 5 || affiniteDePartenaire(q.matchs, q.saison) < SEUIL_PARTENAIRE) return [];
    if ((q.tableau === "mixte") === (x.genre === genre)) return [];
    const niveau = Object.fromEntries(DISCIPLINES.map(d => [d, Math.max(400, Math.round(x.cotes[d] + gaussienne(h, 0, 80)))])) as Cotes;
    return [{
      partenaire: { id: `ext-${x.id}`, nom: x.nom, genre: x.genre, club: x.club, cotes: { ...x.cotes }, niveau, tableau: q.tableau },
      relation: { affinite: affiniteDePartenaire(q.matchs, q.saison), seances: 0, matchs: q.matchs },
    }];
  });
}

/** les membres du club qu'on peut incarner (profils publics) */
export const membresIncarnables = () => DONNEES_CLUB.membres.flatMap(m => (m.anonyme ? [] : [m])).sort((a, b) => a.nom.localeCompare(b.nom));

/**
 * reprendre la saison d'un membre réel du club : son classement, ses cotes,
 * son équipe d'interclubs, ses créneaux, son partenaire et ses coéquipiers
 * (qui le connaissent déjà) ; il quitte l'effectif simulé puisque c'est lui
 * qu'on joue
 */
export function incarnerMembre(nomMembre: string, graine: number): Partie {
  const reel = membresIncarnables().find(m => m.nom === nomMembre);
  if (!reel) throw new Error("Membre inconnu ou au profil privé.");
  const cotesReelles = Object.fromEntries(DISCIPLINES.map((d, i) => [d, Math.max(400, reel.cotes[i] || 0)])) as Cotes;
  // son profil dans la région : ses points forts et faibles, ses partenaires de tournoi, ce qu'on dit de son jeu
  const regional = profilRegional(reel.nom);
  const attributsReels = attributsPourCotes(cotesReelles, reel.genre, regional?.ecarts);
  const exterieurs = partenairesExterieurs(reel.nom, reel.genre, regional, graine);
  // son style : celui qui ressemble le plus à son jeu (ses points forts et faible en découlent)
  const base = nouvellePartie({ nom: reel.nom, genre: reel.genre, attributs: attributsReels, style: styleProche(attributsReels) }, graine);
  const membre = base.effectif.find(m => m.nom === reel.nom)!;
  const cotes = ajusterCotes(cotesReelles, reel.genre);
  const classements = classementsDe(cotes, reel.genre);
  const profil: Profil = reel.jeune ? "jeune" : "adulte";
  const effectif = base.effectif.filter(m => m.id !== membre.id)
    .map(m => (m.partenaireHabituel === membre.id ? { ...m, partenaireHabituel: undefined } : m));
  const p0: Partie = {
    ...base,
    joueur: { nom: reel.nom, genre: reel.genre, profil, age: ageDeCategorie(reel.categorie), incarne: true, ...(membre.mute ? { mute: true } : {}) },
    cotes, classements, historiqueCotes: [{ date: base.date, cotes }],
    equipe: membre.equipe, effectif, selection: SELECTION_INITIALE,
    cercles: (base.cercles ?? []).map(c => c.map(id => (id === membre.id ? ID_JOUEUR : id))),
    blessuresMembres: (base.blessuresMembres ?? []).filter(b => b.id !== membre.id),
    messages: [],
    journal: [
      { date: base.date, type: "saison", texte: `Tu reprends la saison de ${reel.nom}, classé${reel.genre === "femme" ? "e" : ""} ${formatClassements(classements)}${membre.equipe ? `, en équipe ${membre.equipe}` : ""}.` },
      ...(regional?.etiquettes.length ? [{ date: base.date, type: "info" as const, texte: `Ce qu'on dit de ton jeu dans la région : ${regional.etiquettes.join(", ").toLowerCase()}.` }] : []),
    ],
    relations: { ...relationsDeDepart(membre, effectif, regional), ...Object.fromEntries(exterieurs.map(x => [x.partenaire.id, x.relation])) },
    exterieurs: exterieurs.map(x => x.partenaire),
  };
  // ses créneaux habituels (trois séances encadrées au plus)
  const ouverts = creneauxOuverts(p0).map(c => c.id);
  const encadres = (membre.creneaux ?? []).filter(id => ouverts.includes(id)).slice(0, MAX_CRENEAUX_ENCADRES);
  const attribues = encadres.length ? encadres : creneauxAttribues(base).filter(id => ouverts.includes(id));
  const midis = (membre.creneaux ?? []).filter(id => id.startsWith("midi-"));
  // ce qu'il a déjà vécu avant le jeu : première victoire, sortie de poule, battre un joueur de son niveau, son classement
  const meilleur = meilleurDe(classements);
  // les liens qu'il a déjà au club sont acquis aussi
  const vie = vieAuClub(p0, p0.date);
  const acquis = SUCCES.filter(x => (x.social && x.test({ tousLesMatchs: [], matchsDuJour: [], tableauxJoues: 0, meilleurClassement: "NC", vie })) || x.id === "premiere-victoire" || x.id === "sortie-poule"
    || ((x.id.startsWith("battre-") || x.id.startsWith("classe-")) && rangClassement(x.id.split("-")[1] as Classement) <= rangClassement(meilleur)));
  return avecDatesDeSaison({
    ...p0, creneauxAttribues: attribues, creneauxProposes: ouverts,
    programme: { ...p0.programme, creneaux: [...attribues, ...midis] },
    succes: acquis.map(x => ({ id: x.id, date: p0.date })),
  });
}

// ---------------------------------------------------------------- talents et points de niveau

/** deux points forts et un point faible, tirés de la graine (hors attributs mentaux) */
export function tirerTalents(graine: number): Partial<Record<Attribut, number>> {
  const candidats = ATTRIBUTS.filter(a => a !== "lectureJeu" && a !== "sangFroid")
    .map(a => ({ a, x: aleaDeCle(`${graine}|talent|${a}`) })).sort((u, v) => u.x - v.x).map(({ a }) => a);
  return { [candidats[0]]: ECART_TALENT, [candidats[1]]: ECART_TALENT, [candidats[2]]: -ECART_TALENT };
}

/** le joueur place des points gagnés en montant de niveau : +1 sur l'attribut choisi (plus cher près du plafond) */
export function placerPointJoueur(p: Partie, a: Attribut): Partie {
  return { ...p, etat: placerPoint(p.etat, a, parametresDuJoueur(p.joueur.profil, p.joueur.age)) };
}

// ---------------------------------------------------------------- sondage de présence du mois

/** jours avant la fin du mois où Jordan poste le sondage du mois suivant */
export const SONDAGE_JOURS_AVANT_FIN = 4;

const dernierJourDuMois = (date: string) => { const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };

/** une date tombe-t-elle pendant une saison (entre septembre et fin juin) ? */
const dansUneSaison = (d: string) => { const m = Number(d.slice(5, 7)); return m <= 6 || m >= 9; };

/** les séances d'un créneau dans le mois qui suit une date (hors trêve et hors saison) */
export function seancesDuMoisSuivant(creneauId: string, date: string): string[] {
  const c = CRENEAUX_GAB.find(x => x.id === creneauId);
  if (!c) return [];
  const debut = plusJours(dernierJourDuMois(date), 1), fin = dernierJourDuMois(debut);
  const dates: string[] = [];
  // pas de séance hors saison (le club ferme l'été)
  for (let d = debut; d <= fin; d = plusJours(d, 1)) if (jourSemaine(d) === c.jour && !enTreve(d) && dansUneSaison(d)) dates.push(d);
  return dates;
}

/** quelques jours avant la fin du mois, un sondage par créneau encadré du joueur, sur le groupe du créneau */
function sonderPresences(p: Partie, date: string): Partie {
  if (plusJours(date, SONDAGE_JOURS_AVANT_FIN) !== dernierJourDuMois(date)) return p;
  const deja = new Set((p.messages ?? []).map(m => m.id));
  const recus = creneauxAttribues(p).flatMap(id => {
    const c = CRENEAUX_GAB.find(x => x.id === id);
    const dates = seancesDuMoisSuivant(id, date);
    if (!c || c.seance !== "club-dirige" || !dates.length) return [];
    const m = messageSondagePresence(c, dates, date);
    return deja.has(m.id) ? [] : [m];
  });
  return recus.length ? recevoir(p, recus) : p;
}

/** l'état d'un sondage de présence : pour chaque séance, si le joueur vient, combien de votes « présent », et si on peut encore voter */
export function etatSondage(p: Partie, messageId: string): { date: string; present: boolean; votes: number; ouvert: boolean }[] | null {
  const a = (p.messages ?? []).find(m => m.id === messageId)?.action;
  if (a?.type !== "sondage-presence") return null;
  return a.dates.map(d => {
    const present = programmeDuJour(p, d).creneaux.includes(a.creneau);
    return { date: d, present, votes: presentsAuCreneau(disponibles(p, d), a.creneau, d, p.graine).length + (present ? 1 : 0), ouvert: d > p.date };
  });
}

/** le joueur coche ou décoche une séance du sondage : son programme de ce jour-là suit */
export function voterSondage(p: Partie, messageId: string, date: string): Partie {
  const m = (p.messages ?? []).find(x => x.id === messageId);
  const a = m?.action;
  if (a?.type !== "sondage-presence" || !a.dates.includes(date)) throw new Error("Pas de sondage pour cette séance.");
  if (date <= p.date) throw new Error("Cette séance est passée, le sondage est clos.");
  const jour = programmeDuJour(p, date);
  const creneaux = jour.creneaux.includes(a.creneau) ? jour.creneaux.filter(c => c !== a.creneau) : [...jour.creneaux, a.creneau];
  // revenu à la semaine type : plus besoin d'exception
  const type = { creneaux: p.programme.creneaux, perso: p.programme.perso[jourSemaine(date)] ?? [] };
  const commeType = creneaux.length === type.creneaux.length && creneaux.every(c => type.creneaux.includes(c)) && JSON.stringify(jour.perso) === JSON.stringify(type.perso);
  const q = definirJour(p, date, commeType ? null : { ...jour, creneaux });
  return { ...q, messages: (q.messages ?? []).map(x => (x.id === messageId ? { ...x, lu: true } : x)) };
}

// ---------------------------------------------------------------- cercles d'amis

const CERCLES_CALCULES = new WeakMap<object, string[][]>();
/** les cercles d'amis du club (calculés à la volée pour une partie d'avant les cercles) */
export function cerclesDe(p: Partie): string[][] {
  if (p.cercles) return p.cercles;
  let c = CERCLES_CALCULES.get(p.effectif);
  if (!c) { c = cerclesDuClub(p.effectif, p.graine); CERCLES_CALCULES.set(p.effectif, c); }
  return c;
}

/** les amis d'un membre (ou du joueur) : les autres membres de ses cercles */
export const amisDe = (p: Partie, id: string): string[] => amisDans(cerclesDe(p), id);

/** part d'un gain d'affinité qui rejaillit sur les amis du membre (ceux que le joueur connaît déjà) */
export const PART_AMIS_D_AMIS = 0.2;

/**
 * ami d'ami : se rapprocher d'un membre rapproche un peu de ses amis que le
 * joueur connaît déjà (pas de chaîne : seuls les amis directs du membre)
 */
export function gainsDesAmis(p: Partie, relations: Relations, gains: readonly { id: string; gain: number }[]): { id: string; gain: number }[] {
  const directs = new Set(gains.map(g => g.id));
  const parAmi = new Map<string, number>();
  for (const g of gains) {
    if (g.gain <= 0) continue;
    for (const a of amisDe(p, g.id)) {
      if (a === ID_JOUEUR || directs.has(a) || !(relations[a]?.affinite > 0)) continue;
      parAmi.set(a, (parAmi.get(a) ?? 0) + g.gain * PART_AMIS_D_AMIS);
    }
  }
  return [...parAmi].map(([id, gain]) => ({ id, gain: Math.round(gain * 10) / 10 })).filter(g => g.gain >= 0.1);
}

/** pour entrer dans un cercle : affinité avec une bonne part de ses membres */
export const AFFINITE_CERCLE = 50, PART_CERCLE = 0.6;
/** affinité moyenne sous laquelle le joueur s'éloigne d'un cercle */
export const AFFINITE_QUITTE_CERCLE = 25;

const prenomsDe = (p: Partie, ids: readonly string[]) => {
  const noms = ids.map(id => prenomDe(membreDe(p, id)?.nom ?? "")).filter(Boolean);
  return noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0] ?? "";
};

/** le fil WhatsApp d'un cercle (titre : les prénoms de ses premiers membres) */
export function filCercle(p: Partie, cercle: readonly string[]) {
  const membres = cercle.filter(id => id !== ID_JOUEUR).sort();
  const titre = `${membres.slice(0, 3).map(id => prenomDe(membreDe(p, id)?.nom ?? "")).join(", ")}${membres.length > 3 ? " & co" : ""} 🏸`;
  return { fil: `groupe-cercle-${membres[0]}`, titreFil: titre, canal: "whatsapp" as const };
}

/**
 * chaque dimanche : le joueur entre dans un cercle quand une bonne part de
 * ses membres l'apprécie (adultes entre eux, jeunes entre eux), et s'en
 * éloigne quand l'affinité retombe
 */
function evoluerCercles(p: Partie, date: string): Partie {
  const rel = p.relations ?? {};
  const jeune = p.joueur.profil === "jeune";
  const recus: Message[] = [];
  const journal: Evenement[] = [];
  const cercles = cerclesDe(p).map(c => {
    const autres = c.filter(id => id !== ID_JOUEUR);
    const membres = autres.map(id => membreDe(p, id)).filter((m): m is MembreClub => !!m);
    if (!membres.length || membres.every(m => !!m.jeune !== jeune)) return c;
    const dedans = c.includes(ID_JOUEUR);
    if (!dedans && membres.filter(m => (rel[m.id]?.affinite ?? 0) >= AFFINITE_CERCLE).length >= Math.max(2, Math.ceil(PART_CERCLE * membres.length))) {
      const base = filCercle(p, c);
      const hote = [...membres].sort((a, b) => (rel[b.id]?.affinite ?? 0) - (rel[a.id]?.affinite ?? 0))[0];
      recus.push(reponseDe(base, "", `${hote.nom} a ajouté ${p.joueur.nom}`, date, "19:30", `${base.fil}|ajout`));
      recus.push(reponseDe(base, hote.nom, choisirTexte(`${date}|${base.fil}|bienvenue`, [
        `Bienvenue ${prenomDe(p.joueur.nom)} ! 🍻`, `On t'a ajouté·e, comme ça tu sauras quand on sort 😄`, `Yes, ${prenomDe(p.joueur.nom)} est des nôtres ! 🙌`,
      ]), date, "19:34", `${base.fil}|bienvenue`));
      journal.push({ date, type: "relation", texte: `Tu fais désormais partie du groupe d'amis de ${prenomsDe(p, autres)}.` });
      return [...c, ID_JOUEUR];
    }
    if (dedans && membres.reduce((t, m) => t + (rel[m.id]?.affinite ?? 0), 0) / membres.length < AFFINITE_QUITTE_CERCLE) {
      journal.push({ date, type: "relation", texte: `Tu t'es éloigné·e du groupe d'amis de ${prenomsDe(p, autres)}.` });
      return autres;
    }
    return c;
  });
  if (!journal.length) return p;
  return recevoir({ ...p, cercles, journal: [...p.journal, ...journal] }, recus);
}

const choisirTexte = <T>(cle: string, variantes: readonly T[]): T => variantes[Math.floor(aleaDeCle(cle) * variantes.length)];

/**
 * le partenaire d'un autre club avec qui un membre joue ce tableau : un de
 * ses vrais partenaires (base régionale), sinon un ami de ses cercles
 * régionaux ; du bon genre, encore actif en tournoi, admis dans les séries
 */
function partenaireRegional(m: MembreClub, d: Discipline, genre: Genre, t: Tournoi, tirage: number): ProfilRegional | null {
  const r = profilRegional(m.nom);
  if (!r) return null;
  const admis = (x: ProfilRegional | undefined): x is ProfilRegional => !!x && x.club !== "GAB38" && x.genre === genre && x.tournoisParSaison > 0
    && peutSInscrire(classementDeCote(x.cotes[d], x.genre, d), t);
  const vrais = r.partenaires.filter(q => q.tableau === d).map(q => PROFILS_REGIONAUX[q.index]).filter(admis);
  const amis = amisRegionaux(m.nom).map(n => profilRegional(n)).filter(admis);
  const choix = vrais.length ? vrais : amis;
  return choix.length ? choix[Math.floor(tirage * choix.length)] : null;
}

const GRAPHES = new WeakMap<object, ReturnType<typeof grapheDuClub>>();
/** le graphe des liens du club (calculé une fois par effectif) */
function grapheDe(p: Partie) {
  let g = GRAPHES.get(p.effectif);
  if (!g) { g = grapheDuClub(p.effectif); GRAPHES.set(p.effectif, g); }
  return g;
}

/** chance de venir au verre d'après interclubs : coéquipier du jour, joueur d'une autre équipe du club (avant la distance), ami venu en plus */
export const VERRE_IC = { coequipier: 0.65, autreEquipe: 0.3, ami: 0.12, max: 15, samedi: 0.6 };


/**
 * où une équipe du club a joué ce jour-là. En régionale, les rencontres du
 * jour sont regroupées dans une seule salle : celle d'un des clubs qui
 * reçoivent (le GAB environ une journée sur deux), toujours la même pour une
 * même journée. Une seule rencontre : chez celui qui reçoit.
 */
export function lieuDeLaRencontre(p: Partie, equipe: number, date: string): { lat: number; lon: number } | null {
  const po = pouleDeLEquipe(p, equipe);
  const rs = po?.rencontres.filter(x => x.date === date && [x.domicile, x.exterieur].includes(`gab-${equipe}`)) ?? [];
  if (!po || !rs.length) return null;
  // le vrai lieu (ICBaD), quand on le connaît
  const reel = rs.map(r => r.lieu && coordonneesDuLieu(r.lieu)).find(Boolean);
  if (reel) return reel;
  const hotes = [...new Set(rs.map(r => r.domicile))].sort();
  const hote = hotes[Math.floor(aleaDeCle(`${p.graine}|${po.equipeGab}|${date}|salle`) * hotes.length)];
  if (hote.startsWith("gab-")) return GRENOBLE;
  return lieuDuClub(po.equipes.find(e => e.id === hote)?.sigle ?? "");
}

/** envie de rejoindre le verre selon la distance entre là où l'on a joué et le lieu du verre */
export const parDistance = (km: number) => (km <= 15 ? 1 : km <= 40 ? 0.7 : km <= 80 ? 0.4 : km <= 150 ? 0.2 : 0.05);

/**
 * le verre du dimanche soir après les interclubs, là où l'équipe du joueur a
 * joué : il réunit surtout des joueurs qui ont joué ce week-end, les
 * coéquipiers d'abord ; ceux des autres équipes du club d'autant plus qu'ils
 * ont joué près de là (ceux du samedi, rentrés chez eux, depuis Grenoble) ;
 * pas tous ; et au plus un ami venu en plus (un proche d'un participant), rarement
 */
export function participantsVerreIC(p: Partie, date: string, auteur: MembreClub, coequipiers: readonly MembreClub[]): string[] {
  const cle = `${p.graine}|${date}|verre-ic`;
  const venus = [auteur.id, ...coequipiers.filter(m => m.id !== auteur.id && aleaDeCle(`${cle}|${m.id}`) < VERRE_IC.coequipier).map(m => m.id)];
  const nous = equipeDuJour(p, date);
  const lieu = (nous != null ? lieuDeLaRencontre(p, nous, date) : null) ?? GRENOBLE;
  const samedi = plusJours(date, -1);
  // l'envie de chaque autre équipe du club qui a joué ce week-end : selon la distance au lieu du verre
  const envie = new Map<number, number>();
  for (const po of p.interclubs.poules) {
    const e = po.equipeGab;
    if (e == null || e === nous) continue;
    const ici = lieuDeLaRencontre(p, e, date);
    if (ici) envie.set(e, VERRE_IC.autreEquipe * parDistance(distanceKm(ici, lieu)));
    else if (lieuDeLaRencontre(p, e, samedi)) envie.set(e, VERRE_IC.autreEquipe * VERRE_IC.samedi * parDistance(distanceKm(GRENOBLE, lieu)));
  }
  const presentsLeJour = (m: MembreClub) => lieuDeLaRencontre(p, m.equipe!, date) ? !absentIC(p, m.id, date) : !absentIC(p, m.id, samedi);
  for (const m of disponibles(p, date).filter(x => !x.jeune && x.equipe != null && envie.has(x.equipe) && !venus.includes(x.id) && presentsLeJour(x))) {
    if (aleaDeCle(`${cle}|${m.id}`) < envie.get(m.equipe!)!) venus.push(m.id);
  }
  // au plus un extérieur : un ami proche d'un participant
  const ami = venus.flatMap(id => amisDe(p, id)).find(id => id !== ID_JOUEUR && !venus.includes(id) && !membreDe(p, id)?.jeune && aleaDeCle(`${cle}|${id}|ami`) < VERRE_IC.ami);
  return [...venus.slice(0, VERRE_IC.max - (ami ? 1 : 0)), ...(ami ? [ami] : [])];
}

// ---------------------------------------------------------------- vie du groupe d'amis

/** affinité gagnée avec chacun lors d'une soirée de son groupe d'amis, moral d'une telle soirée et d'une séance avec ses amis */
export const GAIN_SOIREE_AMIS = 6;
export const MORAL_SOIREE_AMIS = 3;
export const MORAL_SEANCE_AMIS = 0.5;
/** chance, chaque lundi, qu'un de ses groupes d'amis propose une soirée */
export const CHANCE_SOIREE_AMIS = 0.35;

/** ce qu'un groupe d'amis propose, selon la saison */
function activiteDuGroupe(date: string, cle: string): string {
  const mois = Number(date.slice(5, 7));
  const choix = [...["un resto", "une soirée jeux", "un ciné", "un bowling", "un apéro chez moi"], ...(mois >= 5 && mois <= 7 ? ["un barbecue", "un pique-nique au parc"] : []), ...(mois === 12 || mois <= 2 ? ["une raclette"] : [])];
  return choix[Math.floor(aleaDeCle(cle) * choix.length)];
}

/**
 * chaque lundi, l'un des groupes d'amis du joueur propose parfois une soirée
 * pour le vendredi ou le samedi : un membre du groupe la lance sur le fil du
 * groupe, ceux qui sont libres viennent
 */
function proposerSortieEntreAmis(p: Partie, date: string): Partie {
  const siens = cerclesDe(p).filter(c => c.includes(ID_JOUEUR));
  for (const [k, c] of siens.entries()) {
    const cle = `${p.graine}|${date}|soiree-amis|${k}`;
    if (aleaDeCle(cle) >= CHANCE_SOIREE_AMIS) continue;
    const dateSortie = plusJours(date, aleaDeCle(`${cle}|jour`) < 0.5 ? 4 : 5);
    if (enTreve(dateSortie) || occupeLeSoir(p, dateSortie) || planDuJour(p, dateSortie).tableau) continue;
    const membres = c.filter(id => id !== ID_JOUEUR).map(id => membreDe(p, id)).filter((m): m is MembreClub => !!m && !equipeJoueLe(p, m.equipe, dateSortie));
    if (membres.length < 2) continue;
    const hote = membres[Math.floor(aleaDeCle(`${cle}|hote`) * membres.length)];
    const participants = [hote.id, ...membres.filter(m => m.id !== hote.id && aleaDeCle(`${cle}|${m.id}`) < 0.7).map(m => m.id)];
    const base = filCercle(p, c);
    if ((p.messages ?? []).some(m => m.fil === base.fil && m.action?.type === "invitation-verre" && (m.action as { date: string }).date === dateSortie)) continue;
    return recevoir(p, [messageSortieEntreAmis(base, hote, activiteDuGroupe(dateSortie, `${cle}|activite`), date, dateSortie, participants)]);
  }
  return p;
}

// ---------------------------------------------------------------- la ligue, vue du joueur

/**
 * les autres poules de la division d'une équipe du club, au même stade de la
 * saison que la sienne (classements simulés, vrais résultats quand on les connaît)
 */
export function autresPoules(p: Partie, equipe: number): { division: string; poules: LigneLigue[][] } | null {
  const ligue = p.interclubs.ligue, po = pouleDeLEquipe(p, equipe);
  if (!ligue || !po) return null;
  const poules = ligue.divisions[po.division];
  if (!poules?.length) return null;
  const regulieres = po.rencontres.filter(r => !r.phase);
  const part = regulieres.length ? regulieres.filter(r => r.jouee).length / regulieres.length : 0;
  const reelles = resultatsReels(ligue);
  const autres = poules.filter(x => !x.some(e => e.code === codeGab(equipe)));
  if (!autres.length) return null;
  return { division: po.division, poules: autres.map(x => classementPartiel(x, ligue.saison, p.graine, reelles, part)) };
}

/**
 * fin de saison : ce que devient la division d'une équipe du club, d'après la
 * ligue de la saison suivante (qui monte, qui descend, qui arrive)
 */
export function mouvementsDeDivision(p: Partie, equipe: number): { division: string; montent: string[]; descendent: string[]; arrivent: string[] } | null {
  const ligue = p.interclubs.ligue, po = pouleDeLEquipe(p, equipe);
  if (!ligue || !po || !ligue.divisions[po.division]) return null;
  const niveaux = Object.fromEntries(bilanInterclubs(p.interclubs).map(b => [b.equipe, b.nouvelle]));
  const suivante = ligueSuivante(ligue, classementsLigue(ligue, p.graine, n => {
    const q = p.interclubs.poules.find(x => x.equipeGab === n);
    return q ? classementPouleIC(q).map(l => l.equipe.code ?? "") : null;
  }), niveaux, p.graine);
  const ou = new Map(Object.entries(suivante.divisions).flatMap(([d, ps]) => ps.flat().map(e => [e.code, d] as const)));
  const nom = (e: EquipeLigue) => (numeroGab(e.code) != null ? `GAB ${numeroGab(e.code)}` : e.numero && e.numero > 1 ? `${e.nom} ${e.numero}` : e.nom);
  const ici = ligue.divisions[po.division].flat();
  const codesIci = new Set(ici.map(e => e.code));
  const memeNiveau = (d?: string) => d != null && rangCommun(d) === rangCommun(po.division);
  return {
    division: po.division,
    montent: ici.filter(e => ou.get(e.code) && rangCommun(ou.get(e.code)!) < rangCommun(po.division)).map(nom),
    descendent: ici.filter(e => !ou.get(e.code) || rangCommun(ou.get(e.code)!) > rangCommun(po.division)).map(nom),
    arrivent: Object.entries(suivante.divisions).filter(([d]) => memeNiveau(d)).flatMap(([, ps]) => ps.flat()).filter(e => !codesIci.has(e.code)).map(nom),
  };
}
