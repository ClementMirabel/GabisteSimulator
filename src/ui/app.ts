/**
 * Interface du jeu, en trois onglets :
 * - Accueil : classement, forme, objectif en cours, calendrier du mois, attributs, journal ;
 * - Entraînement : semaine type, et réglage jour par jour sur le calendrier du mois ;
 * - Tournois : inscriptions pour toute la saison, résultats.
 * Après chaque semaine, une fenêtre résume les tournois joués et les événements marquants.
 * Tout l'état vit dans la partie (moteur) ; l'interface l'affiche et lui envoie les actions.
 */
import { ATTRIBUTS, INFOS_ATTRIBUTS, type Attribut, type FamilleAttribut } from "../moteur/attributs.ts";
import {
  GRENOBLE, VILLES, debutSaison, finSaison, libelleSaison, clotureInscriptions, dateDuTableau, libelleTournoi, ouvertureInscriptions, plageSeries, plusJours,
  remplissage,
  type Tournoi,
} from "../moteur/calendrier.ts";
import { CLASSEMENTS, type Classement } from "../moteur/classements.ts";
import { CRENEAUX_GAB, MAX_CRENEAUX_ENCADRES, OBJECTIFS_CLUB, chevauchent, type Genre } from "../moteur/club.ts";
import { COMPTEUR_VIDE } from "../moteur/reglement.ts";
import { PARAMETRES_FORME, chargeSeance } from "../moteur/forme.ts";
import { DISCIPLINES, FORME_DE_REFERENCE, SEUILS_COTE, classementDeCote, formeDeReference, type Discipline } from "../moteur/niveau.ts";
import type { Cotes } from "../moteur/cote.ts";
import {
  avancerJour, avancerJusquAuTournoi, etatSondage, voterSondage, estTournoiDuDeplacement, autresPoules, mouvementsDeDivision, candidatsIC, compositionProposeeIC, coequipiersPossibles, definirCompositionEquipe, definirCompositionIC, prochaineRencontreCapitaine, equipeAuTournoi, joueursDeLEquipe, monterEquipe, quitterEquipe, jouerProchainMatch, prochainMatchDuJoueur, terminerJournee, definirJour, definirProgramme, desinscrire, etatInscription, inscriptionA, inscrire,
  lectureForme, lireFil, modifiable, etatSelection, commencerMatch, continuerMatch, finirMatch, contexteMatch, chancesDuMatch, choixEffort, carriereDe, renforcerAtout, talentsAChoisir, statsEnMatch, compositionAFaire, matchEnCoursDe, dernierMatchDe, rencontreEnCoursEquipes, commencerRencontreEquipes, matchSuivantEquipes, confianceDuJoueur, jeuxLus, formeDuMoment, adversairesDuProchainMatch, complementariteAvec, joueurBlesseLe, blessureDuMembre, saisonSuivante, bilanDeSaison, avancerJusquAuLundi, estMajeur, evenementsMajeurs, jouerMatchSuivantIC, allerAMonMatchIC, jouerProchainMatchIC, prochainMatchICDuJoueur, terminerJourneeIC, type JourneeIC, repondre, reponseExpiree, proposerVerre, peutProposerVerre, demanderPlan, nouvellePartie, planDuJour, profilAcces, programmeDuJour, semaineAVenir, tournoiDe, tournoisAVenir,
  divisionsDuClub, interditEnEquipe, joueurMute, valeurEquipeDuClub,
  conflitsInterclubs, pressionDuProchainMatch, categorieJeune, placerPointJoueur, incarnerMembre, membresIncarnables, attributsDeDepart, classementCircuitJeunes, ficheAdversaireIC, tableauxDeTournoi, rencontreAVenir,
  creneauxAttribues, creneauxDisponibles, creneauxOuverts, demandeEnCours, demanderChangementCreneaux, invitationEnAttente,
  AU_CHOIX, exterieursEmpeches, exterieursPossibles, nomDuPartenaire, partenairesEmpeches, bilanJourneeEquipes, jouerRencontreDuJourEquipes, prochaineRencontreEquipes, terminerJourneeEquipes, enJournee, partenairesPossibles, projeterForme, type RencontreDuJour, type EtatInscription, type Evenement, type Inscription, type PointForme, type StatutInscription, type JourneeTournoi, type Partie, type ResultatTableau, type RencontreAffichee,
} from "../moteur/partie.ts";
import { EXERCICES_PERSO, MAX_SEANCES_PERSO_SEMAINE, chargeDe, typeSeance, type SeanceProgrammee } from "../moteur/seances.ts";
import { libelleTete, type MatchJoue, type Participant } from "../moteur/tournoi.ts";
import { POINTS_SUCCES, SUCCES, nomDuSucces } from "../moteur/succes.ts";
import { CHANCE_PARTENAIRE_AU_CHOIX, ECART_PAR_POINT_EXIGE, SEUIL_PARTENAIRE, SYNERGIE_AU_CHOIX, libelleCreneau, synergie } from "../moteur/relations.ts";
import { classementsMembre, type MembreClub } from "../moteur/effectif.ts";
import { FORMATS_EQUIPE, composerAuto, type Composition, type MatchEquipe, type PlaceCompo, type RencontreTournoiEquipes } from "../moteur/equipes.ts";
import { CODES_IC, placesIC, pointsDuMatch, type Aligne, type CompositionIC, classementPoule as classementPouleIC, nomEquipe, type MatchIC, type PouleIC, type RencontreIC } from "../moteur/interclubs.ts";
import { ATOUTS, MATIERES, THEMES, atoutsDuTheme, choixARegler, type Atout, type Carriere, type Theme, type ThemeParcours } from "../moteur/parcours.ts";
import { jeuxSelonEtat } from "../moteur/statsdumoment.ts";
import { echangeDuPoint } from "../moteur/echange.ts";
import { creerTerrain } from "./terrain.ts";
import { badge, badgeTrophee, poserMatieres } from "./badges.ts";
import { hexagone } from "./hexagone.ts";
import { animationsReduites, animer, momentsForts } from "./animations.ts";
import { ressentiConfiance } from "../moteur/mental.ts";
import { commentaireDuPoint, recitDuMatch } from "../moteur/recit.ts";
import { delaiDuPoint, scoreDe, setFini, volantDeSet, type MatchEnCours } from "../moteur/match.ts";
import { NOUVEAUTES, VERSION } from "./nouveautes.ts";
import { chargerPartie, chargerSecours, effacer, enregistrer, exporter, importer, telechargerBrut, type Chargement } from "./sauvegarde.ts";
import { PROFILS, parametresDuJoueur, type Profil } from "../moteur/profils.ts";
import { STYLES, STYLES_JEU, styleDeNom, type StyleJeu } from "../moteur/styles.ts";
import { MOTIVATION_DEPART, humeur } from "../moteur/motivation.ts";
import { CURSEURS, CURSEURS_PLAN, PLAN_NEUTRE, SEUILS_HABITUDE, SEUILS_REPERAGE, type Curseur, type Habitudes, type PlanDeJeu } from "../moteur/coaching.ts";
import { COUT_POINT, POINTS_PAR_NIVEAU, SEUILS_COUT, coutPoint, xpPourNiveau } from "../moteur/progression.ts";
import { boutonTelephone, carteSondage, notifications, panneauTelephone, type EtatTelephone } from "./telephone.ts";
import { SEUIL_PLAN, peutDemanderPlan, tauxPresence, SUIVI_INITIAL, DELAI_PLAN } from "../moteur/entraineur.ts";
import { AFFINITE_SOUTIEN, CONFIANCE_SOUTIEN, MARGE_NIVEAU, MATCHS_SOUTIEN, PRESENCE_SOUTIEN, SEMAINES_TRIMESTRE, TAUX_VICTOIRES_SOUTIEN } from "../moteur/selection.ts";
import type { Canal, Message } from "../moteur/messages.ts";

type Onglet = "accueil" | "joueur" | "entrainement" | "tournois" | "club";
/** conversation ouverte dans la boîte de réception, et filtre de la liste */
let filChoisi: string | null = null;
let filtreBoite: "tout" | "non-lus" | "attente" | "mail" | "messages" = "tout";

const chargement = chargerPartie();
let partie: Partie | null = chargement.partie;
/** une sauvegarde qui n'a pas pu être chargée : l'écran de récupération, au lieu d'une nouvelle partie qui l'écraserait */
let recuperation: Chargement | null = chargement.probleme ? chargement : null;
let racine: HTMLElement;
let onglet: Onglet = "accueil";
/** l'onglet Joueur montre le parcours (et quel thème), ou la fiche */
let parcoursOuvert = false;
let themeOuvert: ThemeParcours = "competiteur";
/** mois affiché dans les calendriers (AAAA-MM) */
let mois: string | null = null;
/** jour sélectionné dans le calendrier de l'onglet Entraînement */
let jourChoisi: string | null = null;
/** disciplines cochées par tournoi avant l'inscription */
const coches = new Map<string, Set<Discipline>>();
/** partenaires choisis par tournoi avant l'inscription (identifiant de membre, ou « choix ») */
const partenairesChoisis = new Map<string, Partial<Record<Discipline, string>>>();
let message: string | null = null;
/** la fenêtre « À propos et données » est ouverte */
let aPropos = false;
/** l'aide de premier lancement : l'étape affichée, ou null */
let aide: number | null = null;
const CLE_AIDE_VUE = "gabiste-simulateur:aide-vue";

/** les étapes de l'aide : un titre, un texte, l'onglet montré derrière */
const ETAPES_AIDE: { titre: string; texte: string; onglet: Onglet; club?: "joueurs" | "relations" | "interclubs" }[] = [
  { titre: "Bienvenue au GAB !", onglet: "accueil",
    texte: "Tu vis une saison de badminton au Grenoble Alpes Badminton, jour après jour : entraînements, tournois, interclubs et vie du club. L'objectif : progresser au classement, monter d'équipe en équipe jusqu'à la 1, et emmener le club vers le haut." },
  { titre: "Le bouton Continuer", onglet: "accueil",
    texte: "Il fait avancer le temps jusqu'au lundi suivant, et s'arrête de lui-même le matin d'un match ou sur un événement important. La petite flèche à côté permet d'avancer jour par jour. Quand quelqu'un attend ta réponse, le bouton devient « Répondre à… »." },
  { titre: "Ta boîte de réception et ton téléphone", onglet: "accueil",
    texte: "Les membres, les entraîneurs et les groupes du club t'écrivent : verres après l'entraînement, soirées, propositions de tournoi, sondages de présence. Y répondre, c'est ce qui crée les amitiés, et donc les partenaires de double et de mixte." },
  { titre: "L'entraînement", onglet: "entrainement",
    texte: "Ta semaine type : les créneaux du club que les entraîneurs t'ont attribués, le jeu libre du midi et tes séances perso. La courbe montre ta forme prévue : trop de charge avant un tournoi et tu y arrives sans fraîcheur. Clique sur un jour du calendrier pour le régler à part." },
  { titre: "Les tournois", onglet: "tournois",
    texte: "Les inscriptions ouvrent trois mois avant. Coche une ou deux disciplines et choisis ton partenaire ; « au choix », l'organisateur t'en trouve un, mais seulement environ quatre fois sur dix. Le jour venu, le match se joue point par point : à chaque pause, tu peux changer de plan de jeu et d'énergie : à force de voir le même jeu, l'adversaire s'y habitue. Gérer un match facile garde de la forme pour la suite. Les points gagnés sont comptés le mercredi qui suit." },
  { titre: "Interclubs et progression", onglet: "club", club: "interclubs",
    texte: "Les capitaines te sélectionnent quand ta cote dépasse celle d'un titulaire, ou avec le soutien d'un partenaire ou de l'entraîneur. Chaque niveau d'expérience et chaque succès te donne des points à placer dans tes attributs, dans l'onglet Joueur. Bonne saison ! L'aide reste dans le menu (« Aide »)." },
];
/** le dépôt du projet : demandes de retrait, signalements */
const DEPOT = "https://github.com/ClementMirabel/GabisteSimulator";
/** discipline affichée dans le journal de suivi et dans les résultats de la page joueur */
let disciplineSuivi: Discipline = "simple";
let disciplineResultats: Discipline = "simple";
/** phase affichée dans la vue du tableau du jour : lettre de poule, ou « TF » pour le tableau final */
let phaseJournee: string | null = null;
/** onglet Club : sous-onglet, filtres de la liste des joueurs, équipe et rencontre affichées */
let sousOngletClub: "joueurs" | "relations" | "interclubs" = "joueurs";
const filtresClub = { genre: "tous" as "tous" | Genre, categorie: "tous" as "tous" | "adultes" | "jeunes", tri: "simple" as Discipline, recherche: "", limite: 50 };
let equipeIC = 1;
let rencontreOuverte: string | null = null;
/** bilan de la semaine écoulée, affiché dans une fenêtre */
let bilan: { resultats: ResultatTableau[]; evenements: Evenement[]; messages: Message[] } | null = null;
/** le téléphone, et les messages arrivés depuis la dernière action (notifications) */
const telephone: EtatTelephone = { ouvert: false, app: null, fil: null };
let nouveauxMessages: Message[] = [];

// ---------------------------------------------------------------- outils

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const jourDe = (iso: string) => new Date(iso + "T00:00:00Z");
const dateLongue = (iso: string) => { const d = jourDe(iso); return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const dateCourte = (iso: string) => { const d = jourDe(iso); return `${JOURS_COURTS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]}`; };
const NOMS_DISCIPLINES: Record<Discipline, string> = { simple: "Simple", double: "Double", mixte: "Mixte" };
const NOMS_FAMILLES_ATTRIBUTS: Record<FamilleAttribut, string> = { technique: "Technique", frappes: "Frappes", physique: "Physique", mental: "Mental" };
const JOURS_SEMAINE_TYPE = [1, 2, 3, 4, 5, 6, 0];
const signe = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
/** bornes de la saison en cours de la partie */
const debutDe = (p: Partie) => debutSaison(p.saison ?? 0);
const finDe = (p: Partie) => finSaison(p.saison ?? 0);

/** nom court d'une séance pour les calendriers */
function nomCourt(sp: SeanceProgrammee): string {
  if (sp.id === "club-dirige") return sp.theme ? `Club · ${sp.theme.nom}` : "Club";
  if (sp.id === "jeu-libre") return "Jeu libre (midi)";
  const nom = typeSeance(sp.id).nom;
  return nom.length > 34 ? nom.slice(0, 32) + "…" : nom;
}

const stadeLisible = (stade: string) =>
  stade === "vainqueur" ? "🏆 Vainqueur" : stade === "poule" ? "Sorti en poule" : stade[0].toUpperCase() + stade.slice(1);

function sauver(p: Partie) {
  const recus = (p.messages ?? []).slice(partie ? (partie.messages ?? []).length : 0);
  // à l'arrivée au club, seul le mail du président s'annonce
  if (recus.length) nouveauxMessages = partie ? recus : recus.slice(0, 1);
  // une sélection en interclubs : l'onglet Interclubs montre la nouvelle équipe
  if (p.equipe != null && p.equipe !== partie?.equipe) equipeIC = p.equipe;
  const moments = momentsForts(partie, p);
  partie = p;
  enregistrer(p);
  rendre();
  animer(racine, p, moments, { volant: VOLANT, badgeClassement: c => `<span class="badge-classement niveau-${niveauClassement(c)}">${c}</span>`, nomDe: d => NOMS_DISCIPLINES[d], badge });
}

function agir(f: () => Partie) {
  try {
    message = null;
    sauver(f());
  } catch (e) {
    message = (e as Error).message;
    rendre();
  }
}

// ---------------------------------------------------------------- nouvelle partie


function ecranNouvellePartie(): string {
  return `
  <main class="accueil">
    <h1>Gabiste Simulateur</h1>
    <p class="sous-titre">Tu arrives au Grenoble Alpes Badminton : classé D7 si tu es un joueur, classée R6 si tu es une joueuse (en jeune espoir, D9 ou D8 : tu pars de plus bas mais tu progresses vite). Objectif : l'équipe 1, puis le Top 12.</p>
    <form id="form-nouvelle" class="carte">
      <label>Ton nom <input name="nom" required maxlength="30" value="Moi"></label>
      <fieldset class="genre">
        <legend>Genre</legend>
        <label><input type="radio" name="genre" value="homme" checked> Homme</label>
        <label><input type="radio" name="genre" value="femme"> Femme</label>
      </fieldset>
      <fieldset class="profils">
        <legend>Profil</legend>
        ${(Object.keys(PROFILS) as Profil[]).map((id, i) => {
          const def = PROFILS[id];
          return `<label class="choix-profil"><input type="radio" name="profil" value="${id}" ${i === 1 ? "checked" : ""}>
            <span><b>${def.nom}</b> <span class="discret">· ${def.ages[0]}-${def.ages[1]} ans · potentiel ${def.potentielVisible}</span><br><span class="discret">${esc(def.description)}</span></span></label>`;
        }).join("")}
      </fieldset>
      <fieldset class="styles">
        <legend>Style de jeu <span class="discret">· tes deux points forts et ton point faible (plafond plus haut ou plus bas)</span></legend>
        ${STYLES_JEU.map((id, i) => {
          const st = STYLES[id];
          return `<label class="choix-profil"><input type="radio" name="style" value="${id}" ${i === 0 ? "checked" : ""}>
            <span><b>${st.nom}</b> <span class="discret">· ${esc(st.description)}</span><br><span class="discret">★ ${st.forts.map(a => INFOS_ATTRIBUTS[a].nom).join(", ")} · ▼ ${INFOS_ATTRIBUTS[st.faible].nom}</span></span></label>`;
        }).join("")}
      </fieldset>
      <label class="incarner">Ou incarner un membre du club
        <select name="incarne"><option value="">— un nouveau joueur —</option>
          ${membresIncarnables().map(m => `<option value="${esc(m.nom)}">${esc(m.nom)} · ${m.classements.join("/")}${m.equipe ? ` · équipe ${m.equipe}` : ""}</option>`).join("")}
        </select>
        <span class="discret">Tu reprends son classement, son équipe d'interclubs et ses créneaux ; nom, genre, profil et style ci-dessus sont alors ignorés (son style découle de son jeu).</span>
      </label>
      <button class="principal" type="submit">Commencer la saison 2026-2027</button>
    </form>
    <label class="lien">Reprendre une partie depuis un fichier <input type="file" id="import" accept=".json,application/json" hidden></label>
    <button class="lien" data-action="a-propos">À propos et données</button>
  </main>`;
}

// ---------------------------------------------------------------- blocs communs

function barre(valeur: number, max = 100, classe = "") {
  return `<span class="barre ${classe}"><span style="width:${Math.max(0, Math.min(100, (valeur / max) * 100))}%"></span></span>`;
}

const niveauClassement = (c: Classement) => (c === "NC" ? "NC" : c[0]);

/** en-tête de la page joueur, façon jeu de gestion : silhouette, identité, classements et cotes, statut */
function ficheJoueur(p: Partie): string {
  const age = p.joueur.age ? `${p.joueur.age} ans` : p.joueur.genre === "homme" ? "Senior homme" : "Senior femme";
  const profil = `${p.joueur.profil ? PROFILS[p.joueur.profil].nom : p.joueur.incarne ? "Membre du club" : "Joueur du club"}${p.joueur.style ? ` · ${STYLES[p.joueur.style].nom.toLowerCase()}` : ""}`;
  const creneaux = creneauxAttribues(p).length;
  const statut = [
    joueurBlesseLe(p, p.date) ? `<span class="statut blesse" title="${esc(p.blessure!.nom)}">Blessé</span>` : `<span class="statut ok">Disponible</span>`,
    p.equipe != null ? `<span class="statut">Interclubs · équipe ${p.equipe}</span>` : `<span class="statut discret">Hors équipe</span>`,
    `<span class="statut">${creneaux} créneau${creneaux > 1 ? "x" : ""} encadré${creneaux > 1 ? "s" : ""}</span>`,
    joueurMute(p) ? `<span class="statut">Muté</span>` : "",
    // les titres de champion : une étiquette par titre, avec sa saison
    ...(p.titres ?? []).map(x => `<span class="statut titre" title="Gagné le ${dateCourte(x.date)}">🏆 ${esc(x.nom)} ${libelleSaison(x.saison)}</span>`),
  ].join("");
  return `<section class="fiche-joueur">
    <div class="silhouette" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="22" r="12"/><path d="M8 62c0-14 10.7-24 24-24s24 10 24 24z"/></svg></div>
    <div class="identite-joueur">
      <div class="nom-joueur">${esc(p.joueur.nom)}</div>
      <div class="sous-titre">${esc(profil)} · ${esc(age)} · <span class="club-fiche"><span class="blason mini" aria-hidden="true">GAB</span>Grenoble Alpes Badminton</span></div>
      <div class="statuts">${statut}</div>
    </div>
    <div class="classements-fiche">${DISCIPLINES.map(d => `<div class="classement-fiche">
      <span class="libelle">${NOMS_DISCIPLINES[d]}</span>
      <span class="badge-classement niveau-${niveauClassement(p.classements[d])}">${p.classements[d]}</span>
      <span class="cote">${Math.round(p.cotes[d])} pts</span>
    </div>`).join("")}</div>
  </section>`;
}

/** classement actuel : une carte par discipline */
function blocClassement(p: Partie): string {
  const seuils = SEUILS_COTE[p.joueur.genre === "homme" ? "H" : "F"];
  // écart depuis le début de la saison en cours
  const debut = p.historiqueCotes.find(x => x.date >= debutDe(p))?.cotes ?? p.cotes;
  return `<section class="carte classements">
    <h2>Classement actuel</h2>
    <table class="table-dense">
      <thead><tr><th>Tableau</th><th>Classement</th><th class="num">Cote</th><th class="num">En attente</th><th class="num">Depuis sept.</th><th>Série suivante</th></tr></thead>
      <tbody>${DISCIPLINES.map(d => {
        const attente = p.pointsEnAttente[d];
        const suivant = CLASSEMENTS[CLASSEMENTS.indexOf(p.classements[d]) + 1] as Exclude<Classement, "NC"> | undefined;
        const manque = suivant ? seuils[d][suivant] - p.cotes[d] : null;
        const depuis = p.cotes[d] - debut[d];
        return `<tr><td>${NOMS_DISCIPLINES[d]}</td><td><span class="badge-classement niveau-${niveauClassement(p.classements[d])}">${p.classements[d]}</span></td>
          <td class="num"><b>${p.cotes[d]}</b></td><td class="num ${attente > 0 ? "plus" : attente < 0 ? "moins" : "discret"}">${attente ? signe(attente) : "–"}</td>
          <td class="num ${depuis > 0 ? "plus" : depuis < 0 ? "moins" : "discret"}">${depuis ? signe(depuis) : "–"}</td>
          <td>${manque != null ? `${suivant} <span class="discret">à ${manque} pts</span>` : "–"}</td></tr>`;
      }).join("")}</tbody>
    </table>
    <p class="discret">Les points des tournois sont comptés dans la nuit du mercredi au jeudi.</p>
  </section>`;
}

const ongletsDiscipline = (action: string, actuelle: Discipline) =>
  `<div class="onglets-discipline" role="tablist">${DISCIPLINES.map(d => `<button role="tab" aria-selected="${d === actuelle}" class="${d === actuelle ? "actif" : ""}" data-action="${action}" data-discipline="${d}">${NOMS_DISCIPLINES[d]}</button>`).join("")}</div>`;

/** journal de suivi : courbe de la cote sur la saison, avec les seuils de classement */
function blocSuivi(p: Partie): string {
  const d = disciplineSuivi;
  const points = p.historiqueCotes.filter(x => x.date >= debutDe(p) && x.date <= finDe(p)).map(x => ({ date: x.date, cote: x.cotes[d] }));
  if (!points.length) points.push({ date: p.date, cote: p.cotes[d] });
  const seuils = SEUILS_COTE[p.joueur.genre === "homme" ? "H" : "F"][d];
  const L = 960, H = 260, g = 40, dr = 72, h = 14, b = 26;
  const jours = (x: string) => (jourDe(x).getTime() - jourDe(debutDe(p)).getTime()) / 86400000;
  const total = jours(finDe(p));
  const cotes = points.map(x => x.cote);
  // l'axe montre la plage parcourue et le seuil du classement suivant, pour voir l'objectif
  const suivant = CLASSEMENTS[CLASSEMENTS.indexOf(p.classements[d]) + 1] as Exclude<Classement, "NC"> | undefined;
  const haut = Math.max(...cotes, suivant ? seuils[suivant] : 0) + 40;
  const bas = Math.max(0, Math.min(...cotes) - 80);
  const X = (date: string) => g + ((L - g - dr) * jours(date)) / total;
  const Y = (c: number) => h + ((H - h - b) * (haut - c)) / (haut - bas);
  const lignesSeuils = (Object.entries(seuils) as [Exclude<Classement, "NC">, number][])
    .filter(([, v]) => v >= bas && v <= haut)
    // au-dessus de la cote actuelle, le classement à aller chercher (vert) ; en dessous, celui à ne pas perdre (rouge)
    .map(([c, v]) => `<g class="seuil ${v > p.cotes[d] ? "superieur" : "inferieur"}"><line x1="${g}" x2="${L - dr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"></line><text x="${L - dr + 6}" y="${(Y(v) + 3.5).toFixed(1)}">${c} · ${v}</text></g>`).join("");
  const moisReperes: string[] = [];
  for (let m = 7; m < 18; m++) {
    const a = 2026 + (p.saison ?? 0) + Math.floor(m / 12), mm = (m % 12) + 1;
    const date = `${a}-${String(mm).padStart(2, "0")}-01`;
    if (date < debutDe(p) || date > finDe(p)) continue;
    moisReperes.push(`<text class="mois" x="${X(date).toFixed(1)}" y="${H - 8}">${MOIS_COURTS[mm - 1]}</text>`);
  }
  const chemin = points.map((x, i) => `${i ? "L" : "M"}${X(x.date).toFixed(1)},${Y(x.cote).toFixed(1)}`).join(" ");
  const dernier = points[points.length - 1];
  const zones = points.map((x, i) => {
    const debutZone = i ? (X(points[i - 1].date) + X(x.date)) / 2 : g;
    const finZone = i < points.length - 1 ? (X(x.date) + X(points[i + 1].date)) / 2 : X(x.date) + 12;
    return `<rect class="zone" x="${debutZone.toFixed(1)}" y="${h}" width="${Math.max(2, finZone - debutZone).toFixed(1)}" height="${H - h - b}"><title>${dateCourte(x.date)} : ${x.cote} pts (${classementDeCote(x.cote, p.joueur.genre, d)})</title></rect>`;
  }).join("");
  return `<section class="carte suivi">
    <div class="titre-bloc"><h2>Journal de suivi</h2>${ongletsDiscipline("suivi", d)}</div>
    <svg class="courbe" viewBox="0 0 ${L} ${H}" role="img" aria-label="Évolution de la cote en ${NOMS_DISCIPLINES[d].toLowerCase()} sur la saison">
      ${lignesSeuils}
      <line class="axe" x1="${g}" x2="${L - dr}" y1="${H - b}" y2="${H - b}"></line>
      ${moisReperes.join("")}
      <path class="trace" d="${chemin}"></path>
      <circle class="dernier" cx="${X(dernier.date).toFixed(1)}" cy="${Y(dernier.cote).toFixed(1)}" r="4"></circle>
      <text class="valeur" x="${(X(dernier.date) + 8).toFixed(1)}" y="${(Y(dernier.cote) - 8).toFixed(1)}">${dernier.cote}</text>
      ${zones}
    </svg>
    <p class="discret">${points.length < 2 ? "La courbe se dessine au fil des mises à jour du mercredi soir." : `Cote en ${NOMS_DISCIPLINES[d].toLowerCase()} à chaque mise à jour du classement ; les lignes marquent les seuils des séries.`}</p>
    <details class="donnees"><summary>Voir les données</summary>
      <table class="matchs"><tr><th>Date</th><th>Cote</th><th>Classement</th></tr>${points.slice().reverse().map(x => `<tr><td>${dateCourte(x.date)}</td><td class="num">${x.cote}</td><td>${classementDeCote(x.cote, p.joueur.genre, d)}</td></tr>`).join("")}</table>
    </details>
  </section>`;
}

/** résultats de la saison, par discipline, avec le détail des matchs */
function blocResultatsSaison(p: Partie): string {
  const d = disciplineResultats;
  const rs = p.resultats.filter(r => r.discipline === d && r.date >= debutDe(p)).slice().reverse();
  return `<section class="carte resultats-saison">
    <div class="titre-bloc"><h2>Résultats ${libelleSaison(p.saison ?? 0)}</h2>${ongletsDiscipline("resultats", d)}</div>
    ${rs.length ? `<div class="entete-resultats"><span>Date</span><span>Événement</span><span>Tableau</span><span class="num">Points</span></div>
    ${rs.map(r => `<details class="ligne-resultat">
      <summary><span>${dateCourte(r.date)}</span><span>${esc(r.tournoi)}</span><span>${esc(r.tableau)} <span class="discret">· ${stadeLisible(r.stade)}</span>${r.titre ? ` <span class="pastille titre" title="${esc(r.titre)}">🏆</span>` : ""}</span><span class="num ${r.points >= 0 ? "plus" : "moins"}">${signe(r.points)}</span></summary>
      <table class="matchs">
        <tr><th>${r.interclubs ? "Match" : "Tour"}</th><th>Adversaire</th><th>Classement</th><th>Cote</th><th class="num">Chances</th><th>Score</th><th class="num">Points</th></tr>
        ${r.matchs.map(m => `<tr class="${m.victoire ? "v" : "d"}"><td>${esc(m.tour)}</td><td>${esc(m.adversaires)}</td>
          <td>${m.cotesAdverses.map(c => classementDeCote(c, p.joueur.genre, d)).join("/")}</td><td>${m.cotesAdverses.join("/")}</td><td class="num">${m.chances != null ? `${m.chances} %` : ""}</td>
          <td>${m.victoire ? "V" : "D"} ${m.score}</td><td class="num">${signe(m.points)}</td></tr>`).join("")}
      </table>
      ${r.effets?.length ? `<ul class="effets">${r.effets.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
    </details>`).join("")}` : `<p class="discret">Pas encore de résultat en ${NOMS_DISCIPLINES[d].toLowerCase()} cette saison.</p>`}
  </section>`;
}

// ---------------------------------------------------------------- parcours et succès

const niveauAcquis = (p: Partie, t: Theme) => p.paliers?.[t.id]?.length ?? 0;
const avanceeVers = (t: Theme, niveau: number, c: Carriere) => (niveau >= t.paliers.length ? 1 : Math.min(1, t.paliers[niveau].valeur(c) / t.paliers[niveau].cible));

/** le nombre de talents qui attendent un choix */
const pastilleTalents = (p: Partie) => (talentsAChoisir(p) ? ` <span class="pastille-nombre" title="Talents à renforcer">${talentsAChoisir(p)}</span>` : "");

/** les six badges, en résumé sur la fiche du joueur */
function blocParcours(p: Partie): string {
  const c = carriereDe(p), obtenus = (p.succes ?? []).length;
  return `<section class="carte">
    <div class="titre-bloc"><h2>Parcours</h2><span class="discret">${obtenus} / ${SUCCES.length} succès</span></div>
    <div class="badges-resume">${THEMES.map(t => { const n = niveauAcquis(p, t); return `<button data-action="parcours" data-theme="${t.id}" title="${esc(`${t.nom} : ${n ? `badge ${MATIERES[n - 1]}` : "badge à gagner"}`)}">${badge(t.id, n, avanceeVers(t, n, c))}<small>${t.nom}</small></button>`; }).join("")}</div>
    <button ${talentsAChoisir(p) ? `class="principal"` : ""} data-action="parcours" ${talentsAChoisir(p) ? `data-theme="${THEMES.find(t => choixARegler(p.paliers, p.atouts, t.id))!.id}"` : ""}>${talentsAChoisir(p) ? `${talentsAChoisir(p)} talent${talentsAChoisir(p) > 1 ? "s" : ""} à renforcer` : "Voir mon parcours"}</button>
  </section>`;
}

function ligneSucces(s: (typeof SUCCES)[number], p: Partie, date?: string): string {
  return `<li class="${date != null ? "obtenu" : ""}"><span class="medaille" aria-hidden="true">${date != null ? "★" : "☆"}</span>
    <span><b>${esc(nomDuSucces(s.nom, p.joueur.genre))}</b> <span class="points-succes">+${s.points} pts</span><br><span class="discret">${esc(s.description)}${date ? ` · ${dateCourte(date)}` : ""}</span></span></li>`;
}

/** les deux talents d'un thème : leur rang, ce qu'ils donnent, et le choix à faire quand un palier vient d'être gagné */
function blocTalents(p: Partie, t: Theme): string {
  const aFaire = choixARegler(p.paliers, p.atouts, t.id);
  return `<h3 class="titre-section">Tes talents${aFaire ? ` · ${aFaire} à renforcer` : ""}</h3>
    ${aFaire ? `<p class="a-composer">Palier gagné ! Choisis le talent à renforcer d'un rang. <span class="discret">Ce choix est définitif.</span></p>` : ""}
    <div class="talents-theme">${atoutsDuTheme(t.id).map(a => {
      const x = ATOUTS[a], rang = p.atouts?.[a] ?? 0;
      return `<div class="carte-talent ${rang ? "actif" : ""}">
        <div><span class="icone-talent" aria-hidden="true">${x.icone}</span><b>${esc(x.nom)}</b><span class="etapes-palier" title="Rang ${rang} sur ${t.paliers.length}">${t.paliers.map((_, i) => `<i class="${i < rang ? "fait" : ""}"></i>`).join("")}</span></div>
        <p>${rang ? `<b>Rang ${rang}</b> : ${esc(x.effet(rang))}.` : `<span class="discret">Pas encore choisi. Au rang 1 : ${esc(x.effet(1))}.</span>`}</p>
        ${aFaire ? `<button class="principal" data-action="renforcer-atout" data-atout="${a}">${rang ? `Passer au rang ${rang + 1}` : "Choisir"}</button><small class="discret">${rang ? `${esc(x.effet(rang + 1))}` : ""}</small>` : ""}
      </div>`;
    }).join("")}</div>`;
}

/** la page du parcours : les six thèmes, la frise de celui qui est ouvert, et l'étagère des trophées */
function ecranParcours(p: Partie): string {
  const c = carriereDe(p), obtenus = new Map((p.succes ?? []).map(x => [x.id, x.date]));
  const t = THEMES.find(x => x.id === themeOuvert) ?? THEMES[0], dates = p.paliers?.[t.id] ?? [], niveau = dates.length;
  const duTheme = SUCCES.filter(s => s.theme === t.id), trophees = SUCCES.filter(s => s.theme === "trophee");
  return `<section class="carte">
      <h2>Mes six badges</h2>
      <div class="profil-parcours">${hexagone(THEMES.map(x => niveauAcquis(p, x)), [THEMES.indexOf(t)])}
      <div class="themes-parcours" role="tablist">${THEMES.map(x => { const n = niveauAcquis(p, x); return `<button role="tab" aria-selected="${x === t}" class="${x === t ? "actif" : ""}" data-action="parcours" data-theme="${x.id}">
        ${badge(x.id, n, avanceeVers(x, n, c))}<b>${x.nom}</b><small class="discret">${n ? MATIERES[n - 1] : "à gagner"}</small>${choixARegler(p.paliers, p.atouts, x.id) ? `<small class="talent-attend">talent à choisir</small>` : ""}</button>`; }).join("")}</div></div>
    </section>
    <section class="carte theme-ouvert">
      <h2>${t.icone} ${t.nom}</h2>
      <p class="discret">${t.description[0].toUpperCase()}${t.description.slice(1)}. Chaque palier change la matière du badge et renforce un de tes deux talents, au choix.</p>
      <ol class="frise">${t.paliers.map((q, i) => {
        const fait = i < niveau, suivant = i === niveau, v = Math.min(q.cible, Math.floor(q.valeur(c)));
        return `<li class="${fait ? "fait" : suivant ? "suivant" : "plus-tard"}">${badge(t.id, fait ? i + 1 : 0, suivant ? avanceeVers(t, i, c) : undefined)}
          <div><b>${MATIERES[i][0].toUpperCase()}${MATIERES[i].slice(1)}</b><br>${esc(q.libelle)}
          ${fait ? `<div class="discret">${dates[i] ? `gagné le ${dateCourte(dates[i])}` : "déjà acquis"}</div>` : suivant ? `<div class="avancee"><span class="barre"><span style="width:${Math.round(100 * v / q.cible)}%"></span></span><span class="num">${v} / ${q.cible}</span></div>` : ""}</div></li>`;
      }).join("")}</ol>
      ${blocTalents(p, t)}
      ${duTheme.length ? `<h3 class="titre-section">Succès du thème · ${duTheme.filter(s => obtenus.has(s.id)).length} / ${duTheme.length}</h3>
        <ul class="succes-theme">${[...duTheme].sort((a, b) => Number(obtenus.has(b.id)) - Number(obtenus.has(a.id))).map(s => ligneSucces(s, p, obtenus.get(s.id))).join("")}</ul>` : ""}
    </section>
    <section class="carte">
      <div class="titre-bloc"><h2>L'étagère des trophées</h2><span class="discret">${trophees.filter(s => obtenus.has(s.id)).length} / ${trophees.length}</span></div>
      <p class="discret">Les succès insolites. Certains restent secrets jusqu'au bout.</p>
      <div class="etagere">${trophees.map(s => { const date = obtenus.get(s.id), cache = s.indice && date == null; return `<div class="trophee ${date != null ? "gagne" : ""}">
        ${badgeTrophee(s.id, date != null, s.points > POINTS_SUCCES, !!cache)}<b>${cache ? "Trophée secret" : esc(nomDuSucces(s.nom, p.joueur.genre))}</b>
        <small>${cache ? `« ${esc(s.indice!)} »` : esc(s.description)}</small><small class="points-succes">${date ? dateCourte(date) : `+${s.points} pts`}</small></div>`; }).join("")}</div>
    </section>`;
}

/** ratio victoires / défaites par discipline */
function blocRatio(p: Partie): string {
  return `<section class="carte ratio">
    <h2>Ratio victoires / défaites · ${libelleSaison(p.saison ?? 0)}</h2>
    ${DISCIPLINES.map(d => {
      const rs = p.resultats.filter(r => r.discipline === d && r.date >= debutDe(p));
      const v = rs.reduce((s, r) => s + r.victoires, 0), dft = rs.reduce((s, r) => s + r.defaites, 0), n = v + dft;
      return `<div class="ligne-ratio">
        <span>${NOMS_DISCIPLINES[d]}</span>
        <span class="barre-ratio" role="img" aria-label="${v} victoires, ${dft} défaites">${n ? `<span class="victoires" style="width:${(100 * v) / n}%"></span><span class="defaites" style="width:${(100 * dft) / n}%"></span>` : ""}</span>
        <span class="num">${n ? `${v} V · ${dft} D · ${Math.round((100 * v) / n)} %` : "aucun match"}</span>
      </div>`;
    }).join("")}
  </section>`;
}

function etatForme(forme: number, fatigue: number, condition: number): [string, string] {
  if (forme >= 75) return ["Au top", "ok"];
  if (forme >= 60) return ["En forme", "ok"];
  if (fatigue > condition * 0.9 && forme < 50) return ["Fatigué", "ko"];
  if (forme < 45) return ["Dans le dur", "ko"];
  return ["Correct", "neutre"];
}

function chargeSemaine(p: Partie) {
  return semaineAVenir(p).reduce((s, j) => s + j.seances.reduce((x, sp) => x + chargeSeance(chargeDe(sp)), 0), 0);
}

/** en début de saison, personne n'est à son meilleur : la forme d'un adversaire ordinaire à cette date */
const enReprise = (date: string) => formeDeReference(date) < FORME_DE_REFERENCE - 1;
const formeDuJour = (p: Partie, date: string) => `forme ${Math.round(formeDuMoment(p))}${Math.round(formeDuMoment(p)) < Math.round(lectureForme(p).forme) ? `, ${Math.round(lectureForme(p).forme)} ce matin` : ""}${enReprise(date) ? ` (en face : environ ${Math.round(formeDeReference(date))})` : ""}`;

function blocForme(p: Partie): string {
  const l = lectureForme(p);
  const [etat, ton] = etatForme(l.forme, l.fatigue, l.condition);
  return `<section class="carte forme">
    <h2>Forme</h2>
    <div class="forme-principale"><span class="valeur">${Math.round(l.forme)}</span><span class="pastille ${ton}">${etat}</span></div>
    <div class="ligne"><span>Condition</span>${barre(l.condition, 120, "condition")}<span class="num">${Math.round(l.condition)}</span></div>
    <div class="ligne"><span>Fatigue</span>${barre(l.fatigue, 120, "fatigue")}<span class="num">${Math.round(l.fatigue)}</span></div>
    <div class="ligne" title="Le moral monte avec les victoires, les progrès et la vie du club ; il baisse avec les défaites, l'épuisement, la routine sans compétition et trop de week-ends enchaînés. Il joue un peu sur l'expérience gagnée et la concentration en match."><span>Moral</span>${barre(p.motivation ?? MOTIVATION_DEPART, 100, "moral")}<span class="num">${Math.round(p.motivation ?? MOTIVATION_DEPART)}</span></div>
    ${enReprise(p.date) ? `<p class="discret">C'est la reprise pour tout le monde : la plupart des joueurs sont autour de <b>${Math.round(formeDeReference(p.date))}</b> en ce moment, et reviennent à ${FORME_DE_REFERENCE} début décembre.</p>` : ""}
    <p class="discret">Moral : <b>${humeur(p.motivation ?? MOTIVATION_DEPART)}</b>.</p>
    <p class="discret">Charge prévue cette semaine : <b>${Math.round(chargeSemaine(p))}</b> (hors tournoi) · charge optimale tenue dans la durée ≈ ${PARAMETRES_FORME.chargeRefHebdo}.
    ${l.ratioCharge != null && l.ratioCharge > 1.5 ? `<br><span class="moins">Charge récente très au-dessus de ton habitude : attention à la surcharge.</span>` : ""}</p>
  </section>`;
}

function blocObjectif(p: Partie): string {
  const o = OBJECTIFS_CLUB.find(x => !p.objectifsAtteints.includes(x.id));
  if (!o) return `<section class="carte objectif"><h2>Objectif en cours</h2><p>Tous les objectifs sont atteints !</p></section>`;
  let detail = "";
  if (o.id === "r5" || o.id === "n3") {
    const cible = o.id === "r5" ? "R5" : "N3";
    const seuils = SEUILS_COTE[p.joueur.genre === "homme" ? "H" : "F"];
    const meilleure = DISCIPLINES.map(d => ({ d, manque: seuils[d][cible] - p.cotes[d] })).sort((a, b) => a.manque - b.manque)[0];
    detail = `Au plus près en ${NOMS_DISCIPLINES[meilleure.d].toLowerCase()} : ${p.cotes[meilleure.d]} pts, ${cible} à ${seuils[meilleure.d][cible]} (encore ${Math.max(0, meilleure.manque)} pts).`;
  } else {
    const e = etatSelection(p);
    detail = `${p.equipe == null ? "Pas encore d'équipe" : `Tu es en équipe ${p.equipe}`}${e ? ` ; prochaine marche : l'équipe ${e.visee} (voir Club → Interclubs).` : "."}`;
  }
  return `<section class="carte objectif">
    <h2>Objectif en cours</h2>
    <div class="titre-objectif">${esc(o.nom)}</div>
    ${o.debloque ? `<div class="discret">Débloque ${esc(o.debloque)}.</div>` : ""}
    <p>${detail}</p>
  </section>`;
}

/** trigrammes des attributs, pour la carte compacte */
const TRIGRAMMES: Record<Attribut, string> = {
  coupDroit: "CDR", revers: "REV", filet: "FIL", serviceRetour: "SER",
  attaque: "ATT", finesse: "FIN", defense: "DEF", reflexes: "RÉF",
  deplacement: "DÉP", explosivite: "EXP", endurance: "END", recuperation: "RÉC",
  lectureJeu: "LEC", sangFroid: "SFR",
};
/** échelle de couleur des attributs (de 1, faible, à 6, excellent) */
const niveauAttribut = (v: number) => (v < 45 ? 1 : v < 55 ? 2 : v < 65 ? 3 : v < 75 ? 4 : v < 85 ? 5 : 6);

/** les attributs en carte compacte : un trigramme et une valeur entière colorée par famille */
function blocAttributs(p: Partie): string {
  const familles = [...new Set(ATTRIBUTS.map(a => INFOS_ATTRIBUTS[a].famille))];
  return `<section class="carte attributs">
    <div class="titre-bloc"><h2>Attributs</h2><span class="discret">Niv. ${p.etat.niveau ?? 1}${(p.etat.points ?? 0) ? ` · <b class="points-a-placer">${p.etat.points} point${(p.etat.points ?? 0) > 1 ? "s" : ""} à placer</b>` : ""}</span></div>
    <div class="grille-attributs">${familles.map(f => `<div class="famille"><h3>${NOMS_FAMILLES_ATTRIBUTS[f]}</h3>${ATTRIBUTS.filter(a => INFOS_ATTRIBUTS[a].famille === f).map(a => {
      const v = p.etat.attributs[a], gain = v - p.attributsDebutSaison[a];
      const talent = p.etat.talents?.[a] ?? 0;
      const marque = talent > 0 ? `<span class="talent fort" title="Point fort : ton plafond y est plus haut">★</span>` : talent < 0 ? `<span class="talent faible" title="Point faible : ton plafond y est plus bas">▼</span>` : "";
      const cout = coutPoint(p.etat, a, parametresDuJoueur(p.joueur.profil, p.joueur.age));
      const plus = !(p.etat.points ?? 0) ? `<span></span>` : cout == null ? `<span class="plafond" title="Plafond atteint">max</span>`
        : `<button class="placer" data-action="placer-point" data-attribut="${a}" ${cout > (p.etat.points ?? 0) || enJournee(p) ? "disabled" : ""} title="+1 pour ${cout} points">+${cout > COUT_POINT ? `<small>${cout}</small>` : ""}</button>`;
      const tendance = gain >= 0.5 ? `<span class="tendance plus" title="+${gain.toFixed(1)} depuis le début de la saison">▲</span>` : gain <= -0.5 ? `<span class="tendance moins" title="${gain.toFixed(1)} depuis le début de la saison">▼</span>` : `<span class="tendance"></span>`;
      return `<div class="attribut ${(p.etat.points ?? 0) ? "avec-points" : ""}" title="${esc(`${INFOS_ATTRIBUTS[a].nom} : ${INFOS_ATTRIBUTS[a].description}`)}">
        <span class="tri">${TRIGRAMMES[a]}</span><span class="nom-attr">${INFOS_ATTRIBUTS[a].nom}${marque}</span>${tendance}<span class="val nv-${niveauAttribut(v)}">${Math.round(v)}</span>${plus}</div>`;
    }).join("")}</div>`).join("")}</div>
    <p class="discret legende-attributs"><span class="val nv-1">40</span><span class="val nv-2">50</span><span class="val nv-3">60</span><span class="val nv-4">70</span><span class="val nv-5">80</span><span class="val nv-6">90</span>
      ★ point fort · ▼ point faible · ▲▼ tendance de la saison · + : +1 pour ${COUT_POINT} points, puis de plus en plus cher quand l'attribut est déjà haut ou proche de son plafond</p>
  </section>`;
}

function blocJournal(p: Partie, nombre = 12): string {
  const evenements = p.journal.slice(-nombre).reverse();
  return `<section class="carte journal">
    <h2>Journal</h2>
    <ul>${evenements.map(e => `<li class="ev-${e.type}"><span class="date">${dateCourte(e.date)}</span> ${esc(e.texte)}</li>`).join("")}</ul>
  </section>`;
}

// ---------------------------------------------------------------- calendrier du mois

const moisCourant = (p: Partie) => mois ?? p.date.slice(0, 7);

function navigationMois(p: Partie): string {
  const m = moisCourant(p);
  const [a, mm] = m.split("-").map(Number);
  const precedent = mm === 1 ? `${a - 1}-12` : `${a}-${String(mm - 1).padStart(2, "0")}`;
  const suivant = mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, "0")}`;
  const ok = (x: string) => x >= debutDe(p).slice(0, 7) && x <= finDe(p).slice(0, 7);
  return `<div class="nav-mois">
    <button data-action="mois" data-mois="${precedent}" ${ok(precedent) ? "" : "disabled"} aria-label="Mois précédent">‹</button>
    <b>${MOIS[mm - 1]} ${a}</b>
    <button data-action="mois" data-mois="${suivant}" ${ok(suivant) ? "" : "disabled"} aria-label="Mois suivant">›</button>
    ${m !== p.date.slice(0, 7) ? `<button class="lien-bouton" data-action="mois" data-mois="${p.date.slice(0, 7)}">Revenir à ce mois-ci</button>` : ""}
  </div>`;
}

/** calendrier du mois : séances prévues, tournois inscrits en couleur ; cliquable dans l'onglet Entraînement */
/** une rencontre d'interclubs dans le calendrier : à venir, ou son score */
function etiquetteIC(r: RencontreDuJour, enConflit: boolean): string {
  const score = r.score ? ` · ${r.score[0]}-${r.score[1]}` : "";
  const issue = r.score ? (r.score[0] > r.score[1] ? "gagne" : r.score[0] < r.score[1] ? "perdu" : "") : "";
  return `<div class="etiquette-ic ${issue} ${enConflit ? "conflit" : ""}" title="${esc(`Interclubs ${r.division}, équipe ${r.equipe} ${r.domicile ? "contre" : "chez"} ${r.adversaire}${enConflit ? " : tu joues un tournoi ce jour-là, tu seras absent" : ""}`)}">
    🏸 Éq. ${r.equipe}${score}<span>${r.domicile ? "vs" : "@"} ${esc(r.adversaire)}</span></div>`;
}

function calendrierMois(p: Partie, cliquable: boolean): string {
  const m = moisCourant(p);
  let debut = `${m}-01`;
  while (jourDe(debut).getUTCDay() !== 1) debut = plusJours(debut, -1);
  const cases: string[] = [];
  for (let d = debut; d.slice(0, 7) <= m || jourDe(d).getUTCDay() !== 1; d = plusJours(d, 1)) {
    const dansMois = d.slice(0, 7) === m;
    const dansSaison = d >= debutDe(p) && d <= finDe(p);
    if (!dansMois || !dansSaison) { cases.push(`<div class="case vide"></div>`); continue; }
    const plan = planDuJour(p, d);
    const actif = cliquable && !plan.passe;
    const classes = ["case", plan.passe ? "passe" : "", d === p.date ? "aujourdhui" : "", plan.tableau || plan.equipes ? "avec-tournoi" : "",
      plan.treve ? "treve" : "", d === jourChoisi ? "choisi" : "", actif ? "cliquable" : ""].join(" ");
    const joues = p.resultats.filter(r => r.date === d);
    const contenu = plan.passe ? [...joues.map(r => `<div class="resultat-passe ${r.stade === "vainqueur" ? "gagne" : ""}">${esc(r.tableau)} : ${esc(stadeLisible(r.stade))}</div>`),
      plan.interclubs?.score ? etiquetteIC(plan.interclubs, false) : ""].join("") : [
      plan.tableau ? `<div class="etiquette-tournoi" title="${esc(libelleTournoi(plan.tableau.tournoi))}">${esc(plan.tableau.tournoi.ville)}<span>${plan.tableau.tirage ? `${esc(plan.tableau.tirage.nom)} · TS ${plan.tableau.tirage.teteDeSerie}/${plan.tableau.tirage.inscrits}` : NOMS_DISCIPLINES[plan.tableau.discipline]}</span></div>` : "",
      plan.equipes ? `<div class="etiquette-tournoi" title="${esc(libelleTournoi(plan.equipes))}">${esc(plan.equipes.ville)}<span>Par équipes</span></div>` : "",
      plan.interclubs ? etiquetteIC(plan.interclubs, !!plan.tableau || !!plan.equipes) : "",
      plan.evenement ? `<div class="etiquette-club ${plan.evenement.inscrit ? "inscrit" : ""}" title="${plan.evenement.inscrit ? "Tu es inscrit" : "Événement du club"}">🎉 ${esc(plan.evenement.nom)}</div>` : "",
      plan.stage ? `<div class="etiquette-club inscrit">🏸 Stage</div>` : "",
      plan.annules ? `<div class="discret annule" title="${esc(plan.annules.join(", "))}">⚠️ Créneau annulé</div>` : "",
      plan.treve ? `<div class="discret">Trêve</div>` : "",
      joueurBlesseLe(p, d) ? `<div class="seance blesse">🩹 Blessé</div>` : "",
      ...(plan.tableau || plan.equipes ? [] : plan.seances.map(sp => `<div class="seance ${sp.id === "club-dirige" ? "club" : sp.id === "jeu-libre" ? "midi" : "perso"}">${esc(nomCourt(sp))}</div>`)),
    ].join("");
    cases.push(`<div class="${classes}" ${actif ? `data-action="choisir-jour" data-date="${d}" role="button" tabindex="0"` : ""}>
      <div class="numero">${jourDe(d).getUTCDate()}${plan.exception ? ` <span class="marque" title="Jour réglé à part">●</span>` : ""}</div>${contenu}</div>`);
  }
  return `<div class="calendrier">
    ${["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."].map(j => `<div class="entete-jour">${j}</div>`).join("")}
    ${cases.join("")}
  </div>`;
}

// ---------------------------------------------------------------- onglet Accueil

function blocProchainsTournois(p: Partie): string {
  const prochains = p.inscriptions
    .map(ins => ({ ins, t: tournoiDe(p, ins.tournoiId)! }))
    .filter(x => x.t.date >= plusJours(p.date, -1))
    .sort((a, b) => a.t.date.localeCompare(b.t.date))
    .slice(0, 5);
  const equipes = equipesAVenir(p);
  const rangTDJ = classementCircuitJeunes(p);
  const circuits = categorieJeune(p) && p.circuitsJeunes ? Object.entries(p.circuitsJeunes)
    .map(([c, pts]) => `${c === "TDJ" ? "départemental" : "régional"} <b>${pts} pts</b>${c === "TDJ" && rangTDJ ? ` (${rangTDJ.rang === 1 ? "1er" : `${rangTDJ.rang}e`} sur ${rangTDJ.sur}, les 6 premiers en finale)` : ""}`).join(" · ") : "";
  return `<section class="carte prochains">
    <h2>Mes prochains tournois</h2>
    ${categorieJeune(p) ? `<p class="discret">Catégorie ${categorieJeune(p)}${circuits ? ` · circuits jeunes : ${circuits}` : ""}</p>` : ""}
    ${prochains.length ? `<ul>${prochains.map(({ ins, t }) => `<li>
      <div><b>${dateCourte(t.date)}</b> · ${esc(libelleTournoi(t))}</div>
      ${ins.disciplines.map(d => {
        const tirage = ins.tirages?.[d];
        return `<div class="discret">${NOMS_DISCIPLINES[d]} (${dateDuTableau(t, d) === t.date ? "samedi" : "dimanche"}) : ${tirage ? `<b>${esc(tirage.nom)}</b>, tête de série n°${tirage.teteDeSerie} sur ${tirage.inscrits}` : badgeStatut(ins, d)}</div>`;
      }).join("")}
    </li>`).join("")}</ul>` : ""}
    ${equipes.length ? `<ul>${equipes.map(({ t, texte }) => `<li><div><b>${dateCourte(t.date)}</b> · ${esc(libelleTournoi(t))}</div><div class="discret">${texte}</div></li>`).join("")}</ul>` : ""}
    ${prochains.length || equipes.length ? "" : `<p class="discret">Aucune inscription. Les inscriptions ouvrent 3 mois avant chaque tournoi : rendez-vous dans l'onglet Tournois.</p>`}
  </section>`;
}

/** les tournois par équipes à venir du joueur, avec sa place dans l'équipe */
function equipesAVenir(p: Partie): { t: Tournoi; texte: string }[] {
  return (p.equipesTournoi ?? []).flatMap(e => {
    const t = tournoiDe(p, e.tournoiId);
    if (!t?.parEquipes || t.date < p.date) return [];
    const nom = (id: string) => esc(nomComplet(p.effectif.find(m => m.id === id)?.nom ?? "?"));
    const avec = e.coequipiers.filter(id => id !== e.capitaine).map(nom);
    const role = e.capitaine === "joueur" ? "tu es capitaine" : `capitaine ${nom(e.capitaine)}`;
    return [{ t, texte: `Par équipes (${FORMATS_EQUIPE[t.parEquipes.format].libelle.toLowerCase()}) · ${role}${avec.length ? ` · avec ${avec.join(", ")}` : ""}` }];
  }).sort((a, b) => a.t.date.localeCompare(b.t.date));
}

/** la date au format 12/10 */
const jourMois = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

/** la blessure en cours : nature, fourchette de retour */
function blocBlessure(p: Partie): string {
  const b = p.blessure;
  if (!b || p.date < b.debut) return "";
  return `<section class="carte blessure" role="status">
    <h2>🩹 Blessé · ${esc(b.nom)}</h2>
    <p>Depuis le ${jourMois(b.debut)}. Retour estimé <b>entre le ${jourMois(b.estimation[0])} et le ${jourMois(b.estimation[1])}</b>.
      Pas d'entraînement ni de compétition d'ici là : forfait aux tournois, absent en interclubs. L'entraîneur excuse tes absences.</p>
  </section>`;
}

/** l'accueil, façon jeu de gestion : la boîte de réception, et les rendez-vous à côté */
function ongletAccueil(p: Partie): string {
  const messages = p.messages ?? [];
  // une ligne par conversation, la plus récente en haut
  const fils = new Map<string, Message[]>();
  for (const m of messages) fils.set(m.fil, [...(fils.get(m.fil) ?? []), m]);
  const ordre = (m: Message) => `${m.date} ${m.heure}`;
  const attendUneReponse = (ms: Message[]) => ms.some(m => m.choix && !m.reponse && !reponseExpiree(m, p.date));
  let conversations = [...fils.entries()].map(([fil, ms]) => ({ fil, ms: ms.sort((a, b) => ordre(a).localeCompare(ordre(b))) }))
    .sort((a, b) => ordre(b.ms.at(-1)!).localeCompare(ordre(a.ms.at(-1)!)));
  if (filtreBoite === "non-lus") conversations = conversations.filter(c => c.ms.some(m => !m.lu));
  if (filtreBoite === "attente") conversations = conversations.filter(c => attendUneReponse(c.ms));
  if (filtreBoite === "mail") conversations = conversations.filter(c => c.ms[0].canal === "mail");
  if (filtreBoite === "messages") conversations = conversations.filter(c => c.ms[0].canal !== "mail");
  const ouverte = conversations.find(c => c.fil === filChoisi) ?? conversations[0];
  // chaque canal a son étiquette et sa couleur : on voit d'un coup d'œil un mail d'un message WhatsApp
  const NOMS_CANAUX: Record<Canal, string> = { mail: "Mail", whatsapp: "WhatsApp", sms: "SMS" };
  const icone = (m: Message) => `<span class="canal canal-${m.canal}" title="${NOMS_CANAUX[m.canal]}">${m.canal === "mail" ? "✉" : m.canal === "sms" ? "☎" : "✆"}</span>`;
  const liste = conversations.map(({ fil, ms }) => {
    const dernier = ms.at(-1)!, nonLus = ms.filter(m => !m.lu).length;
    const titre = dernier.canal === "mail" ? dernier.de : dernier.titreFil;
    const apercu = dernier.objet ?? `${dernier.moi ? "Toi : " : ""}${dernier.texte}`;
    return `<button class="ligne-boite ${fil === ouverte?.fil ? "ouverte" : ""} ${nonLus ? "non-lu" : ""}" data-action="boite-fil" data-fil="${esc(fil)}">
      ${icone(dernier)}
      <span class="corps"><span class="haut"><b>${esc(titre)}</b><span class="quand">${dateCourte(dernier.date)}</span></span>
      <span class="apercu">${esc(apercu.split("\n")[0])}</span></span>
      ${attendUneReponse(ms) ? `<span class="a-repondre" title="Une réponse est attendue">!</span>` : nonLus ? `<span class="pastille-nombre">${nonLus}</span>` : ""}
    </button>`;
  }).join("");
  const lecture = ouverte ? (() => {
    const premier = ouverte.ms[0];
    return `<div class="tete-lecture">${icone(premier)}<b>${esc(premier.canal === "mail" ? premier.de : premier.titreFil)}</b><span class="nom-canal canal-${premier.canal}">${NOMS_CANAUX[premier.canal]}</span></div>
      <div class="fil-lecture fil-${premier.canal === "mail" ? "mail" : "discussion"}">${ouverte.ms.map(m => {
        const choix = m.choix && !m.reponse && !reponseExpiree(m, p.date)
          ? `<div class="choix-lecture">${m.choix.map(c => `<button data-action="tel-repondre" data-id="${esc(m.id)}" data-choix="${esc(c.id)}">${esc(c.libelle)}</button>`).join("")}</div>` : "";
        if (!m.de) return `<div class="systeme-lecture">${esc(m.texte)}</div>`;
        // un mail se lit comme une lettre ; WhatsApp et SMS comme des bulles
        if (m.canal === "mail") return `<article class="message-lecture mail ${m.moi ? "moi" : ""}">
          <div class="meta"><b>De : ${esc(m.moi ? "toi" : m.de)}</b><span>${dateCourte(m.date)} ${m.heure}</span></div>
          ${m.objet ? `<h3>${esc(m.objet)}</h3>` : ""}<div class="texte">${esc(m.texte)}</div>${choix}</article>`;
        const groupe = m.fil.startsWith("groupe") || m.fil.startsWith("equipe");
        return `<div class="bulle-lecture ${m.moi ? "moi" : ""}">${groupe && !m.moi ? `<b class="auteur">${esc(m.de)}</b>` : ""}
          <div class="texte">${esc(m.texte)}</div>${(() => { const s = etatSondage(p, m.id); return s ? carteSondage(m, s) : ""; })()}<span class="heure">${dateCourte(m.date)} ${m.heure}</span></div>${choix}`;
      }).join("")}</div>`;
  })() : `<p class="discret">Aucun message pour l'instant.</p>`;
  return `${blocBlessure(p)}
  <div class="grille-boite">
    <section class="carte boite">
      <div class="titre-bloc"><h2>Boîte de réception</h2>
        <div class="onglets-discipline">${([["tout", "Tout"], ["mail", "Mails"], ["messages", "WhatsApp et SMS"], ["non-lus", "Non lus"], ["attente", "À répondre"]] as const).map(([f, nom]) =>
          `<button class="${filtreBoite === f ? "actif" : ""}" data-action="boite-filtre" data-valeur="${f}">${nom}</button>`).join("")}</div></div>
      <div class="boite-corps">
        <div class="liste-boite">${liste || `<p class="discret">Rien ici.</p>`}</div>
        <div class="lecture">${lecture}</div>
      </div>
    </section>
    <div class="colonne">
      ${blocProchainsTournois(p)}
      ${blocForme(p)}
      ${blocObjectif(p)}
    </div>
  </div>`;
}

/** la page du joueur : classements, suivi, résultats, attributs (refonte à venir) */
function ongletJoueur(p: Partie): string {
  const vues = `<div class="vues-joueur" role="tablist">
    <button role="tab" aria-selected="${!parcoursOuvert}" class="${parcoursOuvert ? "" : "actif"}" data-action="fiche-joueur">Fiche</button>
    <button role="tab" aria-selected="${parcoursOuvert}" class="${parcoursOuvert ? "actif" : ""}" data-action="parcours">Parcours et succès${pastilleTalents(p)}</button></div>`;
  if (parcoursOuvert) return `${ficheJoueur(p)}${vues}<div class="page-parcours">${ecranParcours(p)}</div>`;
  return `${ficheJoueur(p)}${vues}
  ${blocBlessure(p)}
  <div class="grille-joueur">
    <div class="colonne large">
      ${blocAttributs(p)}
      ${blocClassement(p)}
      ${blocSuivi(p)}
      ${blocResultatsSaison(p)}
    </div>
    <div class="colonne">
      ${blocForme(p)}
      ${blocObjectif(p)}
      ${blocRatio(p)}
      ${blocParcours(p)}
      ${blocJournal(p)}
    </div>
  </div>`;
}

// ---------------------------------------------------------------- onglet Entraînement

/** les exercices à faire en dehors des entraînements : une courte liste, faisables seul */
function optionsSeances(): string {
  const groupes: [string, string][] = [["physique", "Physique"], ["recuperation", "Récupération et mental"]];
  return groupes.map(([g, nom]) => `<optgroup label="${nom}">${EXERCICES_PERSO.filter(e => e.groupe === g)
    .map(e => `<option value="${e.id}">${esc(typeSeance(e.id).nom)} · ${e.duree} min</option>`).join("")}</optgroup>`).join("");
}

/** créneaux d'un jour de la semaine visibles par le joueur (accessibles, ou entraînements verrouillés) */
function creneauxDuJour(p: Partie, js: number) {
  const disponibles = new Set(creneauxDisponibles(p).map(c => c.id));
  const ouverts = new Set(creneauxOuverts(p).map(c => c.id));
  const jeune = !!profilAcces(p).jeune;
  return CRENEAUX_GAB.filter(c => c.jour === js && (!c.genre || c.genre === p.joueur.genre) && (!c.jeunes || jeune) && (disponibles.has(c.id) || c.seance === "club-dirige"))
    .sort((a, b) => a.debut.localeCompare(b.debut))
    // un créneau ouvert à son niveau mais pas attribué : à demander au directeur sportif
    .map(c => ({ c, ok: disponibles.has(c.id), aDemander: !disponibles.has(c.id) && ouverts.has(c.id) }));
}

function editeurJour(p: Partie, js: number, creneauxCoches: string[], perso: SeanceProgrammee[], cible: string): string {
  const duJour = creneauxDuJour(p, js);
  return `${duJour.map(({ c, ok: accessible, aDemander }) => {
    // à la même heure qu'un créneau déjà coché : on ne peut pas suivre les deux
    const conflit = !creneauxCoches.includes(c.id) ? duJour.find(x => x.c.id !== c.id && creneauxCoches.includes(x.c.id) && chevauchent(x.c, c))?.c : undefined;
    const ok = accessible && !conflit;
    return `<label class="creneau ${ok ? "" : "verrou"}" title="${esc(conflit ? `Même horaire que : ${conflit.nom}` : [c.nom, c.entraineur, c.salle, c.conditions].filter(Boolean).join(" · "))}">
      <input type="checkbox" data-action="creneau" data-cible="${cible}" data-id="${c.id}" ${creneauxCoches.includes(c.id) && accessible ? "checked" : ""} ${ok ? "" : "disabled"}>
      <span>${c.seance === "jeu-libre" ? "Jeu libre" : c.alterne ? "Collectif" : c.jeunes ? "Jeunes" : "Club"} ${c.debut.replace(":", "h")}${c.entraineur ? ` · ${esc(c.entraineur.split(" ")[0])}` : ""}${ok ? "" : conflit ? " · même horaire" : aDemander ? " · à demander à Jordan" : ` · ${esc(c.conditions)}`}</span>
    </label>`;
  }).join("")}
    ${perso.map((sp, i) => `<div class="perso">${esc(typeSeance(sp.id).nom)} <button class="retirer" data-action="retirer-perso" data-cible="${cible}" data-i="${i}" aria-label="Retirer">×</button></div>`).join("")}
    ${(() => {
      // pas plus de quelques exercices par semaine en dehors des entraînements, sinon le joueur s'use
      const total = cible.startsWith("type-") ? Object.values(p.programme.perso).reduce((n, l) => n + (l?.length ?? 0), 0) : perso.length;
      return total >= MAX_SEANCES_PERSO_SEMAINE
        ? `<span class="discret" title="Au-delà, le joueur risque de s'épuiser : retire une séance perso pour en ajouter une autre.">${MAX_SEANCES_PERSO_SEMAINE} séances perso, c'est déjà bien</span>`
        : `<select data-action="ajouter-perso" data-cible="${cible}"><option value="">+ séance perso</option>${optionsSeances()}</select>`;
    })()}`;
}

// ---------------------------------------------------------------- forme et charge (onglet Entraînement)

const SERIES_FORME: { cle: "forme" | "condition" | "fatigue"; nom: string; couleur: string }[] = [
  { cle: "forme", nom: "Forme", couleur: "var(--serie-1)" },
  { cle: "condition", nom: "Condition", couleur: "var(--serie-3)" },
  { cle: "fatigue", nom: "Fatigue", couleur: "var(--serie-2)" },
];

/** courbes de forme : historique en trait plein, projection en pointillés, tournois marqués */
function courbeForme(p: Partie, passe: PointForme[], futur: PointForme[], fantome: PointForme[] = []): string {
  const tous = [...passe, ...futur];
  const L = 960, H = 230, g = 34, dr = 116, h = 12, b = 30;
  const debut = tous[0].date, fin = tous[tous.length - 1].date;
  const jours = (x: string) => (jourDe(x).getTime() - jourDe(debut).getTime()) / 86400000;
  const total = Math.max(1, jours(fin));
  const haut = Math.max(100, ...tous.flatMap(x => [x.forme, x.condition, x.fatigue])) + 5;
  const X = (d: string) => g + ((L - g - dr) * jours(d)) / total;
  const Y = (v: number) => h + ((H - h - b) * (haut - v)) / haut;
  const grille = [25, 50, 75, 100].filter(v => v <= haut).map(v => `<g class="grille"><line x1="${g}" x2="${L - dr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"></line><text x="${g - 6}" y="${(Y(v) + 3.5).toFixed(1)}">${v}</text></g>`).join("");
  const chemin = (pts: PointForme[], cle: "forme" | "condition" | "fatigue") => pts.map((x, i) => `${i ? "L" : "M"}${X(x.date).toFixed(1)},${Y(x[cle]).toFixed(1)}`).join(" ");
  // la projection repart du dernier point connu
  const raccord = passe.length ? [passe[passe.length - 1], ...futur] : futur;
  const traces = SERIES_FORME.map(s => `
    ${passe.length > 1 ? `<path class="trace" style="stroke:${s.couleur}" d="${chemin(passe, s.cle)}"></path>` : ""}
    <path class="trace projection" style="stroke:${s.couleur}" d="${chemin(raccord, s.cle)}"></path>`).join("");
  // la forme prévue avant la dernière modification du programme, en gris, pour voir l'effet du changement
  const ancien = fantome.filter(x => x.date >= futur[0]?.date && x.date <= fin);
  const traceFantome = ancien.length > 1 ? `<path class="trace fantome" d="${chemin(passe.length ? [passe[passe.length - 1], ...ancien] : ancien, "forme")}"><title>Forme prévue avant ta modification</title></path>` : "";
  // étiquettes directes en bout de courbe, écartées pour ne pas se chevaucher
  const dernier = tous[tous.length - 1];
  const etiquettes = SERIES_FORME.map(s => ({ s, y: Y(dernier[s.cle]) })).sort((a, c) => a.y - c.y);
  for (let i = 1; i < etiquettes.length; i++) etiquettes[i].y = Math.max(etiquettes[i].y, etiquettes[i - 1].y + 14);
  const labels = etiquettes.map(({ s, y }) => `<g class="etiquette"><circle cx="${L - dr + 10}" cy="${(y - 3.5).toFixed(1)}" r="4" style="fill:${s.couleur}"></circle><text x="${L - dr + 18}" y="${y.toFixed(1)}">${s.nom} ${dernier[s.cle]}</text></g>`).join("");
  const mois: string[] = [];
  for (let d = debut; d <= fin; d = plusJours(d, 1)) if (d.endsWith("-01")) mois.push(`<text class="mois" x="${X(d).toFixed(1)}" y="${H - 3}">${MOIS_COURTS[Number(d.slice(5, 7)) - 1]}</text>`);
  // les semaines, du lundi au dimanche : une bande sur deux, un trait chaque lundi, la date du lundi sous l'axe
  const semaines: string[] = [];
  let lundi = debut;
  while (jourDe(lundi).getUTCDay() !== 1) lundi = plusJours(lundi, -1);
  for (let k = 0; lundi <= fin; k++, lundi = plusJours(lundi, 7)) {
    const demi = (L - g - dr) / total / 2;
    const x0 = Math.max(g, X(lundi) - demi), x1 = Math.min(L - dr, X(plusJours(lundi, 7)) - demi);
    if (x1 <= x0) continue;
    semaines.push(`<g class="semaine${k % 2 ? " paire" : ""}"><rect x="${x0.toFixed(1)}" y="${h}" width="${(x1 - x0).toFixed(1)}" height="${H - h - b}"></rect>
      ${lundi >= debut ? `<line x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${h}" y2="${H - b}"></line><text x="${(x0 + 3).toFixed(1)}" y="${H - b + 11}">${jourDe(lundi).getUTCDate()}</text>` : ""}</g>`);
  }
  const tournois = tous.filter(x => x.tournoi).map(x => `<g class="marque-tournoi"><path d="M${X(x.date).toFixed(1)},${H - b - 2} l-5,9 l10,0 z"></path><title>${dateCourte(x.date)} : ${esc(x.tournoi!)} · forme ${x.forme}</title></g>`).join("");
  const zones = tous.map((x, i) => {
    const debutZone = i ? (X(tous[i - 1].date) + X(x.date)) / 2 : g;
    const finZone = i < tous.length - 1 ? (X(x.date) + X(tous[i + 1].date)) / 2 : X(x.date);
    return `<rect class="zone" x="${debutZone.toFixed(1)}" y="${h}" width="${Math.max(1, finZone - debutZone).toFixed(1)}" height="${H - h - b}"><title>${dateCourte(x.date)}${x.date >= p.date ? " (prévu)" : ""} : forme ${x.forme} · condition ${x.condition} · fatigue ${x.fatigue} · charge ${x.charge}${x.tournoi ? ` · ${esc(x.tournoi)}` : ""}</title></rect>`;
  }).join("");
  return `<svg class="courbe courbe-forme" viewBox="0 0 ${L} ${H}" role="img" aria-label="Forme, condition et fatigue : historique et projection sur 8 semaines">
    ${semaines.join("")}
    ${grille}
    <line class="axe" x1="${g}" x2="${L - dr}" y1="${H - b}" y2="${H - b}"></line>
    ${mois.join("")}
    <g class="aujourdhui"><line x1="${X(p.date).toFixed(1)}" x2="${X(p.date).toFixed(1)}" y1="${h}" y2="${H - b}"></line><text x="${(X(p.date) + 4).toFixed(1)}" y="${h + 10}">aujourd'hui · prévu →</text></g>
    ${traceFantome}${traces}${tournois}${labels}${zones}
  </svg>`;
}

/** charge par semaine (lundi → dimanche), réelle puis prévue, avec la charge optimale en repère */
function barresCharge(p: Partie, passe: PointForme[], futur: PointForme[]): string {
  const lundi = (d: string) => { let x = d; while (jourDe(x).getUTCDay() !== 1) x = plusJours(x, -1); return x; };
  const semaines = new Map<string, { charge: number; prevu: boolean }>();
  for (const x of [...passe, ...futur]) {
    const cle = lundi(x.date), s = semaines.get(cle) ?? { charge: 0, prevu: false };
    s.charge += x.charge; if (x.date >= p.date) s.prevu = true;
    semaines.set(cle, s);
  }
  const liste = [...semaines.entries()];
  const optimum = PARAMETRES_FORME.chargeRefHebdo;
  const L = 960, H = 150, g = 34, dr = 116, h = 10, b = 24;
  const max = Math.max(optimum * 1.3, ...liste.map(([, s]) => s.charge));
  const pas = (L - g - dr) / liste.length;
  const Y = (v: number) => h + ((H - h - b) * (max - v)) / max;
  const barres = liste.map(([cle, s], i) => {
    const x = g + i * pas + 2, w = Math.max(2, pas - 4);
    return `<g class="barre-semaine ${s.prevu ? "prevue" : ""}"><rect x="${x.toFixed(1)}" y="${Y(s.charge).toFixed(1)}" width="${w.toFixed(1)}" height="${(H - b - Y(s.charge)).toFixed(1)}" rx="3"></rect>
      <title>Semaine du ${dateCourte(cle)} : ${Math.round(s.charge)} UA${s.prevu ? " (prévue)" : ""}</title>
      ${i % 2 === 0 ? `<text class="mois" x="${(x + w / 2).toFixed(1)}" y="${H - 8}">${jourDe(cle).getUTCDate()} ${MOIS_COURTS[jourDe(cle).getUTCMonth()]}</text>` : ""}</g>`;
  }).join("");
  return `<svg class="courbe barres-charge" viewBox="0 0 ${L} ${H}" role="img" aria-label="Charge d'entraînement et de compétition par semaine">
    ${barres}
    <g class="optimum"><line x1="${g}" x2="${L - dr}" y1="${Y(optimum).toFixed(1)}" y2="${Y(optimum).toFixed(1)}"></line><text x="${L - dr + 8}" y="${(Y(optimum) + 3.5).toFixed(1)}">optimum ${optimum}</text></g>
    <line class="axe" x1="${g}" x2="${L - dr}" y1="${H - b}" y2="${H - b}"></line>
  </svg>`;
}

/**
 * la projection d'avant les modifications du programme, gardée le temps de la journée :
 * la courbe la dessine en gris et les prochains matchs affichent l'écart
 */
let avantModif: { date: string; points: PointForme[] } | null = null;

function retenirAvantModif(p: Partie) {
  if (avantModif?.date !== p.date) avantModif = { date: p.date, points: projeterForme(p, 56) };
}

/** la charge des 7 prochains jours d'une projection, matchs compris */
const chargeSeptJours = (pts: PointForme[], date: string) => Math.round(pts.filter(x => x.date >= date && x.date < plusJours(date, 7)).reduce((s, x) => s + x.charge, 0));

const ecart = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function blocFormeEtCharge(p: Partie): string {
  const debut = (() => { const d = plusJours(p.date, -42); return d < debutDe(p) ? debutDe(p) : d; })();
  const passe = (p.historiqueForme ?? []).filter(x => x.date >= debut && x.date < p.date);
  const futur = projeterForme(p, 56);
  if (avantModif && avantModif.date !== p.date) avantModif = null;
  const avant = avantModif ? new Map(avantModif.points.map(x => [x.date, x])) : null;
  // ne compare que si quelque chose a vraiment bougé
  const change = !!avant && futur.some(x => { const a = avant.get(x.date); return a && (a.forme !== x.forme || a.charge !== x.charge); });
  const delta = (x: PointForme) => {
    const a = change ? avant!.get(x.date) : undefined;
    const d = a ? x.forme - a.forme : 0;
    return d ? ` <span class="delta ${d > 0 ? "ok" : "ko"}">${ecart(d)}</span>` : "";
  };
  const avenir = futur.filter(x => x.tournoi).slice(0, 4);
  const conseil = (f: number) => (f >= 70 ? ["frais", "ok"] : f >= 55 ? ["correct", "neutre"] : ["fatigué", "ko"]);
  const charge = chargeSeptJours(futur, p.date), optimum = PARAMETRES_FORME.chargeRefHebdo;
  const dChargeVal = change ? charge - chargeSeptJours(avantModif!.points, p.date) : 0;
  const dCharge = dChargeVal ? ` <span class="delta">${ecart(dChargeVal)}</span>` : "";
  const dans2 = futur.find(x => x.date >= plusJours(p.date, 14)) ?? futur[futur.length - 1];
  return `<div class="forme-programme">
    <div class="titre-bloc"><h3 class="titre-section">Forme prévue</h3>
      <div class="legende-series">${SERIES_FORME.map(s => `<span><i style="background:${s.couleur}"></i>${s.nom}</span>`).join("")}<span><i class="pointille"></i>prévu</span>${change ? `<span><i class="fantome"></i>avant ta modif</span>` : ""}<span>▲ match</span></div>
    </div>
    ${courbeForme(p, passe, futur, change ? avantModif!.points : [])}
    <div class="impact">
      <div class="chiffre"><span>Charge sur 7 jours</span><b>${charge}${dCharge}</b><small class="${charge > optimum * 1.15 ? "ko" : charge < optimum * 0.7 ? "neutre" : "ok"}">optimum ≈ ${optimum}</small></div>
      <div class="chiffre"><span>Forme dans 2 semaines</span><b>${dans2.forme}${delta(dans2)}</b><small>fatigue ${dans2.fatigue}</small></div>
      <div class="matchs-prevus">${avenir.length ? `<ul>${avenir.map(x => {
        const [txt, ton] = conseil(x.forme);
        return `<li><span class="discret">${dateCourte(x.date)}</span> ${esc(x.tournoi!)} · forme <b>${x.forme}</b>${delta(x)} <span class="badge-statut ${ton}">${txt}</span></li>`;
      }).join("")}</ul>` : `<span class="discret">Ni tournoi ni interclubs dans les 8 prochaines semaines.</span>`}</div>
      ${change ? `<button class="discret" data-action="oublier-comparaison" title="La courbe grise montre la forme prévue avant tes modifications d'aujourd'hui">Effacer la comparaison</button>` : ""}
    </div>
  </div>`;
}

/** les détails repliés : charge semaine par semaine, explications et données brutes */
function detailsFormeEtCharge(p: Partie): string {
  const debut = (() => { const d = plusJours(p.date, -42); return d < debutDe(p) ? debutDe(p) : d; })();
  const passe = (p.historiqueForme ?? []).filter(x => x.date >= debut && x.date < p.date);
  const futur = projeterForme(p, 56);
  return `<details class="donnees"><summary>Charge par semaine</summary>${barresCharge(p, passe, futur)}</details>
    <details class="donnees"><summary>Comment c'est calculé</summary>
      <p class="discret">La projection suit ta semaine type, tes jours réglés à part, tes midis et tes matchs prévus (une journée de tableau compte environ 3,5 matchs). La semaine type s'applique chaque semaine, sauf aux jours réglés à part dans le calendrier. Chaque modification met la courbe à jour aussitôt ; la courbe grise garde la prévision d'avant tes changements du jour.</p>
    </details>
    <details class="donnees"><summary>Voir les données</summary>
      <table class="matchs"><tr><th>Date</th><th class="num">Forme</th><th class="num">Condition</th><th class="num">Fatigue</th><th class="num">Charge</th><th></th></tr>
      ${[...passe, ...futur].map(x => `${jourDe(x.date).getUTCDay() === 1 ? `<tr class="ligne-semaine"><td colspan="6">Semaine du ${dateCourte(x.date)}</td></tr>` : ""}<tr><td>${dateCourte(x.date)}${x.date >= p.date ? " <span class=\"discret\">prévu</span>" : ""}</td><td class="num">${x.forme}</td><td class="num">${x.condition}</td><td class="num">${x.fatigue}</td><td class="num">${x.charge}</td><td>${x.tournoi ? esc(x.tournoi) : ""}</td></tr>`).join("")}</table>
    </details>`;
}

function ongletEntrainement(p: Partie): string {
  const semaineType = JOURS_SEMAINE_TYPE.map(js => `<div class="jour">
      <div class="nom-jour">${JOURS[js]}</div>
      ${editeurJour(p, js, p.programme.creneaux, p.programme.perso[js] ?? [], `type-${js}`)}
    </div>`).join("");
  const jour = jourChoisi && jourChoisi >= p.date ? jourChoisi : null;
  const panneauJour = jour ? (() => {
    const prog = programmeDuJour(p, jour);
    const plan = planDuJour(p, jour);
    const js = jourDe(jour).getUTCDay();
    return `<section class="carte panneau-jour">
      <h2>${dateLongue(jour)}${plan.exception ? ` <span class="pastille">réglé à part</span>` : ""}</h2>
      ${plan.tableau ? `<p class="avec-tournoi-texte">Tournoi : ${esc(libelleTournoi(plan.tableau.tournoi))}, ${NOMS_DISCIPLINES[plan.tableau.discipline].toLowerCase()}. Pas d'entraînement ce jour-là.</p>` : ""}
      ${plan.equipes ? `<p class="avec-tournoi-texte">Tournoi par équipes : ${esc(libelleTournoi(plan.equipes))}. Toute la journée, pas d'entraînement.</p>` : ""}
      ${plan.interclubs && !plan.interclubs.score ? `<p class="avec-tournoi-texte">Interclubs ${esc(plan.interclubs.division)} : équipe ${plan.interclubs.equipe} ${plan.interclubs.domicile ? "contre" : "chez"} ${esc(plan.interclubs.adversaire)}.</p>` : ""}
      ${plan.seances.filter(s => s.theme).map(s => `<p class="discret">Thème de la séance du club : <b>${esc(s.theme!.nom)}</b></p>`).join("")}
      <div class="jour edition">${editeurJour(p, js, prog.creneaux, prog.perso, `date-${jour}`)}</div>
      ${plan.exception ? `<button data-action="jour-type" data-date="${jour}">Revenir à la semaine type</button>` : `<p class="discret">Modifier ce jour le règle à part, sans toucher à la semaine type.</p>`}
    </section>`;
  })() : `<section class="carte"><p class="discret">Clique sur un jour du calendrier pour le régler à part : une séance en plus, du repos avant un tournoi…</p></section>`;
  return `<div class="pile">
    ${blocBlessure(p)}
    <section class="carte programme">
      <h2>Programme et forme</h2>
      ${blocFormeEtCharge(p)}
      <h3 class="titre-section">Semaine type</h3>
      <div class="jours">${semaineType}</div>
      ${detailsFormeEtCharge(p)}
    </section>
    <div class="grille-entrainement">
      <section class="carte">
        <h2>Le mois</h2>
        ${navigationMois(p)}
        ${calendrierMois(p, true)}
        <p class="legende"><span class="seance club">Club</span><span class="seance midi">Midi</span><span class="seance perso">Perso</span><span class="etiquette-tournoi">Tournoi inscrit</span><span><span class="marque">●</span> jour réglé à part</span></p>
      </section>
      <div>${panneauJour}${blocNiveau(p)}</div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- onglet Tournois

const LIBELLES_CIRCUIT: Record<NonNullable<Tournoi["jeunes"]>, string> = {
  TDJ: "TDJ38, trophée départemental jeunes : pour les jeunes déjà classés (P à R), juge-arbitre, tableaux par catégorie, des points de circuit à chaque étape",
  Promo: "Promo 38 : pour les jeunes débutants et intermédiaires (jusqu'à D9), sans juge-arbitre, tableaux par catégorie",
  CDJ: "Coupe départementale jeunes : deux journées à Voiron, à partir d'un niveau intermédiaire, deux tableaux à chaque fois",
  TRJ: "Trophée régional jeunes (ligue AURA) : de Minibad à Cadet, cadets R6 minimum (D7 chez les filles)",
  CEJ: "Circuit élite jeunes (national) : sur sélection de l'entraîneur",
  France: "Championnats de France jeunes : sur sélection",
  autre: "Tournoi jeunes",
};

const LIBELLES_ETAT: Record<EtatInscription, string> = {
  "ouverte": "", "pas-ouverte": "pas encore ouvert", "complet": "complet · liste d'attente", "close": "clos", "hors-serie": "hors de mes séries", "absente": "",
  "jeunes": "réservé aux jeunes", "selection": "sur sélection de l'entraîneur", "veterans": "réservé aux vétérans",
};

const BADGES_STATUT: Record<StatutInscription, [string, string]> = {
  envoyee: ["En cours de validation", "neutre"], validee: ["Inscription validée", "ok"],
  attente: ["Liste d'attente", "presque"], recherche: ["Recherche de partenaire", "neutre"], refusee: ["Non retenue", "ko"],
};
const dateJJMM = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
function badgeStatut(ins: Inscription, d: Discipline): string {
  const st = ins.statuts?.[d] ?? "validee";
  const [libelle, ton] = BADGES_STATUT[st];
  const quand = ins.traitee?.[d] && st !== "attente" ? ` le ${dateJJMM(ins.traitee[d]!)}` : "";
  return `<span class="badge-statut ${ton}">${libelle}${quand}</span>`;
}

const joursEntre = (a: string, b: string) => Math.round((jourDe(b).getTime() - jourDe(a).getTime()) / 86400000);

/** « Les 12 et 13 sept. » */
function datesTournoi(t: Tournoi): string {
  if (t.soiree) return `${JOURS[jourDe(t.date).getUTCDay()]} ${jourDe(t.date).getUTCDate()} ${MOIS_COURTS[jourDe(t.date).getUTCMonth()]} · soirée`;
  const d = jourDe(t.date), l = jourDe(plusJours(t.date, 1));
  return d.getUTCMonth() === l.getUTCMonth()
    ? `Les ${d.getUTCDate()} et ${l.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]}`
    : `Les ${d.getUTCDate()} ${MOIS_COURTS[d.getUTCMonth()]} et ${l.getUTCDate()} ${MOIS_COURTS[l.getUTCMonth()]}`;
}

/** couleur de la barre de remplissage */
const tonRemplissage = (taux: number) => (taux >= 1 ? "plein" : taux >= 0.8 ? "presque" : "libre");

/**
 * l'éditeur de composition d'un capitaine : pour chaque match, un choix par
 * joueur aligné (filtré par genre) ; servira aussi aux interclubs
 */
export function editeurComposition(places: readonly PlaceCompo[], joueurs: readonly { id: string; nom: string; genre: Genre; cotes?: Cotes }[], compo: Composition, cle: string): string {
  const nomDe = (j: { id: string; nom: string }) => (j.id === "joueur" ? "toi" : esc(nomComplet(j.nom)));
  // la cote de chaque joueur dans la discipline du match : la moyenne de la paire s'affiche et se recalcule à chaque choix
  const html = `<table class="editeur-compo" data-compo="${esc(cle)}">${places.map(place => `<tr data-place="${esc(place.code)}"><td><b>${esc(place.code)}</b> <span class="discret">${NOMS_DISCIPLINES[place.discipline]}</span></td>
    ${place.genres.map((g, pos) => `<td><select class="choix-compo" data-place="${esc(place.code)}" data-pos="${pos}">
      <option value="">—</option>
      ${joueurs.filter(j => !g || j.genre === g).map(j => `<option value="${j.id}" data-cote="${j.cotes?.[place.discipline] ?? ""}" ${compo[place.code]?.[pos] === j.id ? "selected" : ""}>${nomDe(j)}${j.cotes ? ` · ${j.cotes[place.discipline]}` : ""}</option>`).join("")}
    </select></td>`).join("")}<td class="moyenne-compo num"></td></tr>`).join("")}</table>`;
  // les moyennes du rendu initial sont posées juste après l'affichage
  requestAnimationFrame(() => document.querySelectorAll<HTMLTableElement>(`table[data-compo="${CSS.escape(cle)}"]`).forEach(majMoyennesCompo));
  return html;
}

/**
 * la cote moyenne de chaque match d'un éditeur de composition, et la hiérarchie en direct : un n°2 (SH2, DX2…)
 * plus fort que son n°1 passe en rouge avec son n°1
 */
function majMoyennesCompo(table: HTMLTableElement) {
  const moyennes = new Map<string, number>();
  for (const tr of table.querySelectorAll<HTMLTableRowElement>("tr[data-place]")) {
    const cotes = [...tr.querySelectorAll<HTMLSelectElement>("select.choix-compo")].map(s => Number(s.selectedOptions[0]?.dataset.cote || NaN));
    const cell = tr.querySelector<HTMLTableCellElement>(".moyenne-compo")!;
    const complet = cotes.length && cotes.every(c => !Number.isNaN(c));
    const moy = complet ? Math.round(cotes.reduce((a, b) => a + b, 0) / cotes.length) : NaN;
    if (complet) moyennes.set(tr.dataset.place!, moy);
    cell.textContent = complet ? (cotes.length > 1 ? `moy. ${moy}` : `${moy}`) : "";
    tr.classList.remove("hierarchie-ko");
    cell.title = "";
  }
  for (const tr of table.querySelectorAll<HTMLTableRowElement>("tr[data-place]")) {
    const m = /^(.*)2$/.exec(tr.dataset.place!);
    if (!m) continue;
    const un = table.querySelector<HTMLTableRowElement>(`tr[data-place="${CSS.escape(m[1] + "1")}"]`);
    const c1 = moyennes.get(m[1] + "1"), c2 = moyennes.get(tr.dataset.place!);
    if (un && c1 != null && c2 != null && c2 > c1) {
      tr.classList.add("hierarchie-ko"); un.classList.add("hierarchie-ko");
      tr.querySelector<HTMLTableCellElement>(".moyenne-compo")!.title = `${tr.dataset.place} devant ${m[1]}1 : le n°1 doit avoir la meilleure cote (hiérarchie)`;
    }
  }
}

/** relit la composition saisie dans un éditeur */
function lireComposition(cle: string): Composition {
  const compo: Composition = {};
  for (const s of document.querySelectorAll<HTMLSelectElement>(`[data-compo="${cle}"] select.choix-compo`)) {
    const place = s.dataset.place!, pos = Number(s.dataset.pos);
    (compo[place] ??= [])[pos] = s.value;
  }
  return compo;
}

/** un tournoi par équipes : le format, l'équipe du joueur (et sa composition s'il est capitaine), ou de quoi monter la sienne */
function ligneTournoiEquipes(p: Partie, t: Tournoi): string {
  const { format, equipes } = t.parEquipes!;
  const info = FORMATS_EQUIPE[format];
  const equipe = equipeAuTournoi(p, t.id);
  const ouvert = modifiable(p, t), ouverture = ouvertureInscriptions(t), cloture = clotureInscriptions(t);
  const nom = (id: string) => { const m = p.effectif.find(x => x.id === id); return m ? esc(nomComplet(m.nom)) : "?"; };
  const delai = p.date < ouverture ? `ouvre dans ${joursEntre(p.date, ouverture)} j` : p.date <= cloture ? `⏱ ${joursEntre(p.date, cloture)} j restants` : "inscriptions closes";
  let corps: string;
  if (equipe) {
    corps = equipe.capitaine === "joueur"
      ? `<p>Ton équipe : <b>toi</b> (capitaine) avec ${equipe.coequipiers.map(nom).join(", ")}.</p>`
      : `<p>Équipe de <b>${nom(equipe.capitaine)}</b> (capitaine) avec toi${equipe.coequipiers.filter(id => id !== equipe.capitaine).map(id => `, ${nom(id)}`).join("")}. C'est ${nom(equipe.capitaine)} qui fera la composition.</p>`;
    if (equipe.capitaine === "joueur" && p.date <= t.date) {
      const joueurs = joueursDeLEquipe(p, t.id);
      const compo = equipe.composition ?? composerAuto(format, joueurs);
      corps += `<p class="discret">${equipe.composition ? "Ta composition pour la journée :" : "Composition proposée (la meilleure d'après les cotes), à toi de décider :"} deux matchs par joueur au plus, pas deux fois la même paire.</p>
        ${editeurComposition(info.places, joueurs, compo, t.id)}
        <div class="lt-actions"><button data-action="composer-equipe" data-tournoi="${t.id}">Valider la composition</button></div>`;
    }
    corps += ouvert ? `<div class="lt-actions"><span class="pastille ok">Inscrit</span><button data-action="quitter-equipe" data-tournoi="${t.id}">${equipe.capitaine === "joueur" ? "Retirer l'équipe" : "Quitter l'équipe"}</button></div>` : `<div class="lt-actions"><span class="pastille ok">Inscrit</span></div>`;
  } else if (!ouvert) {
    corps = `<p class="discret">${p.date < ouverture ? `Les inscriptions ouvrent le ${dateCourte(ouverture)}.` : "Inscriptions closes."}</p>`;
  } else {
    const possibles = coequipiersPossibles(p, t);
    const places = info.max - 1, requis = info.min - 1;
    corps = possibles.length
      ? `<p class="discret">Tu es capitaine : choisis ${places === 1 ? "ton coéquipier" : requis === places ? "tes deux coéquipiers" : `de ${requis} à ${places} coéquipiers`} parmi les membres qui veulent bien jouer avec toi (affinité suffisante).</p>
        <div class="ligne-partenaire">${Array.from({ length: places }, (_, k) => `<select class="choix-coequipier" data-tournoi="${t.id}" data-place="${k}">
          <option value="">Coéquipier ${places > 1 ? k + 1 : ""}${k >= requis ? " (facultatif)" : ""}</option>
          ${possibles.map(m => `<option value="${m.id}">${esc(nomComplet(m.nom))} · ${m.genre === "homme" ? "H" : "F"} · ${formatClassementsMembre(m)} · affinité ${Math.round(p.relations[m.id]?.affinite ?? 0)}</option>`).join("")}
        </select>`).join("")}</div>
        <div class="lt-actions"><button data-action="monter-equipe" data-tournoi="${t.id}">Inscrire l'équipe</button></div>`
      : `<p class="discret">Personne au club n'est encore assez proche de toi pour faire équipe ici. Un ami pourra peut-être t'inviter dans la sienne.</p>`;
  }
  return `<div class="ligne-tournoi ${equipe ? "inscrit" : ""}" id="tournoi-${t.id}">
    <div class="lt-nom"><b>${esc(t.nom)}</b> <span class="pastille neutre" title="${esc(info.description)}">Par équipes</span>
      <div><b>${esc(t.ville)}</b> <span class="discret">${t.distance} km</span></div></div>
    <div class="lt-date"><b>${JOURS[jourDe(t.date).getUTCDay()]} ${jourDe(t.date).getUTCDate()} ${MOIS_COURTS[jourDe(t.date).getUTCMonth()]}</b><div class="discret">${delai}</div></div>
    <div class="lt-tableaux">
      <div class="lt-series"><span class="discret">séries</span> ${plageSeries(t)}</div>
      <div>${esc(info.libelle)} · ${esc(info.description)} · ${equipes} équipes, poules puis tableau final</div>
      ${corps}
    </div>
  </div>`;
}

const formatClassementsMembre = (m: MembreClub) => { const c = classementsMembre(m); return `${c.simple}/${c.double}/${c.mixte}`; };

function ligneTournoi(p: Partie, t: Tournoi): string {
  if (t.parEquipes) return ligneTournoiEquipes(p, t);
  const ins = inscriptionA(p, t.id);
  const inscrit = !!ins;
  const ouvertAModif = modifiable(p, t);
  const choix = coches.get(t.id) ?? new Set<Discipline>(ins?.disciplines ?? []);
  const etats = Object.fromEntries(t.disciplines.map(d => [d, etatInscription(p, t, d)])) as Record<Discipline, EtatInscription>;
  const cochable = (d: Discipline) => ouvertAModif && (etats[d] === "ouverte" || etats[d] === "complet" || !!ins?.disciplines.includes(d));
  const accessible = t.disciplines.some(d => etats[d] !== "hors-serie");
  const partenaireDe = (d: Discipline) => partenairesChoisis.get(t.id)?.[d] ?? ins?.partenaires?.[d] ?? AU_CHOIX;
  const modifie = inscrit && (choix.size !== ins!.disciplines.length || [...choix].some(d => !ins!.disciplines.includes(d))
    || [...choix].some(d => d !== "simple" && partenaireDe(d) !== (ins!.partenaires?.[d] ?? AU_CHOIX)));
  const peutAgir = t.disciplines.some(cochable);
  const ouverture = ouvertureInscriptions(t), cloture = clotureInscriptions(t);
  const choixPartenaire = (d: Discipline) => {
    if (d === "simple" || !cochable(d)) {
      const choisi = ins?.partenaires?.[d];
      if (!choisi) return "";
      const nom = choisi !== AU_CHOIX ? nomDuPartenaire(p, choisi) : null;
      return `<span class="partenaire-choisi">avec ${nom ? esc(nomComplet(nom)) : "un partenaire au choix"}</span>`;
    }
    const possibles = partenairesPossibles(p, t, d);
    const actuel = partenaireDe(d);
    return `<select class="choix-partenaire" data-action="partenaire" data-tournoi="${t.id}" data-discipline="${d}" title="Partenaire">
      <option value="${AU_CHOIX}" ${actuel === AU_CHOIX ? "selected" : ""}>Au choix (${Math.round(CHANCE_PARTENAIRE_AU_CHOIX * 100)} % de chances, malus)</option>
      ${possibles.map(m => `<option value="${m.id}" ${actuel === m.id ? "selected" : ""}>${esc(nomComplet(m.nom))} · ${classementsMembre(m)[d]} ${m.cotes[d]} · affinité ${Math.round(p.relations[m.id]?.affinite ?? 0)}</option>`).join("")}
      ${(() => {
        // ceux qui t'apprécient mais ne peuvent pas jouer ce tournoi : visibles, grisés, avec la raison
        const exterieurs = exterieursPossibles(p, t, d);
        const empeches = [...partenairesEmpeches(p, t, d).map(x => ({ nom: x.membre.nom, raison: x.raison })),
          ...exterieursEmpeches(p, t, d).map(x => ({ nom: `${x.partenaire.nom} (${x.partenaire.club})`, raison: x.raison }))];
        return (exterieurs.length ? `<optgroup label="Partenaires d'autres clubs">${exterieurs.map(x =>
          `<option value="${x.id}" ${actuel === x.id ? "selected" : ""}>${esc(nomComplet(x.nom))} (${esc(x.club)}) · ${classementDeCote(x.cotes[d], x.genre, d)} ${x.cotes[d]} · affinité ${Math.round(p.relations[x.id]?.affinite ?? 0)}</option>`).join("")}</optgroup>` : "")
          + (empeches.length ? `<optgroup label="Indisponibles pour ce tournoi">${empeches.map(x => `<option disabled title="${esc(x.raison)}">${esc(nomComplet(x.nom))}</option>`).join("")}</optgroup>` : "");
      })()}
    </select>`;
  };
  const delai = p.date < ouverture ? `ouvre dans ${joursEntre(p.date, ouverture)} j`
    : p.date <= cloture ? (() => { const n = joursEntre(p.date, cloture); return `⏱ ${n} jour${n > 1 ? "s" : ""} restant${n > 1 ? "s" : ""}`; })() : "inscriptions closes";
  const deplacement = estTournoiDuDeplacement(p, t);
  return `<div class="ligne-tournoi ${inscrit ? "inscrit" : ""} ${accessible ? "" : "ferme"} ${deplacement ? "deplacement" : ""}" id="tournoi-${t.id}">
    <div class="lt-nom">
      <b>${esc(t.nom)}</b>${deplacement ? ` <span class="pastille deplacement" title="Le tournoi du week-end déplacement club : tout le GAB y va, avec un gîte. Encouragements et ambiance en prime !">🚐 Déplacement club</span>` : ""}${t.gros ? ` <span class="pastille gros" title="Les tableaux affichent complet avant la clôture">Gros tournoi</span>` : ""}${t.competition === "championnat-departemental" || t.competition === "championnat-regional" ? ` <span class="pastille neutre" title="Tableaux faits au CPPH ; les vainqueurs de la première série sont champions ${t.competition === "championnat-regional" ? "régionaux" : "départementaux"}. Plus de points de classement qu'un tournoi.">🏆 Championnat ${t.competition === "championnat-regional" ? "régional" : "départemental"}</span>` : ""}${t.gab ? ` <span class="pastille gab" title="Organisé par le GAB : tu joues à domicile, devant le public du club">🏠 GAB</span>` : ""}${t.jeunes ? ` <span class="pastille jeunes" title="${esc(LIBELLES_CIRCUIT[t.jeunes])}">${t.jeunes === "autre" ? "Jeunes" : t.jeunes}</span>` : ""}${t.veterans ? ` <span class="pastille neutre" title="Réservé aux vétérans (35 ans et plus)">Vétérans</span>` : ""}${t.ecartMaxPaire != null ? ` <span class="pastille neutre" title="Règlement particulier : en double et en mixte, ${t.ecartMaxPaire} classements d'écart au plus entre les deux partenaires">Paires ±${t.ecartMaxPaire}</span>` : ""}
      <div><b>${esc(t.ville)}</b> <span class="discret">${t.distance} km</span></div>
    </div>
    <div class="lt-date"><b>${datesTournoi(t)}</b><div class="discret">${delai}</div></div>
    <div class="lt-tableaux">
      <div class="lt-series"><span class="discret">séries</span> ${plageSeries(t)}</div>
      ${t.disciplines.map(d => {
        const nb = remplissage(t, d, p.date), cap = t.capacite[d] ?? nb, taux = cap ? nb / cap : 0;
        const tirage = ins?.tirages?.[d];
        const etat = tirage ? `<span class="tirage">${esc(tirage.nom)} · TS ${tirage.teteDeSerie}/${tirage.inscrits}</span>`
          : ins?.disciplines.includes(d) ? badgeStatut(ins, d)
          : LIBELLES_ETAT[etats[d]] ? `<span class="discret">${LIBELLES_ETAT[etats[d]]}</span>` : "";
        // deux tableaux le même jour ne se cumulent pas : l'autre discipline se grise
        const memeJour = !choix.has(d) && [...choix].some(x => x !== d && dateDuTableau(t, x) === dateDuTableau(t, d));
        const ok = cochable(d) && !memeJour;
        return `<label class="lt-discipline ${ok ? "" : "verrou"}" ${memeJour ? `title="Se joue le même jour que ton autre tableau"` : ""}>
          <input type="checkbox" data-action="cocher" data-tournoi="${t.id}" data-discipline="${d}" ${choix.has(d) ? "checked" : ""} ${ok ? "" : "disabled"}>
          <span class="lt-nom-discipline">${NOMS_DISCIPLINES[d]} <span class="jour-tableau">${["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."][jourDe(dateDuTableau(t, d)).getUTCDay()]}</span></span>
          <span class="remplissage ${tonRemplissage(taux)}" title="${nb} inscrits sur ${cap} places"><span style="width:${Math.min(100, taux * 100)}%"></span></span>
          <span class="num lt-compte">${nb}/${cap}</span>
          ${etat}
        </label>${d !== "simple" ? `<div class="ligne-partenaire">${choixPartenaire(d)}</div>` : ""}`;
      }).join("")}
    </div>
    ${(() => {
      const conflits = conflitsInterclubs(p, t);
      if (!conflits.length) return "";
      const texte = conflits.map(c => c.quand === "meme-jour"
        ? `⚠️ Interclubs le même jour que le ${c.disciplines.map(d => NOMS_DISCIPLINES[d]).join(" et le ")} (équipe ${c.rencontre.equipe} ${c.rencontre.domicile ? "contre" : "chez"} ${esc(c.rencontre.adversaire)}) : tu manquerais la rencontre`
        : `Interclubs ${c.quand === "veille" ? "la veille" : "le lendemain"} (équipe ${c.rencontre.equipe}) : grosse charge sur deux jours, attention à la fatigue`).join(" · ");
      return `<div class="lt-conflit">${texte}</div>`;
    })()}
    <div class="lt-actions">
      ${inscrit ? `<span class="pastille ok">Inscrit</span>` : ""}
      ${!ouvertAModif ? "" : inscrit
        ? `${modifie ? `<button data-action="inscrire" data-tournoi="${t.id}" ${choix.size ? "" : "disabled"}>Modifier</button>` : ""}<button data-action="desinscrire" data-tournoi="${t.id}">Se désinscrire</button>`
        : peutAgir ? `<button data-action="inscrire" data-tournoi="${t.id}" ${choix.size ? "" : "disabled"}>S'inscrire</button>` : ""}
    </div>
  </div>`;
}

function tableMatchs(r: ResultatTableau): string {
  return `<table class="matchs">${r.matchs.map(m => `<tr class="${m.victoire ? "v" : "d"}"><td>${esc(m.tour)}</td><td>${esc(m.adversaires)} <span class="discret">${m.cotesAdverses.join("/")}</span></td><td>${m.victoire ? "V" : "D"} ${m.score}</td><td class="discret">${m.chances != null ? `${m.chances} % · ` : ""}forme ${m.forme}</td><td class="num">${signe(m.points)}</td></tr>`).join("")}</table>
  ${r.effets?.length ? `<ul class="effets">${r.effets.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}`;
}

/** les rencontres d'un tournoi par équipes : score de chaque rencontre, puis ses matchs (les tiens en gras) */
function tableRencontres(rs: RencontreAffichee[]): string {
  return rs.map(r => `<div class="rencontre-equipe ${r.victoire ? "gagnee" : "perdue"}">
    <div><b>${esc(r.tour)}</b> contre ${esc(r.adversaire)} : <b>${r.victoire ? "gagnée" : "perdue"} ${r.score[0]}-${r.score[1]}${r.score[0] === r.score[1] ? " aux sets" : ""}</b></div>
    <table class="matchs">${r.matchs.map(m => `<tr class="${m.victoire ? "v" : "d"} ${m.moi ? "moi" : ""}"><td>${esc(m.libelle)}</td><td>${esc(m.nous)}</td><td class="discret">contre ${esc(m.eux)}</td><td>${m.victoire ? "V" : "D"} ${m.score}</td></tr>`).join("")}</table>
  </div>`).join("");
}

/** un tournoi par équipes compte une seule ligne : la première de son groupe, avec les matchs et points de toute la journée */
function regrouperEquipes(resultats: readonly ResultatTableau[]): ResultatTableau[] {
  return resultats.filter(r => !r.groupe || r.rencontres).map(r => {
    if (!r.groupe) return r;
    const g = resultats.filter(x => x.groupe === r.groupe);
    const somme = (f: (x: ResultatTableau) => number) => g.reduce((s, x) => s + f(x), 0);
    return { ...r, points: somme(x => x.points), victoires: somme(x => x.victoires), defaites: somme(x => x.defaites), matchs: g.flatMap(x => x.matchs) };
  });
}

function blocResultats(p: Partie, nombre = 15): string {
  const derniers = regrouperEquipes(p.resultats).slice(-nombre).reverse();
  if (!derniers.length) return `<section class="carte resultats"><h2>Derniers résultats</h2><p class="discret">Pas encore de tournoi joué.</p></section>`;
  return `<section class="carte resultats">
    <h2>Derniers résultats</h2>
    <div class="entete-resultats tous"><span>Date</span><span>Événement</span><span>Tableau</span><span>Résultat</span><span class="num">Points</span></div>
    ${derniers.map(r => `<details class="ligne-resultat tous">
      <summary><span>${dateCourte(r.date)}</span><span class="ellipse" title="${esc(r.tournoi)}">${esc(r.tournoi)}</span><span>${esc(r.tableau)}</span><span>${stadeLisible(r.stade)}${r.titre ? ` <span class="pastille titre" title="${esc(r.titre)}">🏆</span>` : ""}</span><span class="num ${r.points >= 0 ? "plus" : "moins"}">${signe(r.points)}</span></summary>
      ${r.rencontres ? tableRencontres(r.rencontres) : `${r.interclubs ? "" : `<div class="discret">Tête de série n°${r.teteDeSerie} sur ${r.inscrits} · tableau ${r.numeroTableau} sur ${r.nombreTableaux}</div>`}
      ${tableMatchs(r)}`}
    </details>`).join("")}
  </section>`;
}

type Niveau = "N" | "R" | "D" | "P" | "NC";
const NIVEAUX: Niveau[] = ["N", "R", "D", "P", "NC"];
const niveauDe = (c: Classement): Niveau => (c === "NC" ? "NC" : (c[0] as Niveau));

interface Filtres {
  disciplines: Set<Discipline>;
  niveaux: Set<Niveau> | null;  // null : les niveaux du joueur
  ouvert: boolean;
  bientot: boolean;
  places: boolean;
  inscrits: boolean;
  rayon: number;
  mois: string;
  ville: string | null;
  recherche: string;
}
let affichageTournois: "detail" | "tableau" = "detail";
/** la liste des tournois s'affiche par paquets : une page légère, même sur téléphone */
const PAS_TOURNOIS = 20;
let limiteTournois = PAS_TOURNOIS;
/** tournoi déplié dans l'affichage en tableau */
let tournoiDeplie: string | null = null;
const filtres: Filtres = {
  disciplines: new Set(DISCIPLINES), niveaux: null, ouvert: true, bientot: true, places: false, inscrits: false, rayon: 100, mois: "", ville: null, recherche: "",
};

function niveauxActifs(p: Partie): Set<Niveau> {
  return filtres.niveaux ?? new Set(DISCIPLINES.map(d => niveauDe(p.classements[d])));
}

function tournoisFiltres(p: Partie): Tournoi[] {
  const niveaux = niveauxActifs(p);
  return tournoisAVenir(p).filter(t => {
    if (filtres.inscrits) return !!inscriptionA(p, t.id) || !!equipeAuTournoi(p, t.id);
    // un tournoi par équipes n'a pas de tableau individuel : il reste visible (filtre de disciplines sans objet)
    if (!t.parEquipes && !t.disciplines.some(d => filtres.disciplines.has(d))) return false;
    if (!t.series.some(c => niveaux.has(niveauDe(c)))) return false;
    // par défaut (niveaux non choisis), seulement les tournois où une de tes disciplines est dans les séries
    if (!filtres.niveaux && !t.parEquipes && !t.disciplines.some(d => etatInscription(p, t, d) !== "hors-serie")) return false;
    if (t.distance > filtres.rayon) return false;
    if (filtres.mois && t.date.slice(0, 7) !== filtres.mois) return false;
    if (filtres.ville && t.ville !== filtres.ville) return false;
    if (filtres.recherche) {
      const sansAccent = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (!sansAccent(`${t.nom} ${t.ville}`).includes(sansAccent(filtres.recherche))) return false;
    }
    const ouvertAuj = p.date >= ouvertureInscriptions(t) && p.date <= clotureInscriptions(t);
    const bientot = p.date < ouvertureInscriptions(t);
    if ((filtres.ouvert || filtres.bientot) && !((filtres.ouvert && ouvertAuj) || (filtres.bientot && bientot)) && !inscriptionA(p, t.id) && !equipeAuTournoi(p, t.id)) return false;
    if (filtres.places && !t.parEquipes && !t.disciplines.some(d => remplissage(t, d, p.date) < (t.capacite[d] ?? 0))) return false;
    return true;
  });
}

const interrupteur = (action: string, actif: boolean, libelle: string, valeur = "") =>
  `<label class="interrupteur"><input type="checkbox" data-action="${action}" ${valeur ? `data-valeur="${valeur}"` : ""} ${actif ? "checked" : ""}><span class="glissiere"></span>${libelle}</label>`;

function barreFiltres(p: Partie): string {
  const niveaux = niveauxActifs(p);
  const moisSaison: string[] = [];
  for (let m = debutDe(p).slice(0, 7); m <= finDe(p).slice(0, 7);) {
    moisSaison.push(m);
    const [a, mm] = m.split("-").map(Number);
    m = mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, "0")}`;
  }
  return `<section class="carte filtres">
    <div class="groupe-filtres"><span class="etiquette-filtre">Disciplines</span>
      ${DISCIPLINES.map(d => interrupteur("f-discipline", filtres.disciplines.has(d), NOMS_DISCIPLINES[d], d)).join("")}</div>
    <div class="groupe-filtres"><span class="etiquette-filtre">Classements</span>
      ${NIVEAUX.map(n => interrupteur("f-niveau", niveaux.has(n), n, n)).join("")}</div>
    <div class="groupe-filtres"><span class="etiquette-filtre">Disponibilité</span>
      ${interrupteur("f-ouvert", filtres.ouvert, "Ouvert aux inscriptions")}
      ${interrupteur("f-bientot", filtres.bientot, "Prochainement ouvert")}
      ${interrupteur("f-places", filtres.places, "Places disponibles")}
      ${interrupteur("f-inscrits", filtres.inscrits, "Mes inscriptions")}</div>
    <div class="groupe-filtres"><span class="etiquette-filtre">Rechercher</span>
      <input type="search" id="recherche-tournoi" data-action="f-recherche" placeholder="tournoi, ville…" value="${esc(filtres.recherche)}"></div>
    <div class="groupe-filtres"><span class="etiquette-filtre">Où, quand</span>
      <label>Rayon <select data-action="f-rayon">${[25, 50, 100, 150, 250, 2000].map(r => `<option value="${r}" ${filtres.rayon === r ? "selected" : ""}>${r === 2000 ? "toute la France" : `${r} km`}</option>`).join("")}</select></label>
      <label>Mois <select data-action="f-mois"><option value="">toute la saison</option>${moisSaison.map(m => `<option value="${m}" ${filtres.mois === m ? "selected" : ""}>${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</option>`).join("")}</select></label>
      ${filtres.ville ? `<button class="lien-bouton" data-action="f-ville" data-ville="">${esc(filtres.ville)} ✕</button>` : ""}
      <button class="lien-bouton" data-action="f-defaut">Filtres par défaut</button></div>
  </section>`;
}

/** carte schématique : les villes des tournois filtrés autour de Grenoble, et le rayon de recherche */
function carteTournois(p: Partie, tournois: Tournoi[]): string {
  const taille = 340, centre = taille / 2;
  // échelle radiale en racine carrée : les directions sont justes, les villes proches de Grenoble s'écartent
  const projeter = (lat: number, lon: number) => {
    const x = (lon - GRENOBLE.lon) * 111.32 * Math.cos((GRENOBLE.lat * Math.PI) / 180);
    const y = (lat - GRENOBLE.lat) * 110.57;
    const d = Math.hypot(x, y);
    if (d === 0) return [centre, centre];
    const r = (centre - 18) * Math.sqrt(Math.min(d, filtres.rayon) / filtres.rayon);
    return [centre + (x / d) * r, centre - (y / d) * r];
  };
  const parVille = new Map<string, Tournoi[]>();
  for (const t of tournois) parVille.set(t.ville, [...(parVille.get(t.ville) ?? []), t]);
  const points = [...parVille.entries()].map(([ville, ts]) => {
    // coordonnées du tournoi (tournois réels hors de la liste des villes), sinon celles de la ville connue
    const v = ts[0].lat != null && ts[0].lon != null ? { lat: ts[0].lat, lon: ts[0].lon } : VILLES.find(x => x.nom === ville);
    if (!v) return "";
    const [x, y] = projeter(v.lat, v.lon);
    const inscrit = ts.some(t => inscriptionA(p, t.id));
    const ouvert = ts.some(t => p.date >= ouvertureInscriptions(t) && p.date <= clotureInscriptions(t));
    return `<g class="point ${inscrit ? "inscrit" : ouvert ? "ouvert" : ""} ${filtres.ville === ville ? "choisi" : ""}" data-action="f-ville" data-ville="${esc(ville)}" tabindex="0" role="button">
      <title>${esc(ville)} : ${ts.length} tournoi${ts.length > 1 ? "s" : ""}</title>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(7 + Math.min(ts.length, 6) * 1.5).toFixed(1)}"></circle>
      <text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}">${ts.length}</text>
    </g>`;
  }).join("");
  return `<section class="carte carte-tournois">
    <svg viewBox="0 0 ${taille} ${taille}" role="img" aria-label="Carte des tournois autour de Grenoble">
      <circle class="rayon" cx="${centre}" cy="${centre}" r="${centre - 18}"></circle>
      ${points}
      <g class="grenoble"><circle cx="${centre}" cy="${centre}" r="4"></circle><text x="${centre + 7}" y="${centre - 8}">Grenoble</text></g>
    </svg>
    <p class="legende"><span><span class="pastille-carte inscrit"></span> inscrit</span><span><span class="pastille-carte ouvert"></span> inscriptions ouvertes</span><span><span class="pastille-carte"></span> autres</span></p>
    <p class="discret">Rayon ${filtres.rayon} km, distances resserrées près de Grenoble. Clique une ville pour n'afficher que ses tournois.</p>
  </section>`;
}

/** mes inscriptions à venir : statut d'envoi, validation, tirage */
function blocMesInscriptions(p: Partie): string {
  const aVenir = p.inscriptions
    .map(ins => ({ ins, t: tournoiDe(p, ins.tournoiId)! }))
    .filter(x => x.t.date >= plusJours(p.date, -1))
    .sort((a, b) => a.t.date.localeCompare(b.t.date));
  const equipes = equipesAVenir(p);
  return `<section class="carte mes-inscriptions">
    <h2>Mes prochains tournois</h2>
    ${aVenir.length ? `<table class="table-tournois">
      <tr><th>Nom du tournoi</th><th>Date</th><th>Statut inscription</th><th>Validation</th><th>Tirage</th></tr>
      ${aVenir.map(({ ins, t }) => `<tr>
        <td><a href="#tournoi-${t.id}" class="lien-tournoi" data-action="voir-tournoi" data-tournoi="${t.id}">${esc(libelleTournoi(t))}</a></td>
        <td>${datesTournoi(t)}</td>
        <td>${ins.envoyee ? `Inscription envoyée le ${dateJJMM(ins.envoyee)}` : ""}</td>
        <td>${ins.disciplines.map(d => {
          const choisi = ins.partenaires?.[d];
          const nom = choisi && choisi !== AU_CHOIX ? nomDuPartenaire(p, choisi) : null;
          return `<div class="statut-discipline">${NOMS_DISCIPLINES[d]} ${badgeStatut(ins, d)}${choisi ? ` <span class="discret">avec ${nom ? esc(nomComplet(nom)) : "partenaire au choix"}</span>` : ""}</div>`;
        }).join("")}</td>
        <td>${ins.disciplines.map(d => ins.tirages?.[d] ? `<div>${esc(ins.tirages[d]!.nom)}, TS ${ins.tirages[d]!.teteDeSerie}/${ins.tirages[d]!.inscrits}</div>` : "").join("") || `<span class="discret">la semaine du tournoi</span>`}</td>
      </tr>`).join("")}
    </table>` : ""}
    ${equipes.length ? `<table class="table-tournois"><tr><th>Tournoi par équipes</th><th>Date</th><th>Équipe</th></tr>
      ${equipes.map(({ t, texte }) => `<tr><td><a href="#tournoi-${t.id}" class="lien-tournoi" data-action="voir-tournoi" data-tournoi="${t.id}">${esc(libelleTournoi(t))}</a></td><td>${datesTournoi(t)}</td><td>${texte}</td></tr>`).join("")}
    </table>` : ""}
    ${aVenir.length || equipes.length ? "" : `<p class="discret">Aucune inscription à venir.</p>`}
  </section>`;
}

/** affichage compact, une ligne par tournoi ; un clic déplie le détail et l'inscription */
function tableauTournois(p: Partie, tournois: Tournoi[]): string {
  const badgeLimite = (t: Tournoi) => {
    const cloture = clotureInscriptions(t);
    if (p.date < ouvertureInscriptions(t)) return `<span class="badge-statut neutre">ouvre le ${dateCourte(ouvertureInscriptions(t))}</span>`;
    const reste = joursEntre(p.date, cloture);
    return `<span class="badge-statut ${reste < 0 ? "ko" : reste <= 7 ? "presque" : "ok"}">${dateCourte(cloture)}</span>`;
  };
  const badgeInscrits = (t: Tournoi) => {
    const nb = t.disciplines.reduce((a, d) => a + remplissage(t, d, p.date), 0);
    const cap = t.disciplines.reduce((a, d) => a + (t.capacite[d] ?? 0), 0);
    return `<span class="badge-statut ${nb >= cap ? "ko" : nb >= 0.8 * cap ? "presque" : "ok"}">${nb}/${cap}</span>`;
  };
  return `<table class="table-tournois">
    <tr><th>Nom du tournoi</th><th>Date</th><th>Séries</th><th>Tableaux</th><th>Date limite d'envoi</th><th class="num">Joueurs du club</th><th class="num">Joueurs inscrits</th></tr>
    ${tournois.map(t => `<tr class="ligne-cliquable ${inscriptionA(p, t.id) ? "inscrit" : ""}" data-action="deplier" data-tournoi="${t.id}" tabindex="0" role="button" aria-expanded="${tournoiDeplie === t.id}">
      <td><b>${esc(t.nom)}</b> <span class="discret">· ${esc(t.ville)}, ${t.distance} km</span>${inscriptionA(p, t.id) ? ` <span class="pastille ok">Inscrit</span>` : ""}</td>
      <td class="nowrap">${datesTournoi(t)}</td><td class="nowrap">${plageSeries(t)}</td><td class="nowrap">${t.disciplines.map(d => NOMS_DISCIPLINES[d][0]).join(" ")}</td><td class="nowrap">${badgeLimite(t)}</td>
      <td class="num">${t.joueursClub}</td><td class="num">${badgeInscrits(t)}</td>
    </tr>${tournoiDeplie === t.id ? `<tr class="detail-tournoi"><td colspan="7">${ligneTournoi(p, t)}</td></tr>` : ""}`).join("")}
  </table>`;
}

function ongletTournois(p: Partie): string {
  const tournois = tournoisFiltres(p);
  const aVenir = p.inscriptions.filter(i => (tournoiDe(p, i.tournoiId)?.date ?? "") >= p.date).length;
  return `${blocMesInscriptions(p)}
  ${barreFiltres(p)}
  <div class="grille-tournois">
    <div class="colonne-carte">
      ${carteTournois(p, tournois)}
    </div>
    <section class="carte liste-tournois">
      <div class="barre-outils"><h2>Votre recherche</h2>
        <div class="onglets-discipline">${(["detail", "tableau"] as const).map(a => `<button class="${affichageTournois === a ? "actif" : ""}" data-action="affichage" data-affichage="${a}">${a === "detail" ? "Détaillé" : "Tableau"}</button>`).join("")}</div>
        <span class="discret">${tournois.length} tournoi${tournois.length > 1 ? "s" : ""} · ${aVenir} inscription${aVenir > 1 ? "s" : ""} à venir</span></div>
      <details class="aide"><summary>Comment marchent les inscriptions ?</summary><p class="discret">Inscriptions 3 mois avant, clôture 10 jours avant ; les gros tournois affichent complet plus tôt (liste d'attente possible, tranchée à la clôture). L'organisateur valide les inscriptions sous quelques jours. Un tableau par jour : avec les trois disciplines, simple ou mixte le samedi et double le dimanche ; avec double et mixte, double le samedi et mixte le dimanche. Le tirage, la semaine du tournoi, range les inscrits par cote en tableaux de niveau.</p></details>
      ${!tournois.length ? `<p class="discret">Aucun tournoi ne correspond à ces filtres.</p>` : affichageTournois === "tableau" ? tableauTournois(p, tournois.slice(0, limiteTournois)) : tournois.slice(0, limiteTournois).map(t => ligneTournoi(p, t)).join("")}
      ${tournois.length > limiteTournois ? `<div class="boutons plus-tournois"><button data-action="plus-tournois">Afficher ${Math.min(PAS_TOURNOIS, tournois.length - limiteTournois)} tournois de plus</button> <span class="discret">${limiteTournois} sur ${tournois.length}</span></div>` : ""}
    </section>
  </div>
  ${blocResultats(p)}`;
}

// ---------------------------------------------------------------- onglet Club

interface LigneJoueurClub { id: string; nom: string; genre: Genre; categorie: string; jeune: boolean; cotes: Record<Discipline, number>; equipe: number | null; moi: boolean }

function joueursDuClub(p: Partie): LigneJoueurClub[] {
  const moi: LigneJoueurClub = { id: "moi", nom: p.joueur.nom, genre: p.joueur.genre, categorie: "Senior", jeune: false, cotes: p.cotes, equipe: p.equipe, moi: true };
  return [moi, ...p.effectif.map(m => ({ ...m, moi: false }))];
}

/** petit disque d'affinité : il se remplit et passe du rouge au vert ; la valeur est au survol */
function jaugeAffinite(a: number): string {
  const v = Math.max(0, Math.min(100, a));
  const teinte = Math.round(1.2 * v);  // 0 = rouge, 120 = vert
  return `<span class="disque-affinite ${v >= SEUIL_PARTENAIRE ? "partenaire" : ""}" role="img" aria-label="Affinité ${Math.round(v)} sur 100"
    title="Affinité ${Math.round(v)} / 100${v >= SEUIL_PARTENAIRE ? " · prêt à jouer avec toi" : ` · partenaire possible dès ${SEUIL_PARTENAIRE}`}"
    style="--remplissage:${v}%;--teinte:${teinte}"></span>`;
}

/** relations : les membres que le joueur connaît, avec qui il peut jouer */
function ongletRelationsClub(p: Partie): string {
  const connus = p.effectif
    .filter(m => (p.relations?.[m.id]?.affinite ?? 0) > 0 || (p.relations?.[m.id]?.matchs ?? 0) > 0)
    .sort((a, b) => (p.relations[b.id]?.affinite ?? 0) - (p.relations[a.id]?.affinite ?? 0));
  const partants = connus.filter(m => (p.relations[m.id]?.affinite ?? 0) >= SEUIL_PARTENAIRE).length;
  return `<section class="carte">
    <div class="barre-outils"><h2>Mes relations au club</h2><span class="discret">${connus.length} membres côtoyés · ${partants} prêt${partants > 1 ? "s" : ""} à jouer avec toi</span></div>
    <details class="aide"><summary>Comment naissent les affinités ?</summary><p class="discret">À chaque séance, tu joues avec quelques membres présents et l'affinité monte (plus vite avec ceux de ton niveau, et entre jeunes ou entre adultes) ; elle s'estompe un peu chaque semaine. Une relation se construit de plus en plus lentement : les séances seules ne mènent pas bien au-delà de 60 ; pour aller plus loin, il faut des sorties et des tournois réussis ensemble. Dès ${SEUIL_PARTENAIRE}, un membre de ton niveau accepte de jouer en double ou en mixte avec toi ; un membre plus fort exige davantage (1 point d'affinité par ${ECART_PAR_POINT_EXIGE} points de cote d'écart), et bien plus fort, il préfère un partenaire de son niveau. En tournoi, les victoires rapprochent (un titre beaucoup), les défaites éloignent, et une série de défaites de plus en plus. Synergie de la paire : de ${synergie(0)} à +${synergie(100)} points de cote selon l'affinité ; un partenaire trouvé au choix : ${SYNERGIE_AU_CHOIX}. S'y ajoute la complémentarité des styles de jeu (de −20 à +40) : un attaquant et un joueur de filet se complètent, deux défenseurs se gênent.</p></details>
    ${connus.length ? `<table class="table-tournois table-club">
      <tr><th>Membre</th>${DISCIPLINES.map(d => `<th>${NOMS_DISCIPLINES[d]}</th>`).join("")}<th>Créneaux</th><th>Affinité</th><th class="num">Séances</th><th class="num">Matchs ensemble</th><th>Style</th><th class="num" title="Synergie de la paire : affinité + complémentarité des styles">Synergie</th></tr>
      ${connus.map(m => {
        const r = p.relations[m.id], cl = classementsMembre(m);
        return `<tr class="${r.affinite >= SEUIL_PARTENAIRE ? "partant" : ""}">
          <td><b>${esc(nomComplet(m.nom))}</b> <span class="discret">${m.genre === "homme" ? "H" : "F"}${m.equipe ? ` · équipe ${m.equipe}` : ""}</span>${r.affinite >= SEUIL_PARTENAIRE ? ` <span class="pastille ok">Partant</span>` : ""}${(r.serieDefaites ?? 0) >= 2 ? ` <span class="pastille ko" title="Défaites consécutives ensemble">${r.serieDefaites} défaites de suite</span>` : ""}</td>
          ${DISCIPLINES.map(d => `<td><span class="badge-classement niveau-${niveauClassement(cl[d])}">${cl[d]}</span> <span class="discret num">${m.cotes[d]}</span></td>`).join("")}
          <td class="petit">${(m.creneaux ?? []).map(libelleCreneau).join(", ")}</td>
          <td>${jaugeAffinite(r.affinite)}</td><td class="num">${r.seances}</td><td class="num">${r.matchs}</td>
          <td class="petit">${STYLES[styleDeNom(m.nom)].nom}</td>
          <td class="num" title="${esc(`Affinité ${signe(synergie(r.affinite))} · styles ${signe(complementariteAvec(p, m.nom))}`)}">${signe(synergie(r.affinite) + complementariteAvec(p, m.nom))}</td>
        </tr>`;
      }).join("")}
    </table>` : `<p class="discret">Tu ne connais encore personne : va aux entraînements du club et au jeu libre du midi pour te faire des partenaires.</p>`}
  </section>`;
}

function ongletJoueursClub(p: Partie): string {
  const f = filtresClub;
  const sansAccent = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const liste = joueursDuClub(p)
    .filter(j => f.genre === "tous" || j.genre === f.genre)
    .filter(j => f.categorie === "tous" || (f.categorie === "jeunes") === j.jeune)
    .sort((a, b) => b.cotes[f.tri] - a.cotes[f.tri]);
  const filtres = f.recherche ? liste.filter(j => sansAccent(j.nom).includes(sansAccent(f.recherche))) : liste;
  const visibles = filtres.slice(0, f.limite);
  const rangMoi = liste.findIndex(j => j.moi) + 1;
  const choix = <T extends string>(action: string, actuel: T, options: [T, string][]) =>
    `<div class="onglets-discipline">${options.map(([v, l]) => `<button class="${v === actuel ? "actif" : ""}" data-action="${action}" data-valeur="${v}">${l}</button>`).join("")}</div>`;
  return `<section class="carte">
    <div class="barre-outils">
      <h2>Les joueurs du club · Grenoble Alpes Badminton</h2>
      <span class="discret">${liste.length} licenciés${rangMoi ? ` · tu es ${rangMoi}e en ${NOMS_DISCIPLINES[f.tri].toLowerCase()}` : ""}</span>
    </div>
    <div class="filtres-club">
      ${choix("club-genre", f.genre, [["tous", "Tous"], ["homme", "Hommes"], ["femme", "Femmes"]])}
      ${choix("club-categorie", f.categorie, [["tous", "Toutes catégories"], ["adultes", "Adultes"], ["jeunes", "Jeunes"]])}
      <span class="discret">Trier par</span>${choix("club-tri", f.tri, DISCIPLINES.map(d => [d, NOMS_DISCIPLINES[d]] as [Discipline, string]))}
      <input type="search" id="recherche-joueur" data-action="club-recherche" placeholder="nom…" value="${esc(f.recherche)}">
    </div>
    <table class="table-tournois table-club">
      <tr><th class="num">Rang</th><th>Joueur</th><th>Catégorie</th>${DISCIPLINES.map(d => `<th class="${d === f.tri ? "trie" : ""}">${NOMS_DISCIPLINES[d]}</th>`).join("")}<th>Équipe</th><th>Créneaux</th><th>Affinité</th></tr>
      ${visibles.map(j => {
        const cl = classementsMembre(j);
        return `<tr class="${j.moi ? "moi" : ""}">
          <td class="num">${liste.indexOf(j) + 1}</td>
          <td>${j.moi ? `<span class="pastille-moi"></span>` : ""}<b>${esc(nomComplet(j.nom))}</b> <span class="discret">${j.genre === "homme" ? "H" : "F"}</span>${(() => {
            const b = j.moi ? null : blessureDuMembre(p, j.id, p.date);
            return b ? ` <span class="etat-blesse" title="${esc(b.nom)}">🩹 retour vers le ${jourMois(b.estimation[1])}</span>` : "";
          })()}</td>
          <td>${esc(j.categorie)}</td>
          ${DISCIPLINES.map(d => `<td><span class="badge-classement niveau-${niveauClassement(cl[d])}">${cl[d]}</span> <span class="num discret">${j.cotes[d]}</span></td>`).join("")}
          <td>${j.equipe ? `<button class="lien-bouton" data-action="voir-equipe" data-equipe="${j.equipe}">Équipe ${j.equipe}</button>` : `<span class="discret">–</span>`}</td>
          <td class="petit">${j.moi ? "" : (p.effectif.find(m => m.id === j.id)?.creneaux ?? []).map(libelleCreneau).join(", ")}</td>
          <td>${j.moi ? "" : jaugeAffinite(p.relations?.[j.id]?.affinite ?? 0)}</td>
        </tr>`;
      }).join("")}
    </table>
    ${filtres.length > visibles.length ? `<button class="lien-bouton" data-action="club-plus">Afficher plus (${filtres.length - visibles.length} restants)</button>` : ""}
    <p class="discret">Effectif réel du club (données publiques myffbad) ; les membres au profil privé gardent un nom fictif.</p>
  </section>`;
}

/** les autres poules de la division de l'équipe, au même stade de la saison (ligue simulée) */
function carteAutresPoules(p: Partie, equipe: number): string {
  const a = autresPoules(p, equipe);
  if (!a) return "";
  const nom = (e: { nom: string; numero?: number }) => (e.numero && e.numero > 1 ? `${e.nom} ${e.numero}` : e.nom);
  return `<section class="carte autres-poules">
    <h2>Les autres poules de ${esc(a.division)}</h2>
    <div class="grille-poules">${a.poules.map((poule, k) => `<table class="table-tournois classement-ic compact">
      <tr><th class="num">#</th><th>Poule ${k + 1}</th><th class="num">J</th><th class="num">V</th><th class="num">D</th></tr>
      ${poule.map((l, i) => `<tr><td class="num">${i + 1}</td><td>${esc(nom(l.equipe))}</td><td class="num">${l.joues}</td><td class="num">${l.victoires}</td><td class="num">${l.defaites}</td></tr>`).join("")}
    </table>`).join("")}</div>
    <p class="discret">Classements au même stade de la saison que ta poule, simulés d'après la force des équipes (avec les vrais résultats quand on les connaît). Ils décident des adversaires de barrage et des montées et descentes.</p>
  </section>`;
}

function ongletInterclubsClub(p: Partie): string {
  // une partie commencée avant le départemental n'a que six équipes jusqu'à la rentrée suivante
  const poule = p.interclubs.poules.find(x => x.equipeGab === equipeIC) ?? p.interclubs.poules[0];
  equipeIC = poule.equipeGab;
  const gab = poule.equipes.find(e => e.gab != null)!;
  const classement = classementPouleIC(poule);
  const rangGab = classement.findIndex(l => l.equipe.id === gab.id) + 1;
  const rencontres = poule.rencontres.filter(r => r.domicile === gab.id || r.exterieur === gab.id);
  // matchs joués et gagnés par joueur ayant joué pour l'équipe (titulaires, dépanneurs et renforts)
  const bilan = new Map<string, { j: number; v: number }>();
  for (const r of rencontres.filter(x => x.matchs)) {
    const k = r.domicile === gab.id ? 0 : 1;
    for (const m of r.matchs!) for (const id of m.joueurs[k]) {
      const b = bilan.get(id) ?? { j: 0, v: 0 };
      b.j++; if (m.vainqueur === k) b.v++;
      bilan.set(id, b);
    }
  }
  // l'effectif : les membres de l'équipe, puis tous ceux d'autres équipes qui y ont joué cette saison
  const membres = [...p.effectif.filter(m => m.equipe === equipeIC), ...p.effectif.filter(m => m.equipe !== equipeIC && bilan.has(m.id))];
  const moiDedans = p.equipe === equipeIC || bilan.has("joueur");
  const scoreGab = (r: (typeof rencontres)[number]) => (r.domicile === gab.id ? r.score! : [r.score![1], r.score![0]]);
  return `<div class="selecteur-equipes">${p.interclubs.poules.map(po => `<button class="${po.equipeGab === equipeIC ? "actif" : ""}" data-action="voir-equipe" data-equipe="${po.equipeGab}">Équipe ${po.equipeGab}<span>${esc(po.division)}</span></button>`).join("")}</div>
  <div class="grille-club">
    <div>
      <section class="carte">
        <h2>${esc(poule.libelle)}</h2>
        <div class="discret">${phaseIC(poule, gab.id)}Grenoble Alpes Badminton ${equipeIC} · ${rangGab}e sur ${classement.length}</div>
        <table class="table-tournois classement-ic">
          <tr><th class="num">#</th><th>Équipe</th><th class="num">J</th><th class="num">V</th><th class="num">N</th><th class="num">D</th><th class="num">Matchs</th><th class="num">Pts</th></tr>
          ${classement.map((l, i) => `<tr class="${l.equipe.gab != null ? "moi" : ""}"><td class="num">${i + 1}</td><td>${esc(l.equipe.nom)} <span class="discret">${esc(l.equipe.sigle)}</span></td>
            <td class="num">${l.joues}</td><td class="num">${l.victoires}</td><td class="num">${l.nuls}</td><td class="num">${l.defaites}</td>
            <td class="num">${l.matchsGagnes}-${l.matchsPerdus}</td><td class="num"><b>${l.points}</b></td></tr>`).join("")}
        </table>
        <p class="discret">${baremeIC(poule.division)}</p>
        ${poule.barrage ? `<p><b>Barrages de mai</b> : ${esc(issueBarrage(poule))}</p>` : ""}
        ${poule.finale?.issue && poule.finale.issue !== "non qualifié" ? `<p><b>Phase finale du Top 12</b> : ${poule.finale.issue === "champion" ? "champion de France !" : poule.finale.issue}.</p>` : ""}
      </section>
      ${carteAutresPoules(p, equipeIC)}
      ${p.capitanat === equipeIC ? carteCompositionCapitaine(p) : ""}
      <section class="carte">
        <h2>Effectif de l'équipe ${equipeIC}</h2>
        <table class="table-tournois">
          <tr><th>Joueur</th>${DISCIPLINES.map(d => `<th>${NOMS_DISCIPLINES[d]}</th>`).join("")}<th class="num">Matchs</th></tr>
          ${membres.sort((a, b) => Number(a.equipe !== equipeIC) - Number(b.equipe !== equipeIC) || (a.genre === b.genre ? 0 : a.genre === "homme" ? -1 : 1)).map(m => {
            const cl = classementsMembre(m), b = bilan.get(m.id);
            return `<tr><td><b>${esc(nomComplet(m.nom))}</b> <span class="discret">${m.genre === "homme" ? "H" : "F"}${m.equipe !== equipeIC ? ` · ${m.equipe ? `équipe ${m.equipe}` : "sans équipe"}, en renfort` : ""}</span></td>
              ${DISCIPLINES.map(d => `<td><span class="badge-classement niveau-${niveauClassement(cl[d])}">${cl[d]}</span> <span class="discret num">${m.cotes[d]}</span></td>`).join("")}
              <td class="num">${b ? `${b.v} V / ${b.j - b.v} D` : "–"}</td></tr>`;
          }).join("")}
          ${moiDedans ? (() => {
            const b = bilan.get("joueur");
            return `<tr class="moi"><td><b>${esc(p.joueur.nom)}</b> <span class="discret">${p.joueur.genre === "homme" ? "H" : "F"} · toi${p.equipe !== equipeIC ? `, ${p.equipe ? `équipe ${p.equipe} aujourd'hui` : "en renfort"}` : ""}</span></td>
              ${DISCIPLINES.map(d => `<td><span class="badge-classement niveau-${niveauClassement(p.classements[d])}">${p.classements[d]}</span> <span class="discret num">${p.cotes[d]}</span></td>`).join("")}
              <td class="num">${b ? `${b.v} V / ${b.j - b.v} D` : "–"}</td></tr>`;
          })() : ""}
        </table>
        ${p.equipe === equipeIC ? `<p>Tu fais partie de cette équipe : le capitaine compose pour gagner chaque rencontre, et fait tourner ceux qui ont peu joué.</p>` : ""}
      </section>
    </div>
    <section class="carte">
      <h2>Rencontres de l'équipe ${equipeIC}</h2>
      ${rencontres.map(r => {
        const ouverte = rencontreOuverte === r.id && r.matchs;
        const [pour, contre] = r.jouee ? scoreGab(r) : [0, 0];
        const issue = !r.jouee ? "" : pour > contre ? "gagne" : pour === contre ? "nul" : "perdu";
        return `<div class="rencontre ${issue}">
          <div class="ligne-rencontre ${r.jouee ? "cliquable" : ""}" ${r.jouee ? `data-action="voir-rencontre" data-rencontre="${r.id}" role="button" tabindex="0" aria-expanded="${!!ouverte}"` : ""}>
            <span class="discret">${r.phase === "barrage" ? "Barrage" : r.phase === "finale" ? "Finale" : `J${r.journee}`} · ${dateCourte(r.date)}</span>
            <span class="${r.domicile === gab.id ? "moi" : ""}">${esc(nomEquipe(poule, r.domicile))}</span>
            <span class="score-rencontre">${r.jouee ? `${r.score![0]} - ${r.score![1]}` : "à jouer"}</span>
            <span class="${r.exterieur === gab.id ? "moi" : ""}">${esc(nomEquipe(poule, r.exterieur))}</span>
          </div>
          ${r.libelle ? `<div class="discret">${esc(r.libelle)}</div>` : ""}
          ${ouverte ? detailRencontre(poule, r) : ""}
        </div>`;
      }).join("")}
    </section>
  </div>`;
}

/** capitaine : la composition de la prochaine rencontre de son équipe */
function carteCompositionCapitaine(p: Partie): string {
  const prochaine = prochaineRencontreCapitaine(p);
  if (!prochaine) return `<section class="carte"><h2>Capitaine de l'équipe ${p.capitanat}</h2><p class="discret">Plus de rencontre à composer cette saison.</p></section>`;
  const { poule, rencontre: r } = prochaine;
  const candidats = candidatsIC(p, r.id);
  const compo = compositionProposeeIC(p, r.id);
  const adversaire = nomEquipe(poule, r.domicile === `gab-${p.capitanat}` ? r.exterieur : r.domicile);
  const fixee = !!p.compositionsIC?.[r.id];
  return `<section class="carte">
    <h2>Capitaine · composition ${r.phase === "barrage" ? "du barrage" : `de la J${r.journee}`}</h2>
    <div class="discret">${dateCourte(r.date)} · ${r.domicile === `gab-${p.capitanat}` ? "contre" : "chez"} ${esc(adversaire)}${r.libelle ? ` · ${esc(r.libelle)}` : ""}</div>
    <p class="discret">${fixee ? "Ta composition est enregistrée." : "Composition proposée d'après les cotes : à toi de décider."} Deux matchs au plus par joueur, jamais deux dans la même discipline, le n°1 devant le n°2 ; un match laissé vide est perdu par forfait. Seuls les présents (ni blessés ni absents) sont proposés.</p>
    ${editeurComposition(placesIC(poule.codes ?? CODES_IC), candidats, compo as Composition, `ic-${r.id}`)}
    <div class="lt-actions"><button data-action="composer-ic" data-rencontre="${r.id}">Valider la composition</button></div>
  </section>`;
}

/** capitaine, la veille d'une compétition : la composition à valider avant de continuer */
function carteCompositionObligatoire(p: Partie): string {
  const a = compositionAFaire(p);
  if (!a) return "";
  const quand = (date: string) => (date === p.date ? "aujourd'hui" : "demain");
  const alerte = `<p class="a-composer" role="status"><b>${a.aRefaire ? "Ta composition ne tient plus (un joueur n'est plus disponible, ou l'ordre des cotes a changé)." : "Capitaine, l'équipe attend ta composition."}</b> Valide-la pour continuer.</p>`;
  if (a.type === "interclubs") return `<div id="a-composer">${alerte}${carteCompositionCapitaine(p)}</div>`;
  const t = a.tournoi, info = FORMATS_EQUIPE[t.parEquipes!.format];
  return `<div id="a-composer">${alerte}<section class="carte">
    <h2>Capitaine · ${esc(libelleTournoi(t))}</h2>
    <p class="discret">Tournoi par équipes ${quand(t.date)} : ${info.description}. Deux matchs par joueur au plus, pas deux fois la même paire. Tu pourras l'adapter avant chaque rencontre.</p>
    ${editeurComposition(info.places, joueursDeLEquipe(p, t.id), a.compo, t.id)}
    <div class="lt-actions"><button class="principal" data-action="composer-equipe" data-tournoi="${t.id}">Valider la composition</button></div>
  </section></div>`;
}

/** la phase en cours d'une division en deux phases */
function phaseIC(poule: PouleIC, gab: string): string {
  if (poule.groupes) return poule.groupes.montee.includes(gab) ? "Phase 2 · poule de montée · " : "Phase 2 · poule de maintien · ";
  // la poule de phase 1 de l'équipe du club (« 1B » : poule B)
  const groupe = poule.equipes.find(e => e.id === gab)?.groupe;
  return poule.phase2 ? `Phase 1 · poule ${groupe ? groupe.replace(/^1/, "") : "A"} · ` : "";
}

const baremeIC = (division: string) => `Un point par match gagné${division === "Top 12" ? " (rencontres de 6 matchs)" : ""} ; sets en 15 points. Barrage ou phase finale à égalité : mixte en or.`;

function issueBarrage(poule: PouleIC): string {
  const b = poule.barrage!;
  const enjeu = {
    accession: "accession à la division supérieure", maintien: "maintien dans la division", "acces-r3": "poule d'accession à la Régionale 3",
    classement: "phase de classement du passage aux ICN 2027-2028", "top12-n1": "barrages Top 12/N1 (accès à l'Élite 1)",
  }[b.type];
  if (!b.issue) return `${enjeu}, le week-end du ${dateCourte(b.dates[0])}.`;
  return `${enjeu} : ${b.issue === "monte" ? "l'équipe monte" : b.issue === "reste" ? "l'équipe reste dans sa division" : "l'équipe descend"}.`;
}

function detailRencontre(poule: PouleIC, r: PouleIC["rencontres"][number]): string {
  return `<table class="matchs detail-rencontre">${[...CODES_IC, "MO" as const].map(code => {
    const m = r.matchs!.find(x => x.code === code);
    if (!m) return "";
    // même structure que l'écran de la journée : code, nos joueurs, score, leurs joueurs, et une colonne vide qui fait pendant au code
    const camp = (k: 0 | 1) => `<span class="${m.vainqueur === k ? "gagnant" : ""}">${m.noms[k].map(n => esc(nomTableau(n))).join(" / ") || "—"}</span>`;
    const score = m.sets.length ? m.sets.map(x => `${x.a}-${x.b}`).join(" ") : "forfait";
    return `<tr><td><b>${code === "MO" ? "MO" : code}</b></td><td>${camp(0)}</td><td class="score-match">${score}</td><td>${camp(1)}</td><td></td></tr>`;
  }).join("")}</table>
  <div class="discret">${esc(nomEquipe(poule, r.domicile))} reçoit ${esc(nomEquipe(poule, r.exterieur))}.</div>`;
}

function ongletClub(p: Partie): string {
  const noms = { joueurs: "Joueurs du club", relations: "Relations", interclubs: "Interclubs" };
  return `<h1 class="titre-page">${noms[sousOngletClub]}</h1>
  ${sousOngletClub === "joueurs" ? ongletJoueursClub(p) : sousOngletClub === "relations" ? ongletRelationsClub(p) : ongletInterclubsClub(p) + blocReglement(p) + blocPalmares(p)}`;
}

/** une voie de sélection : remplie ou non, avec son détail */
const voie = (ok: boolean, titre: string, detail: string, jauge = "") =>
  `<li class="voie ${ok ? "ok" : ""}"><span class="coche" aria-hidden="true">${ok ? "✓" : "○"}</span><div><b>${titre}</b>${jauge}<div class="discret">${detail}</div></div></li>`;

/** ta place en interclubs : ton équipe, et les trois voies vers celle du dessus */
/** le règlement des interclubs vu du joueur : muté, rencontres en équipes supérieures, valeurs des équipes */
function blocReglement(p: Partie): string {
  const divisions = divisionsDuClub(p);
  const numeros = Object.keys(divisions).map(Number).sort((a, b) => a - b);
  const c = p.compteurIC ?? COMPTEUR_VIDE;
  const joues = numeros.filter(n => c.rencontres[n]);
  const bloquees = numeros.filter(n => interditEnEquipe(p, n));
  return `<section class="carte reglement">
    <h2>Règlement des interclubs</h2>
    <ul class="liste-reglement">
      <li>${joueurMute(p) ? "Tu es <b>muté</b> cette saison (arrivé d'un autre club) : au plus deux mutés par rencontre, le capitaine peut devoir choisir." : "Tu n'es plus muté."}</li>
      <li>Rencontres jouées : ${joues.length ? joues.map(n => `équipe ${n} : <b>${c.rencontres[n]}</b> (${c.journees[n]?.length ?? 0} journée${(c.journees[n]?.length ?? 0) > 1 ? "s" : ""})`).join(" · ") : "aucune pour l'instant"}.</li>
      <li>${bloquees.length ? `⛔ Tu ne peux plus jouer en équipe ${bloquees.join(", ")} : ${esc(interditEnEquipe(p, bloquees[0])!)}.`
        : "Jouer dans les équipes du dessus a une limite : en départementale, 2 journées en équipes supérieures bloquent (CD38 art. 8) ; en régionale, 3 ou 4 rencontres selon la division (ICR art. 12)."}</li>
      <li>2 matchs au plus par joueur et par rencontre, jamais deux dans la même discipline, et les n°1 devant les n°2 (hiérarchie des cotes).</li>
    </ul>
    <p class="discret">Valeur des équipes (3 meilleurs hommes + 3 meilleures femmes ; valeurs décroissantes imposées hors nationale, art. 5) :
      ${numeros.map(n => `équipe ${n} <b>${valeurEquipeDuClub(p, n, p.equipe === n)}</b>`).join(" · ")}.</p>
  </section>`;
}

/** les voies de sélection en détail : masqué (la sélection garde sa part de surprise), gardé pour plus tard */
export function blocSelection(p: Partie): string {
  const actuelle = p.equipe == null ? "Tu n'as pas encore d'équipe d'interclubs."
    : `Tu joues en <b>équipe ${p.equipe}</b> (${esc(p.interclubs.poules.find(x => x.equipeGab === p.equipe)?.division ?? "")}).`;
  const e = etatSelection(p);
  if (!e) return `<section class="carte selection"><h2>Ta place en interclubs</h2><p>${actuelle} C'est la meilleure équipe du club : place au Top 12 !</p></section>`;
  const s2 = p.joueur.genre === "homme" ? "SH2" : "SD2";
  const ligne = (d: "simple" | "mixte", code: string) => {
    const t = e.titulaires[d];
    if (!t) return "";
    const ok = p.cotes[d] > t.cote;
    return `<div>${NOMS_DISCIPLINES[d]} : ta cote <b>${p.cotes[d]}</b> ${ok ? "&gt;" : "&lt;"} ${t.cote} (${esc(t.nom)}, titulaire ${code})${ok ? " ✓" : ""}</div>`;
  };
  const relation = e.partenaire ? (p.relations ?? {})[e.partenaire.id] : undefined;
  const meilleurAmi = p.effectif.filter(m => m.equipe === e.visee && (p.relations ?? {})[m.id])
    .sort((a, b) => (p.relations![b.id].affinite) - (p.relations![a.id].affinite))[0];
  const coach = p.entraineur ?? SUIVI_INITIAL;
  const presence = tauxPresence(coach);
  return `<section class="carte selection">
    <h2>Ta place en interclubs</h2>
    <p>${actuelle} Prochaine marche : <b>équipe ${e.visee}</b> (${esc(e.division)}). Une seule de ces trois voies suffit.</p>
    <ul class="voies">
      ${voie(e.auDessus.oui && e.semaines >= SEMAINES_TRIMESTRE, "Le classement : un trimestre au-dessus d'un titulaire",
        `${ligne("simple", s2)}${ligne("mixte", "DX2")}${e.auDessus.oui ? `Au-dessus depuis ${e.semaines} semaine${e.semaines > 1 ? "s" : ""} sur ${SEMAINES_TRIMESTRE}${p.equipe == null && p.historiqueCotes.length <= 2 ? " (ton classement de la saison passée compte)" : ""}.` : "Il faut passer au-dessus de l'un des deux, puis y rester treize semaines."}`,
        barre(e.semaines, SEMAINES_TRIMESTRE))}
      ${voie(!!e.partenaire && e.proche, "Un partenaire de l'équipe qui te soutient",
        e.partenaire ? `${esc(e.partenaire.nom)} parle de toi au capitaine (affinité ${Math.round(relation!.affinite)}${relation!.matchs ? `, ${relation!.victoires ?? 0} victoires en ${relation!.matchs} matchs ensemble` : ""}).`
        : meilleurAmi ? `Ton meilleur contact dans l'équipe : ${esc(meilleurAmi.nom)}, affinité ${Math.round(p.relations![meilleurAmi.id].affinite)} sur ${AFFINITE_SOUTIEN}. Ou bien ${MATCHS_SOUTIEN} matchs ensemble avec ${Math.round(TAUX_VICTOIRES_SOUTIEN * 100)} % de victoires.`
        : "Personne de cette équipe ne te connaît encore : croise-les aux séances, joue des tournois avec eux.")}
      ${voie(e.entraineur && e.proche, "La recommandation de l'entraîneur",
        `Confiance ${Math.round(coach.confiance)} sur ${CONFIANCE_SOUTIEN} · présence ${presence == null ? "—" : `${Math.round(presence * 100)} %`} sur ${Math.round(PRESENCE_SOUTIEN * 100)} %.`)}
    </ul>
    <p class="discret">${e.proche ? "✓ Ton niveau est assez proche de celui des titulaires pour qu'un soutien suffise."
      : `Pour les deux dernières voies, le capitaine veut un niveau proche : ta meilleure cote à moins de ${MARGE_NIVEAU} points du titulaire le moins bien coté de ton genre, dans la même discipline.`}</p>
  </section>`;
}

// ---------------------------------------------------------------- fenêtre de bilan

function fenetreBilan(): string {
  if (!bilan) return "";
  const { resultats, evenements, messages } = bilan;
  const titre = resultats.length ? `Le week-end · ${[...new Set(resultats.map(r => r.tournoi))].map(esc).join(" et ")}`
    : evenements.some(estMajeur) || messages.length ? "À ne pas manquer" : "La semaine en bref";
  return `<div class="voile" data-action="fermer-bilan">
    <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="titre-bilan" data-stop>
      <h2 id="titre-bilan">${titre}</h2>
      ${regrouperEquipes(resultats).map(r => `<div class="resultat-tableau">
        <div class="tete-resultat">
          <div><b>${esc(r.tableau)}</b> <span class="discret">· ${dateCourte(r.date)}${resultats.some(x => x.tournoi !== r.tournoi) ? ` · ${esc(r.tournoi)}` : ""}</span>${r.interclubs ? `<div class="discret">${esc(r.tournoi)}</div>` : r.rencontres ? `<div class="discret">${r.inscrits} équipes</div>` : `<div class="discret">Tête de série n°${r.teteDeSerie} sur ${r.inscrits} · tableau ${r.numeroTableau} sur ${r.nombreTableaux}</div>`}</div>
          <div class="stade-grand">${stadeLisible(r.stade)}</div>
        </div>
        ${r.titre ? `<div class="titre-gagne">🏆 ${esc(r.titre)} !</div>` : ""}
        ${r.rencontres ? tableRencontres(r.rencontres) : tableMatchs(r)}
        <div class="pied-resultat">${r.rencontres ? "Tes matchs : " : ""}${r.victoires} victoire${r.victoires > 1 ? "s" : ""}, ${r.defaites} défaite${r.defaites > 1 ? "s" : ""} · <b class="${r.points >= 0 ? "plus" : "moins"}">${signe(r.points)} pts</b> <span class="discret">(comptés mercredi soir)</span></div>
      </div>`).join("")}
      ${evenements.length ? `<ul class="evenements">${evenements.map(e => `<li class="ev-${e.type} ${estMajeur(e) ? "majeur" : ""}">${esc(e.texte)}</li>`).join("")}</ul>` : ""}
      ${messages.length ? `<div class="messages-bilan">${messages.map(m => {
        // la réponse se donne ici, sans ouvrir le téléphone ; le fil reste accessible
        const actuel = partie?.messages?.find(x => x.id === m.id) ?? m;
        const repondu = actuel.reponse ? actuel.choix?.find(c => c.id === actuel.reponse)?.libelle : undefined;
        return `<div class="message-bilan">
        <button class="notification" data-action="tel-ouvrir" data-canal="${m.canal}" data-fil="${esc(m.fil)}">
        <span class="tel-resume"><span class="tel-ligne"><b>${esc(m.titreFil)}</b><span class="tel-quand">${repondu ? "répondu" : m.choix?.length ? "à répondre" : "ouvrir"}</span></span>
        <span class="tel-apercu">${esc(m.texte)}</span></span></button>
        ${repondu ? `<div class="choix-bilan discret">Ta réponse : ${esc(repondu)}</div>`
          : m.choix?.length ? `<div class="choix-bilan">${m.choix.map(c => `<button data-action="bilan-repondre" data-id="${esc(m.id)}" data-choix="${esc(c.id)}">${esc(c.libelle)}</button>`).join("")}</div>` : ""}
      </div>`;
      }).join("")}</div>` : ""}
      <button class="principal" data-action="fermer-bilan">Continuer</button>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- journée de tournoi

/** « Lucas Martin » → « MARTIN L. » */
function nomTableau(nom: string): string {
  const mots = nom.trim().split(/\s+/);
  if (mots.length < 2) return nom.toUpperCase();
  return `${mots[mots.length - 1].toUpperCase()} ${mots[0][0]}.`;
}
/** « Lucas Martin » → « MARTIN Lucas » */
const nomComplet = (nom: string) => {
  const mots = nom.trim().split(/\s+/);
  return mots.length < 2 ? nom.toUpperCase() : `${mots[mots.length - 1].toUpperCase()} ${mots.slice(0, -1).join(" ")}`;
};
const coteMoyenne = (x: Participant) => Math.round(x.cotes.reduce((a, b) => a + b, 0) / x.cotes.length);
const libelleEpreuve = (d: Discipline, genre: Genre) =>
  d === "mixte" ? "Mixte" : `${d === "simple" ? "Simple" : "Double"} ${genre === "homme" ? "Homme" : "Dame"}`;
const sigleEpreuve = (d: Discipline, genre: Genre) => (d === "mixte" ? "MX" : `${d === "simple" ? "S" : "D"}${genre === "homme" ? "H" : "D"}`);

/** statistiques d'une poule d'après les matchs joués : M matchs gagnés, S différence de sets, P différence de points */
function classementPoule(poule: Participant[], joues: MatchJoue[]) {
  const st = new Map(poule.map(x => [x.id, { x, m: 0, s: 0, pts: 0 }]));
  for (const m of joues) {
    const a = st.get(m.a.id), b = st.get(m.b.id);
    if (!a || !b) continue;
    (m.vainqueur === "a" ? a : b).m++;
    for (const set of m.sets) { a.s += set.a > set.b ? 1 : -1; b.s += set.b > set.a ? 1 : -1; a.pts += set.a - set.b; b.pts += set.b - set.a; }
  }
  return [...st.values()].sort((x, y) => y.m - x.m || y.s - x.s || y.pts - x.pts || coteMoyenne(y.x) - coteMoyenne(x.x));
}

/** la tête de série d'un participant dans une phase du tableau : en poule la sienne, au tableau final celle reprise de sa poule */
function teteDe(x: Participant, j: JourneeTournoi, enTableau: boolean): string {
  const nombre = j.resultat.participants.filter(y => y.tete).length;
  return libelleTete(enTableau ? x.teteTableau : x.tete, nombre);
}

/** un camp d'un match : une ligne par joueur (classement, nom, tête de série, club), et ses points par set */
function campMatch(x: Participant, sets: number[], adverses: number[], gagnant: boolean, joue: boolean, j: JourneeTournoi, genre: Genre, tete = ""): string {
  return `<div class="camp ${joue && gagnant ? "gagnant" : ""} ${x.joueur ? "moi" : ""}">
    <div class="camp-noms">${x.noms.map((nom, k) => `<div class="camp-joueur">
      <span class="mini-classement">${classementDeCote(x.cotes[k], genre, j.discipline)}</span>
      ${x.joueur && k === 0 ? `<span class="pastille-moi" title="Toi"></span>` : ""}
      <span class="nom">${esc(nomTableau(nom))}</span>${tete && k === 0 ? `<span class="tete">[${tete}]</span>` : ""}
      <span class="club">${esc(x.clubs[k] ?? "")}</span>
    </div>`).join("")}</div>
    <div class="camp-scores">${joue ? sets.map((v, k) => `<span class="${v > adverses[k] ? "set-gagne" : ""}">${v}</span>`).join("") : ""}</div>
  </div>`;
}

function carteMatch(m: MatchJoue, joue: boolean, j: JourneeTournoi, genre: Genre): string {
  // un tableau à élimination directe n'a pas de poules : ses têtes de série restent les siennes
  const enTableau = !m.tour.startsWith("poule") && j.resultat.poules.length > 1;
  const setsA = m.sets.map(x => x.a), setsB = m.sets.map(x => x.b);
  return `<div class="carte-match ${m.a.joueur || m.b.joueur ? "du-joueur" : ""} ${joue ? "" : "a-jouer"}">
    <div class="duree">${joue ? `${Math.round(m.duree)} min` : "à jouer"}</div>
    <div class="camps">
      ${campMatch(m.a, setsA, setsB, m.vainqueur === "a", joue, j, genre, teteDe(m.a, j, enTableau))}
      ${campMatch(m.b, setsB, setsA, m.vainqueur === "b", joue, j, genre, teteDe(m.b, j, enTableau))}
    </div>
  </div>`;
}

/** un camp du face-à-face : noms, classements, cotes, clubs */
interface CampFace { noms: string[]; classements: Classement[]; cotes: number[]; clubs?: string[]; detail?: string; /** rang du joueur dans le camp, pour le mettre en avant */ moi?: number }

/** avant un match, façon centre de match : toi à gauche, l'adversaire à droite, la jauge des chances au milieu */
function faceAFace(titre: string, moi: CampFace, eux: CampFace, chances: number): string {
  const camp = (c: CampFace, cote: "moi" | "eux") => `<div class="camp-face ${cote}">
    ${c.noms.map((n, k) => `<div class="joueur-face ${c.moi === k ? "c-est-moi" : ""}"><span class="badge-classement niveau-${niveauClassement(c.classements[k])}">${c.classements[k]}</span>
      <span class="nom-face">${esc(nomComplet(n))}</span></div>
      <div class="infos-face">${c.cotes[k]} pts${c.clubs?.[k] ? ` · ${esc(c.clubs[k])}` : ""}</div>`).join("")}
    ${c.detail ? `<div class="infos-face">${c.detail}</div>` : ""}
  </div>`;
  return `<div class="face-a-face">
    <div class="tete-face">${titre}</div>
    <div class="camps-face">${camp(moi, "moi")}<div class="vs" aria-hidden="true">VS</div>${camp(eux, "eux")}</div>
    <div class="jauge-chances" role="img" aria-label="Chances estimées : ${chances} %">
      <span class="moi" style="width:${Math.max(8, Math.min(92, chances))}%">${chances} %</span><span class="eux">${100 - chances} %</span>
    </div>
    <div class="legende-chances"><span>Tes chances</span><span>Les siennes</span></div>
  </div>`;
}

/** après un match : victoire ou défaite, les sets en grand, les points */
function bandeauResultat(titre: string, gagne: boolean, sets: [number, number][], adversaire: string, details: string, joue?: MatchEnCours): string {
  // joué point par point : le fil de chaque set
  const fils = joue?.deroules && JSON.stringify(joue.sets) === JSON.stringify(sets) ? `<p class="recit-match">${esc(recitDuMatch(joue.deroules, joue.sets))}</p>${(joue.succes ?? []).map(x => `<p class="succes-match">★ Succès débloqué : ${esc(x.nom)} <span>+${x.points} points à placer</span></p>`).join("")}<details class="deroule-match"><summary>Voir le déroulé des points</summary><div class="legende-courbes"><span class="moi">toi</span><span class="eux">en face</span></div><div class="fils-match">${joue.deroules.map((d, i) => (d ? `<div class="set-deroule"><span class="nom-set">Set ${i + 1}</span>${courbesDuSet(d, true)}</div>` : "")).join("")}</div></details>` : "";
  return `<div class="bandeau-resultat ${gagne ? "gagne" : "perdu"}">
    <div class="tete-resultat"><b>${gagne ? "Victoire" : "Défaite"}</b><span>${titre}</span></div>
    <div class="sets-resultat">${sets.length ? sets.map(([a, b]) => `<span class="set ${a > b ? "gagne" : ""}"><b>${a}</b><i>${b}</i></span>`).join("") : `<span class="discret">forfait</span>`}</div>
    ${fils}
    <div class="infos-resultat">contre ${adversaire}${details ? ` · ${details}` : ""}</div>
  </div>`;
}

// ---------------------------------------------------------------- le match du joueur, point par point

const BOUTONS_DEBUT_MATCH = `<div class="boutons"><button class="principal" data-action="commencer-match">Commencer le match</button><button data-action="match-dun-coup" title="Le match entier, avec ce plan">Jouer d'un coup</button></div>`;

/**
 * la course au score d'un set : une courbe par camp, en abscisse les points joués, en ordonnée le score.
 * L'échelle reste la même d'un set à l'autre (15-13, agrandie si le set se prolonge), pour que les courbes montent sans bouger.
 */
function courbesDuSet(deroule: string, petit = false): string {
  if (!deroule && petit) return "";
  const [L, H] = petit ? [160, 104] : [340, 150];
  const g = 17, dr = 24, ht = 8, bas = 14;
  const [a, b] = scoreDe(deroule), n = deroule.length;
  const maxX = Math.max(28, n), maxY = Math.max(15, a, b);
  const x = (k: number) => +(g + (k / maxX) * (L - g - dr)).toFixed(1), y = (v: number) => +(H - bas - (v / maxY) * (H - ht - bas)).toFixed(1);
  const scores = Array.from({ length: n + 1 }, (_, k) => scoreDe(deroule.slice(0, k)));
  const courbe = (k: 0 | 1) => `<polyline class="${k ? "eux" : "moi"}" points="${scores.map((sc, i) => `${x(i)},${y(sc[k])}`).join(" ")}"/>`;
  // les deux scores au bout des courbes, écartés quand ils sont proches
  const milieu = (y(a) + y(b)) / 2, ecart = Math.max(11, Math.abs(y(a) - y(b))) / 2, moiEnHaut = a > b || (a === b && deroule.endsWith("1"));
  const bout = (k: 0 | 1) => `<circle class="${k ? "eux" : "moi"}" cx="${x(n)}" cy="${y(k ? b : a)}" r="${petit ? 3 : 4}"/><text class="bout" x="${x(n) + 6}" y="${Math.min(H - bas, milieu + (moiEnHaut === !k ? -ecart : ecart)) + 3.5}">${k ? b : a}</text>`;
  const largeur = (L - g - dr) / maxX;
  return `<svg class="courbes-set" viewBox="0 0 ${L} ${H}" role="img" aria-label="Évolution du score, point par point : ${a} à ${b}">
    ${[0, 5, 10, 15, 20].filter(v => v <= maxY).map(v => `<line class="grille" x1="${g}" x2="${L - dr}" y1="${y(v)}" y2="${y(v)}"/><text x="${g - 4}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`).join("")}
    ${(petit ? [10, 20, 30, 40] : [5, 10, 15, 20, 25, 30, 35, 40]).filter(k => k <= maxX).map(k => `<text x="${x(k)}" y="${H - 2}" text-anchor="middle">${k}</text>`).join("")}
    ${moiEnHaut ? courbe(1) + courbe(0) + bout(1) + bout(0) : courbe(0) + courbe(1) + bout(0) + bout(1)}
    ${scores.slice(1).map(([u, v], i) => `<g class="survol"><rect x="${x(i + 1) - largeur / 2}" y="0" width="${largeur}" height="${H - bas}"><title>${i + 1}${i ? "e" : "er"} point : ${u}-${v}</title></rect><line x1="${x(i + 1)}" x2="${x(i + 1)}" y1="${ht}" y2="${H - bas}"/></g>`).join("")}
  </svg>`;
}

/** le volant, du côté de celui qui vient de gagner le point (et qui sert le suivant) */
const VOLANT = `<svg class="icone-volant" viewBox="0 0 20 20" aria-hidden="true"><path class="plumes" d="M2 2 L7.5 13 L12.5 13 L18 2 L14 3.5 L10 2 L6 3.5 Z"/><path class="nervures" d="M6 3.5 L9 13 M10 2 V13 M14 3.5 L11 13 M4.6 7.5 H15.4"/><path class="bouchon" d="M7 13.5 H13 V15 A3 3 0 0 1 7 15 Z"/></svg>`;

/** le tableau de score : les sets terminés, puis les points du set en cours */
function tableauScore(moi: string[], eux: string[], m: Pick<MatchEnCours, "sets" | "deroules">, courbes = true): string {
  const enCours = m.deroules?.[m.sets.length];
  const points = enCours != null ? scoreDe(enCours) : null;
  const dernier = enCours?.at(-1), change = enCours && enCours.length > 1 && enCours.at(-2) !== dernier;
  const volant = (k: 0 | 1) => (points ? `<span class="volant ${change ? "passe" : "reste"}">${dernier === (k ? "0" : "1") ? VOLANT : ""}</span>` : "");
  const ligne = (noms: string[], k: 0 | 1) => `<div class="ligne-score ${k ? "" : "moi"}"><span class="noms">${noms.map(n => esc(nomTableau(n))).join(" / ")}</span>${volant(k)}
    ${m.sets.map(s => `<span class="set-fini ${s[k] > s[1 - k] ? "gagne" : ""}">${s[k]}</span>`).join("")}${points ? `<b class="points ${dernier === (k ? "0" : "1") ? "bascule" : ""}">${points[k]}</b>` : ""}</div>`;
  return `<div class="score-direct">${ligne(moi, 0)}${ligne(eux, 1)}</div>${courbes ? courbesDuSet(enCours ?? m.deroules?.at(-1) ?? "") : ""}`;
}

const campsDuMatch = (p: Partie): [string[], string[]] => {
  const c = contexteMatch(p);
  return [[p.joueur.nom, ...(c?.partenaire ? [c.partenaire] : [])], c?.adversaires.map(a => a.nom) ?? []];
};

/** à une pause ou entre deux sets : le score, ce qu'il s'est passé, le conseil, et le plan pour la suite */
function carteMatchEnCours(p: Partie): string {
  const c = contexteMatch(p);
  if (!c?.enCours) return "";
  const m = c.enCours, [moi, eux] = campsDuMatch(p), n = m.sets.length + 1;
  const points = m.deroules?.[m.sets.length];
  const score = points ? scoreDe(points) : null;
  const chances = Math.round(100 * (chancesDuMatch(p) ?? 0.5));
  const infos = c.adversaires.map(a => ficheAdversaireIC(p, a.nom, a.cote, a.genre, c.d));
  const dernierSet = m.sets.at(-1);
  return `<div class="prochain-match en-cours">
    <div class="tete-face">${score ? `Pause · set ${n}` : `Fin du set ${n - 1} · ${dernierSet![0] > dernierSet![1] ? "pour toi" : "pour en face"}`}</div>
    ${tableauScore(moi, eux, m)}
    <div class="jauge-chances" role="img" aria-label="Chances estimées : ${chances} %"><span class="moi" style="width:${Math.max(8, Math.min(92, chances))}%">${chances} %</span><span class="eux">${100 - chances} %</span></div>
    <div class="legende-chances"><span>Tes chances à ce score</span><span>Les siennes</span></div>
    ${m.resume || m.sensation ? `<p class="resume-etape">${esc([m.resume, m.sensation].filter(Boolean).join(" "))}</p>` : ""}
    <p class="confiance ${ressentiConfiance(confianceDuJoueur(p)).ton}">${esc(ressentiConfiance(confianceDuJoueur(p)).texte)}.</p>
    ${m.reaction ? `<p class="reaction-adverse">${esc(m.reaction)}</p>` : ""}
    ${m.coaching ? `<div class="coaching">${esc(m.coaching.texte)}</div>` : ""}
    ${panneauStats(p, false)}${panneauEffort(p, m.plans.at(-1) ?? PLAN_NEUTRE)}
    ${panneauPlan(m.plans.at(-1) ?? PLAN_NEUTRE, eux.length === 2 ? eux : [], m.coaching?.conseil, jeuxLus(p))}
    <div class="boutons"><button class="principal" data-action="continuer-match">${score ? "Reprendre le set" : `Jouer le ${n === 3 ? "set décisif" : `set ${n}`}`}</button><button data-action="finir-match" title="Attention : à force de voir le même jeu, en face on s'y habitue">Finir le match avec ce plan</button></div>
    <div class="fiches-reperage">${infos.map(ficheReperage).join("")}</div>
  </div>`;
}

/** le score qui défile : rien d'autre ne se clique pendant ce temps, sauf « Passer » */
let direct: { finir: () => void } | null = null;

/**
 * joue la suite du match : les points défilent dans la carte, puis la page montre la suite.
 * La partie est enregistrée tout de suite ; le reste de la page attend la fin, pour ne rien dévoiler.
 */
function jouerEnDirect(p: Partie, suite: () => Partie) {
  let q: Partie;
  try {
    q = suite();
    enregistrer(q);
  } catch (e) { return agir(() => { throw e; }); }
  const [moi, eux] = campsDuMatch(p);
  const avant = matchEnCoursDe(p);
  const apres = matchEnCoursDe(q) ?? dernierMatchDe(q);
  const carte = racine.querySelector<HTMLElement>(".prochain-match");
  message = null;
  if (!apres?.deroules || !carte || animationsReduites()) return sauver(q);
  const deroules = apres.deroules;
  let set = avant?.sets.length ?? 0, n = avant?.deroules?.[set]?.length ?? 0;
  const total = deroules.slice(set).reduce((s, d) => s + d.length, 0) - n;
  const pas = Math.max(60, Math.min(250, 4800 / Math.max(1, total)));
  carte.classList.add("en-cours", "en-direct");
  carte.innerHTML = `<div class="tete-face"><span class="pastille-direct"></span>Set <span class="numero-set"></span><span class="volant-set"></span></div><div class="zone-score"></div><div class="zone-terrain"></div><p class="commentaire" aria-live="off">&nbsp;</p><div class="zone-courbes"></div><div class="boutons"><button data-action="passer-direct">Passer</button></div>`;
  const zone = carte.querySelector<HTMLElement>(".zone-score")!, numero = carte.querySelector<HTMLElement>(".numero-set")!, volant = carte.querySelector<HTMLElement>(".volant-set")!;
  const commentaire = carte.querySelector<HTMLElement>(".commentaire")!, courbes = carte.querySelector<HTMLElement>(".zone-courbes")!;
  const double = moi.length > 1, terrain = creerTerrain(carte.querySelector<HTMLElement>(".zone-terrain")!, double, VOLANT);
  const dessiner = () => {
    numero.textContent = String(set + 1);
    const [a, b] = scoreDe(deroules[set].slice(0, n)), pour = setFini(a, b) ? "" : volantDeSet(a, b);
    // celui qui a déjà gagné un set joue le match
    const gagnes = (k: 0 | 1) => apres.sets.slice(0, set).filter(s => s[k] > s[1 - k]).length;
    const phrase = commentaireDuPoint(deroules[set].slice(0, n), apres.plans.at(-1), p.joueur.nom, { moi: gagnes(0) === 1, eux: gagnes(1) === 1 });
    if (phrase) commentaire.textContent = phrase;
    const match = pour === "moi" ? gagnes(0) === 1 : pour === "eux" ? gagnes(1) === 1 : set === 2;
    // volant de set : la carte bat doucement, plus fort si c'est le match
    carte.classList.toggle("volant-decisif", !!pour);
    carte.classList.toggle("volant-de-match", !!pour && match);
    volant.textContent = pour ? ` · volant de ${match ? "match" : "set"} ${pour === "moi" ? "pour toi" : pour === "eux" ? "pour en face" : "des deux côtés"}` : "";
    zone.innerHTML = tableauScore(moi, eux, { sets: apres.sets.slice(0, set), deroules: [...deroules.slice(0, set), deroules[set].slice(0, n)] }, false);
    courbes.innerHTML = courbesDuSet(deroules[set].slice(0, n));
  };
  let minuteur = 0;
  // la fin du set ralentit, pour le suspense ; une fois le set (ou l'étape) fini, plus rien à attendre
  const delai = () => (n < deroules[set].length ? delaiDuPoint(...scoreDe(deroules[set].slice(0, n)), pas) : pas);
  // l'échange du point suivant se joue sur le terrain, puis le score change
  const prochainPoint = () => {
    const d = delai();
    if (n < deroules[set].length) terrain.jouer(echangeDuPoint(deroules[set].slice(0, n + 1), apres.plans.at(-1), p.joueur.nom, Math.max(1, Math.min(7, d / 140)), double), d * 0.94);
    minuteur = window.setTimeout(avancer, d);
  };
  const finir = () => { clearTimeout(minuteur); terrain.arreter(); direct = null; sauver(q); racine.querySelector(".bandeau-resultat, .prochain-match")?.scrollIntoView({ block: "start" }); };
  const avancer = () => {
    if (n < deroules[set].length) { n++; dessiner(); prochainPoint(); }
    // la fin d'un set se savoure un instant
    else if (set + 1 < deroules.length && apres.sets.length > set) { set++; n = 0; dessiner(); minuteur = window.setTimeout(prochainPoint, 700); }
    else minuteur = window.setTimeout(finir, 900);
  };
  direct = { finir };
  dessiner();
  carte.scrollIntoView({ block: "start" });
  minuteur = window.setTimeout(prochainPoint, 350);
}

/** comment le joueur aborde son prochain match : pression, expérience, sang-froid, public */
function lignePression(p: Partie): string {
  const x = pressionDuProchainMatch(p);
  if (!x) return "";
  return `<div class="pression ${x.niveau}" title="${esc(`Effet sur ton niveau : ${x.effet >= 0 ? "+" : ""}${x.effet} points de cote. L'expérience des compétitions et le sang-froid aident à gérer la pression ; à domicile, le public pousse.`)}">
    ${x.niveau === "porte" ? "🏠" : x.niveau === "serein" ? "😌" : x.niveau === "tendu" ? "😬" : "😰"} Tu es ${esc(x.texte)} <span class="discret">(${esc(x.raison)})</span></div>`;
}


/** les stats du joueur en ce moment : ce que la fatigue et le moral changent, et les jeux qui en souffrent */
function panneauStats(p: Partie, ouvert: boolean): string {
  const d = contexteMatch(p)?.d;
  if (!d) return "";
  const base = p.etat.attributs, s = statsEnMatch(p, d);
  const ecart = (a: Attribut) => Math.round(s.attributs[a]) - Math.round(base[a]);
  const familles = [...new Set(ATTRIBUTS.map(a => INFOS_ATTRIBUTS[a].famille))];
  const signe = (x: number) => `${x > 0 ? "+" : "−"}${Math.abs(x)}`;
  const touche = (cause: Partial<Record<Attribut, number>>) => (Object.entries(cause) as [Attribut, number][]).map(([a, x]) => [a, Math.round(x)] as const).filter(([, x]) => x)
    .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).map(([a, x]) => `${INFOS_ATTRIBUTS[a].nom.toLowerCase()} ${signe(x)}`).join(", ");
  const forme = touche(s.forme), fatigue = touche(s.fatigue), moral = touche(s.moral);
  const total = ATTRIBUTS.reduce((t, a) => t + ecart(a), 0);
  const { gene, tient } = jeuxSelonEtat(base, s.attributs);
  const resume = !total ? "comme d'habitude" : total < -12 ? "nettement en baisse" : total < 0 ? "un peu en baisse" : "en hausse";
  return `<details class="stats-moment" ${ouvert ? "open" : ""}>
    <summary><b>Tes stats du moment</b> <span class="discret">${resume}</span></summary>
    <div class="attributs-reperage">${familles.map(f => ATTRIBUTS.filter(a => INFOS_ATTRIBUTS[a].famille === f).map(a => {
      const v = Math.round(s.attributs[a]), e = ecart(a);
      return `<span title="${esc(`${INFOS_ATTRIBUTS[a].nom} : ${v}${e ? ` (${Math.round(base[a])} d'habitude)` : ""}`)}"><i>${TRIGRAMMES[a]}</i><b class="val nv-${niveauAttribut(v)}">${v}</b><small class="${e < 0 ? "baisse" : "hausse"}">${e ? signe(e) : ""}</small></span>`;
    }).join("")).join("")}</div>
    <ul>${forme ? `<li><b>Forme du matin</b> : ${esc(forme)}.</li>` : ""}${fatigue ? `<li><b>Fatigue des matchs du jour</b> : ${esc(fatigue)}.</li>` : ""}${moral ? `<li><b>Moral</b> : ${esc(moral)}.</li>` : ""}
      ${gene || tient ? `<li>${gene ? `Le jeu <b>${gene}</b> en souffre le plus` : ""}${gene && tient ? ", " : ""}${tient ? `${gene ? "le" : "Le"} jeu <b>${tient}</b> ${gene ? "tient le mieux" : "en profite le plus"}` : ""}.</li>` : ""}</ul>
  </details>`;
}

/** la fiche de repérage d'un adversaire : son style et ses attributs, au fur et à mesure qu'on les découvre */
function ficheReperage(info: ReturnType<typeof ficheAdversaireIC>): string {
  const { fiche, connaissance, connus } = info;
  const familles = [...new Set(ATTRIBUTS.map(a => INFOS_ATTRIBUTS[a].famille))];
  return `<div class="fiche-reperage">
    <div class="tete-reperage"><b>${esc(nomComplet(info.nom))}</b>
      <span class="discret" title="Ce que tu sais de lui : tes matchs contre lui, et ce qu'en ont vu tes coéquipiers">${connaissance >= SEUILS_REPERAGE.style ? `style ${STYLES[fiche.style].nom.toLowerCase()}` : "style inconnu"} · ${connaissance >= SEUILS_REPERAGE.complet ? "fiche complète" : connaissance >= SEUILS_REPERAGE.forces ? "forces et faiblesse connues" : connaissance >= SEUILS_REPERAGE.style ? "à découvrir" : "jamais vu"}</span></div>
    ${fiche.etiquettes?.length ? `<div class="etiquettes-reperage" title="Ce qu'on sait de son jeu dans la région">${fiche.etiquettes.slice(0, 4).map(e => `<span>${esc(e)}</span>`).join("")}</div>` : ""}
    <div class="attributs-reperage">${familles.map(f => ATTRIBUTS.filter(a => INFOS_ATTRIBUTS[a].famille === f).map(a => connus.has(a)
      ? `<span title="${esc(INFOS_ATTRIBUTS[a].nom)}"><i>${TRIGRAMMES[a]}</i><b class="val nv-${niveauAttribut(fiche.attributs[a])}">${fiche.attributs[a]}</b></span>`
      : `<span title="${esc(INFOS_ATTRIBUTS[a].nom)} : inconnu"><i>${TRIGRAMMES[a]}</i><b class="val inconnu">?</b></span>`).join("")).join("")}</div>
  </div>`;
}

/** le plan de jeu : trois curseurs (et, en double, la cible) ; le conseil du coéquipier est mis en avant */
function panneauPlan(plan: PlanDeJeu, adversaires: string[], conseil?: { curseur: Curseur; sens: 1 | -1 }, lus: Habitudes = {}): string {
  const nomAttrs = (xs: Attribut[]) => xs.map(a => INFOS_ATTRIBUTS[a].nom.toLowerCase()).join(", ");
  const curseur = (c: Curseur) => {
    const [neg, pos] = CURSEURS[c].poles;
    const conseille = conseil?.curseur === c;
    // un jeu auquel les adversaires se sont habitués
    const lu = (signe: "+" | "-") => { const h = lus[c + signe] ?? 0; return h >= SEUILS_HABITUDE.remarque ? `<span class="jeu-lu">${h >= SEUILS_HABITUDE.compris ? "compris" : "on s'y habitue"}</span>` : ""; };
    return `<label class="curseur-plan ${conseille ? "conseille" : ""}">
      <span class="nom-curseur">${CURSEURS[c].libelle}${conseille ? ` <span class="conseil">conseil : plus ${conseil!.sens > 0 ? pos.nom : neg.nom}</span>` : ""}</span>
      <span class="pole" title="${esc(`Demande : ${nomAttrs(neg.moi)} · vise chez lui : ${nomAttrs(neg.lui)}`)}">${neg.nom}${lu("-")}</span>
      <input type="range" name="plan-${c}" min="-2" max="2" step="1" value="${plan[c] ?? 0}">
      <span class="pole" title="${esc(`Demande : ${nomAttrs(pos.moi)} · vise chez lui : ${nomAttrs(pos.lui)}`)}">${pos.nom}${lu("+")}</span>
    </label>`;
  };
  const cible = adversaires.length === 2 ? `<label class="curseur-plan">
      <span class="nom-curseur">Cible</span>
      <span class="pole">${esc(nomTableau(adversaires[0]))}</span>
      <input type="range" name="plan-cible" min="-1" max="1" step="1" value="${plan.cible ?? 0}">
      <span class="pole">${esc(nomTableau(adversaires[1]))}</span>
    </label>` : "";
  return `<div class="plan-jeu">
    <div class="tete-plan"><b>Plan de jeu</b><span class="discret">au centre : ton jeu habituel · survole un pôle pour voir ce qu'il demande</span></div>
    ${CURSEURS_PLAN.map(curseur).join("")}${cible}
  </div>`;
}

/** l'énergie à mettre dans le match : ce que chaque choix change pour ce match, et pour la suite */
function panneauEffort(p: Partie, plan: PlanDeJeu): string {
  const choix = choixEffort(p);
  if (!choix.length) return "";
  return `<fieldset class="effort">
    <legend>Énergie</legend>
    <div class="choix-effort">${choix.map(c => `<label><input type="radio" name="plan-effort" value="${c.valeur}" ${(plan.effort ?? 0) === c.valeur ? "checked" : ""}>
      <span><b>${c.nom}</b><small>${Math.round(100 * c.chances)} % de chances</small><small>forme ${Math.round(c.forme)} après</small></span></label>`).join("")}</div>
    <p class="discret">Gérer un match facile garde de la forme pour les suivants, et pour les jours d'après.</p>
  </fieldset>`;
}

/** le plan de jeu réglé à l'écran */
function lirePlan(): PlanDeJeu {
  const v = (c: string) => Number(document.querySelector<HTMLInputElement>(`input[name="plan-${c}"]`)?.value ?? 0);
  return { rythme: v("rythme"), zone: v("zone"), risque: v("risque"), cible: v("cible"),
    effort: Number(document.querySelector<HTMLInputElement>('input[name="plan-effort"]:checked')?.value ?? 0) };
}

function ecranJournee(p: Partie, j: JourneeTournoi): string {
  const t = tournoiDe(p, j.tournoiId)!;
  const r = j.resultat;
  const genre = p.joueur.genre;
  const joues = new Set(r.matchs.slice(0, j.revele));
  const prochain = prochainMatchDuJoueur(p);
  const dernier = r.matchs.slice(0, j.revele).reverse().find(m => m.a.joueur || m.b.joueur);
  const lettre = (i: number) => String.fromCharCode(65 + i);
  const phases = [...(r.matchs.some(m => !m.tour.startsWith("poule")) ? ["TF"] : []), ...r.poules.map((_, i) => lettre(i))];
  const dansPhase = (m: MatchJoue, ph: string) => (ph === "TF" ? !m.tour.startsWith("poule") : m.tour === `poule ${ph}`);
  const phaseDuMatch = (m: MatchJoue | null | undefined) => (m ? (m.tour.startsWith("poule") ? m.tour.slice(6) : "TF") : null);
  // par défaut : la phase du prochain match du joueur, sinon celle de son dernier match
  const phase = phaseJournee && phases.includes(phaseJournee) ? phaseJournee
    : phaseDuMatch(prochain) ?? phaseDuMatch(dernier) ?? phases[phases.length - 1];
  const joueurDans = (ph: string) => r.matchs.some(m => dansPhase(m, ph) && (m.a.joueur || m.b.joueur));
  const matchsPhase = r.matchs.filter(m => dansPhase(m, phase));
  const unite = j.discipline === "simple" ? "joueurs" : "paires";

  // matchs de la phase, groupés par tour (« Tour 1… » en poule ; « Finale », « Demi-finale »… pour le tableau final)
  const groupes = new Map<string, MatchJoue[]>();
  for (const m of matchsPhase) {
    const cle = m.ronde != null ? `Tour ${m.ronde}` : m.tour[0].toUpperCase() + m.tour.slice(1);
    groupes.set(cle, [...(groupes.get(cle) ?? []), m]);
  }
  const ordre = [...groupes.keys()];
  if (phase === "TF") ordre.reverse();
  // tableau final : un match apparaît dès que ses deux joueurs sont connus, c'est-à-dire quand les poules
  // sont terminées et que les matchs qui y mènent sont joués
  const poulesFinies = r.matchs.filter(m => m.tour.startsWith("poule")).every(m => joues.has(m));
  const connu = (m: MatchJoue) => {
    if (joues.has(m)) return true;
    if (!poulesFinies) return false;
    const i = r.matchs.indexOf(m);
    return [m.a.id, m.b.id].every(id => r.matchs.slice(0, i).every(x => x.tour.startsWith("poule") || (x.a.id !== id && x.b.id !== id) || joues.has(x)));
  };
  const visibles = (ms: MatchJoue[]) => (phase === "TF" ? ms.filter(connu) : ms);

  const classement = phase === "TF" ? "" : (() => {
    const poule = r.poules[phase.charCodeAt(0) - 65];
    const lignes = classementPoule(poule, matchsPhase.filter(m => joues.has(m)));
    return `<h3 class="titre-section">Classement</h3>
      <table class="classement-ebad">
        <tr><th>Clt</th><th>Joueurs</th><th class="num">M</th><th class="num">S</th><th class="num">P</th></tr>
        ${lignes.map((l, k) => `<tr class="${l.x.joueur ? "moi" : ""}"><td>${k + 1}</td>
          <td>${l.x.noms.map((nom, n) => `<div class="ligne-joueur"><span>${l.x.joueur && n === 0 ? `<span class="pastille-moi"></span>` : ""}${esc(nomComplet(nom))}${teteDe(l.x, j, false) && n === 0 ? ` <span class="tete">[${teteDe(l.x, j, false)}]</span>` : ""}</span><span class="club">${esc(l.x.clubs[n] ?? "")}</span><span class="mini-classement">${classementDeCote(l.x.cotes[n], genre, j.discipline)}</span></div>`).join("")}</td>
          <td class="num">${l.m}</td><td class="num">${l.s}</td><td class="num">${l.pts}</td></tr>`).join("")}
      </table>`;
  })();

  const carteProchain = j.matchEnCours ? carteMatchEnCours(p) : prochain ? (() => {
    const jeSuisA = prochain.a.joueur, adv = jeSuisA ? prochain.b : prochain.a;
    const chances = Math.round(100 * (jeSuisA ? prochain.probaA : 1 - prochain.probaA));
    const moi = jeSuisA ? prochain.a : prochain.b;
    const enTableau = !prochain.tour.startsWith("poule") && r.poules.length > 1;
    const tete = (x: Participant) => { const t = teteDe(x, j, enTableau); return t ? `tête de série ${t}` : ""; };
    const camp = (x: Participant, detail?: string): CampFace => ({ noms: x.noms, classements: x.cotes.map(c => classementDeCote(c, genre, j.discipline)), cotes: x.cotes, clubs: x.clubs, detail });
    return `<div class="prochain-match">
      ${faceAFace(`Prochain match · ${esc(prochain.ronde != null ? `${prochain.tour}, tour ${prochain.ronde}` : prochain.tour)}`,
        { ...camp(moi, `${formeDuJour(p, j.date)}${tete(moi) ? ` · ${tete(moi)}` : ""}`), moi: 0 }, camp(adv, tete(adv) || undefined), chances)}
      ${lignePression(p)}${panneauStats(p, true)}
      <div class="fiches-reperage">${(adversairesDuProchainMatch(p) ?? []).map(a => ficheReperage(ficheAdversaireIC(p, a.nom, a.cote, a.genre, j.discipline))).join("")}</div>
      ${panneauEffort(p, p.planDeJeu ?? PLAN_NEUTRE)}
      ${panneauPlan(p.planDeJeu ?? PLAN_NEUTRE, j.discipline === "simple" ? [] : adv.noms)}
      ${BOUTONS_DEBUT_MATCH.replace("</div>", `<button data-action="terminer-journee" title="Les matchs restants se jouent sans plan">Jouer tous mes matchs</button></div>`)}
    </div>`;
  })() : `<div class="prochain-match fini">
      <div class="stade-grand">${stadeLisible(r.stade)}</div>
      <div>${r.victoires} victoire${r.victoires > 1 ? "s" : ""}, ${r.defaites} défaite${r.defaites > 1 ? "s" : ""} · <b class="${r.pointsCote >= 0 ? "plus" : "moins"}">${signe(r.pointsCote)} pts</b> <span class="discret">(comptés mercredi soir)</span></div>
      <div class="boutons"><button class="principal" data-action="terminer-journee">Terminer la journée</button></div>
    </div>`;
  const resultatDernier = dernier ? (() => {
    const gagne = (dernier.vainqueur === "a") === dernier.a.joueur;
    const adv = dernier.a.joueur ? dernier.b : dernier.a;
    const sets = dernier.sets.map(x => (dernier.a.joueur ? [x.a, x.b] : [x.b, x.a]) as [number, number]);
    return bandeauResultat(esc(dernier.ronde != null ? `${dernier.tour}, tour ${dernier.ronde}` : dernier.tour), gagne, sets, adv.noms.map(n => esc(nomTableau(n))).join(" / "),
      `forme ${Math.round(dernier.formeJoueur ?? 0)} · <b>${signe(dernier.pointsJoueur ?? 0)} pts</b>`, j.dernierMatch);
  })() : "";

  return `<div class="journee">
    <section class="carte entete-journee">
      <div class="discret">${dateLongue(j.date)} · jour de tournoi · forme du matin ${Math.round(lectureForme(p).forme)}</div>
      <h2 class="titre-journee">${esc(libelleTournoi(t))}</h2>
      <div class="tuiles-tableaux" aria-label="Tableaux du tournoi">${Array.from({ length: j.tirage.nombreTableaux }, (_, k) => `<span class="tuile ${k + 1 === j.tirage.numero ? "mien" : ""}" title="${k + 1 === j.tirage.numero ? "Ton tableau" : "Autre tableau de la discipline"}">${sigleEpreuve(j.discipline, genre)} S${k + 1}</span>`).join("")}</div>
    </section>
    <div class="grille-journee">
      <div>${resultatDernier}${carteProchain}</div>
      <section class="carte tableau-ebad">
        <div class="tete-tableau">
          <h2 class="titre-epreuve">${libelleEpreuve(j.discipline, genre)} Série ${j.tirage.numero}</h2>
          <span class="effectif">${j.tirage.inscrits}/${j.tirage.inscrits} ${unite}</span>
          <span class="discret">${esc(j.tirage.nom)} · tête de série n°${j.tirage.teteDeSerie}</span>
        </div>
        <div class="phases" role="tablist">${phases.map(ph => `<button role="tab" aria-selected="${ph === phase}" class="${ph === phase ? "actif" : ""}" data-action="phase" data-phase="${ph}">${ph === "TF" ? "TF" : ph}${joueurDans(ph) ? `<span class="pastille-moi" title="Tu joues dans cette phase"></span>` : ""}</button>`).join("")}</div>
        ${classement}
        <h3 class="titre-section">Matchs</h3>
        ${ordre.map(g => {
          const ms = visibles(groupes.get(g)!);
          return `<div class="groupe-matchs"><h4>${g}</h4>${ms.length ? ms.map(m => carteMatch(m, joues.has(m), j, genre)).join("") : `<p class="discret">à venir</p>`}</div>`;
        }).join("")}
      </section>
    </div>
  </div>`;
}


// ---------------------------------------------------------------- journée d'interclubs

/** la journée d'interclubs du joueur : ses rencontres, dévoilées match par match */
/** une rencontre d'un tournoi par équipes, telle qu'on la raconte (le joueur sous son nom) */
const versRencontreAffichee = (p: Partie, r: RencontreTournoiEquipes): RencontreAffichee => ({
  tour: r.tour, adversaire: r.adversaire, score: r.score, victoire: r.victoire,
  matchs: r.matchs.map(m => ({
    libelle: m.libelle, nous: m.joueurs[0].map(j => (j.id === "joueur" ? p.joueur.nom : j.nom)).join(" / "), eux: m.joueurs[1].map(j => j.nom).join(" / "),
    score: m.sets.map(x => `${x.a}-${x.b}`).join(" "), victoire: m.vainqueur === 0, moi: m.joueurs[0].some(j => j.id === "joueur"),
  })),
});

/** une équipe d'un tournoi par équipes : ses joueurs et leurs classements dans les trois disciplines */
function tableEquipe(joueurs: readonly Aligne[], p: Partie): string {
  return `<table class="matchs equipe-du-jour"><tr><th>Joueur</th>${DISCIPLINES.map(d => `<th>${NOMS_DISCIPLINES[d]}</th>`).join("")}</tr>
    ${joueurs.map(j => `<tr><td>${j.id === "joueur" ? `<b>${esc(p.joueur.nom)}</b>` : esc(nomComplet(j.nom))} <span class="discret">${j.genre === "homme" ? "H" : "F"}</span></td>
      ${DISCIPLINES.map(d => `<td>${classementDeCote(j.cotes[d], j.genre, d)} <span class="discret">${j.cotes[d]}</span></td>`).join("")}</tr>`).join("")}</table>`;
}

/** le jour d'un tournoi par équipes : les rencontres jouées, puis la suivante, l'équipe adverse et la composition */
function ecranJourneeEquipes(p: Partie): string {
  const j = p.journeeEquipes!, t = tournoiDe(p, j.tournoiId)!, format = t.parEquipes!.format;
  const bilan = bilanJourneeEquipes(p)!;
  const jouees = bilan.rencontres.slice(0, j.revele);
  const prochaine = prochaineRencontreEquipes(p);
  const enCours = rencontreEnCoursEquipes(p);
  if (enCours) return ecranRencontreEquipes(p, enCours, jouees);
  const carte = prochaine ? `<section class="carte prochaine-rencontre">
      <h2>${esc(prochaine.rencontre.tour)} · contre ${esc(prochaine.rencontre.adversaire)}</h2>
      <h3 class="titre-section">L'équipe adverse</h3>
      ${tableEquipe(prochaine.rencontre.adversaireJoueurs, p)}
      <h3 class="titre-section">Ton équipe</h3>
      ${tableEquipe(prochaine.nous, p)}
      ${prochaine.capitaine
        ? `<h3 class="titre-section">Ta composition pour cette rencontre</h3>
           <p class="discret">Deux matchs au plus par joueur, jamais la même paire deux fois. Adapte-la à l'équipe d'en face.</p>
           ${editeurComposition(FORMATS_EQUIPE[format].places, prochaine.nous, prochaine.composition, "equipes-jour")}`
        : `<p class="discret">Ton capitaine a fait la composition : ${FORMATS_EQUIPE[format].places.map(pl => `${pl.code} ${(prochaine.composition[pl.code] ?? []).map(id => (id === "joueur" ? "toi" : esc(nomComplet(prochaine.nous.find(x => x.id === id)?.nom ?? "?")))).join(" / ")}`).join(" · ")}.</p>`}
      <div class="boutons"><button class="principal" data-action="commencer-rencontre">Commencer la rencontre</button>
        <button data-action="rencontre-equipes" title="Tous ses matchs d'un coup, sans plan de jeu">Jouer la rencontre d'un coup</button>
        <button data-action="terminer-equipes" title="Les rencontres restantes se jouent avec la composition actuelle">Jouer toute la journée</button></div>
    </section>` : "";
  return `<div class="pile">
    <section class="carte">
      <h2>${esc(libelleTournoi(t))}</h2>
      <p class="discret">Par équipes · ${esc(FORMATS_EQUIPE[format].libelle)} · ${bilan.equipes} équipes. Trois rencontres de poule, puis le tableau final pour les deux premiers.</p>
      ${jouees.length ? tableRencontres(jouees.map(r => versRencontreAffichee(p, r))) : `<p class="discret">Première rencontre ci-dessous.</p>`}
    </section>
    ${carte}
  </div>`;
}

/** une rencontre par équipes en cours, match par match : les siens se jouent comme en tournoi ou en interclubs */
function ecranRencontreEquipes(p: Partie, x: NonNullable<ReturnType<typeof rencontreEnCoursEquipes>>, jouees: RencontreTournoiEquipes[]): string {
  const j = p.journeeEquipes!, t = tournoiDe(p, j.tournoiId)!, { rencontre: r, reveles } = x;
  const estMien = (m: MatchEquipe) => m.joueurs[0].some(a => a.id === "joueur");
  const vus = r.matchs.slice(0, reveles), suivant = r.matchs[reveles];
  const score = [0, 1].map(k => vus.filter(m => m.vainqueur === k).length);
  // le dernier match qu'il a joué dans cette rencontre
  const dernier = vus.filter(estMien).at(-1);
  const resultatDernier = dernier ? bandeauResultat(esc(dernier.libelle), dernier.vainqueur === 0, dernier.sets.map(s => [s.a, s.b] as [number, number]),
    dernier.joueurs[1].map(a => esc(nomTableau(a.nom))).join(" / "), "", j.dernierMatch?.cle === `${x.index}|${dernier.libelle}` ? j.dernierMatch : undefined) : "";
  const c = contexteMatch(p);
  const carte = j.matchEnCours ? carteMatchEnCours(p) : x.mien && c ? (() => {
    const m = x.mien.match, d = m.discipline;
    const camp = (k: 0 | 1, detail?: string): CampFace => ({ noms: m.joueurs[k].map(a => a.nom), classements: m.joueurs[k].map(a => classementDeCote(a.cotes[d], a.genre, d)), cotes: m.joueurs[k].map(a => a.cotes[d]), detail });
    const cEstAMoi = suivant === m;
    return `<div class="prochain-match">
      ${faceAFace(`Prochain match · <b>${esc(m.libelle)}</b> · contre ${esc(r.adversaire)}`,
        { ...camp(0, formeDuJour(p, j.date)), moi: m.joueurs[0].findIndex(a => a.id === "joueur") }, camp(1), Math.round(100 * (chancesDuMatch(p) ?? 0.5)))}
      ${lignePression(p)}${panneauStats(p, true)}
      <div class="fiches-reperage">${c.adversaires.map(a => ficheReperage(ficheAdversaireIC(p, a.nom, a.cote, a.genre, d))).join("")}</div>
      ${cEstAMoi ? `${panneauEffort(p, p.planDeJeu ?? PLAN_NEUTRE)}${panneauPlan(p.planDeJeu ?? PLAN_NEUTRE, m.joueurs[1].map(a => a.nom))}${BOUTONS_DEBUT_MATCH}`
        : `<div class="boutons"><button class="principal" data-action="match-equipes">Match suivant · ${esc(suivant.libelle)}</button><button data-action="mon-match-equipes">Passer à mon match</button></div>`}
    </div>`;
  })() : `<div class="prochain-match fini">
      <div class="stade-grand">${score[0]} - ${score[1]}</div>
      <div>${suivant ? "Tes matchs de cette rencontre sont joués, à tes coéquipiers de finir." : `Rencontre ${r.victoire ? "gagnée" : "perdue"}${score[0] === score[1] ? ", départagée aux sets et aux points" : ""}.`}</div>
      <div class="boutons">${suivant ? `<button class="principal" data-action="match-equipes">Match suivant · ${esc(suivant.libelle)}</button><button data-action="mon-match-equipes">Voir la fin de la rencontre</button>`
        : `<button class="principal" data-action="rencontre-equipes">Continuer</button>`}</div>
    </div>`;
  const noms = (m: MatchEquipe, k: 0 | 1, vu: boolean) => `<span class="${vu && m.vainqueur === k ? "gagnant" : ""} ${k === 0 && estMien(m) ? "moi" : ""}">${m.joueurs[k].map(a => esc(nomTableau(a.nom))).join(" / ")}</span>`;
  return `<div class="journee">
    <section class="carte entete-journee">
      <div class="discret">${dateLongue(j.date)} · tournoi par équipes · forme du matin ${Math.round(lectureForme(p).forme)}</div>
      <h2 class="titre-journee">${esc(libelleTournoi(t))} · ${esc(r.tour.toLowerCase())}</h2>
    </section>
    <div class="grille-journee">
      <div>${resultatDernier}${carte}</div>
      <div><section class="carte rencontre-ic">
        <div class="tete-rencontre-ic"><span class="moi">Ton équipe</span><span class="score-rencontre">${score[0]} - ${score[1]}</span><span>${esc(r.adversaire)}</span></div>
        <table class="matchs detail-rencontre">${r.matchs.map((m, i) => { const vu = i < reveles; return `<tr class="${estMien(m) ? "du-joueur" : ""} ${vu ? "" : "a-jouer"}"><td><b>${esc(m.libelle)}</b></td><td>${noms(m, 0, vu)}</td>
          <td class="score-match">${vu ? (m.sets.length ? m.sets.map(s => `${s.a}-${s.b}`).join(" ") : "forfait") : "à jouer"}</td><td>${noms(m, 1, vu)}</td><td></td></tr>`; }).join("")}</table>
      </section>
      ${jouees.length ? `<section class="carte"><h3 class="titre-section">Rencontres déjà jouées</h3>${tableRencontres(jouees.map(y => versRencontreAffichee(p, y)))}</section>` : ""}</div>
    </div>
  </div>`;
}

function ecranJourneeIC(p: Partie, j: JourneeIC): string {
  // l'équipe du jour : la sienne, ou celle du dessus en dépannage
  const poule = j.interclubs.poules.find(x => x.equipeGab === j.equipe)!;
  const gab = `gab-${j.equipe}`;
  const devoiles = new Set(j.ordre.slice(0, j.revele).map(m => `${m.rencontre}|${m.code}`));
  const ids = [...new Set(j.ordre.map(m => m.rencontre))];
  const rencontres = ids.map(id => poule.rencontres.find(r => r.id === id)!);
  const matchDe = (rid: string, code: string) => rencontres.find(r => r.id === rid)!.matchs!.find(m => m.code === code)!;
  const campDuJoueur = (m: MatchIC) => (m.joueurs[0].includes("joueur") ? 0 : 1);
  const prochain = prochainMatchICDuJoueur(p);
  const mesDevoiles = j.ordre.slice(0, j.revele).filter(m => m.joueur).map(m => matchDe(m.rencontre, m.code));
  const dernier = mesDevoiles.at(-1);
  const victoires = mesDevoiles.filter(m => m.vainqueur === campDuJoueur(m)).length;

  // un clic par match : « Match suivant » pour ceux des autres, « Jouer mon match » pour le sien
  const suivant = j.ordre[j.revele];
  const boutonsIC = !suivant ? "" : suivant.joueur
    ? `<button class="principal" data-action="match-ic">Jouer mon match (${suivant.code})</button>`
    : `<button class="principal" data-action="match-ic">Match suivant · ${suivant.code}</button>${prochain ? `<button data-action="aller-ic">Passer à mon match</button>` : ""}`;
  const carteProchain = j.matchEnCours ? carteMatchEnCours(p) : prochain ? (() => {
    const m = matchDe(prochain.rencontre, prochain.code), k = campDuJoueur(m);
    const r = rencontres.find(x => x.id === prochain.rencontre)!;
    const d = m.code.startsWith("S") ? "simple" : m.code.startsWith("DX") || m.code === "MO" ? "mixte" : "double";
    // ses chances d'après son niveau du jour, comme en tournoi
    const chances = Math.round(100 * (chancesDuMatch(p) ?? 0.5));
    const camp = (c: 0 | 1, detail?: string): CampFace => ({ noms: m.noms[c], classements: m.cotes[c].map(x => classementDeCote(x, p.joueur.genre, d)), cotes: m.cotes[c], detail });
    // les adversaires, leur fiche de repérage ; puis le plan de jeu, le match set par set et le coaching
    const zoneMatchIC = (m: MatchIC, k: 0 | 1, d: Discipline) => {
      const genres: Genre[] = d === "mixte" ? ["homme", "femme"] : [p.joueur.genre, p.joueur.genre];
      const infos = m.noms[1 - k].map((nom, n) => ficheAdversaireIC(p, nom, m.cotes[1 - k][n], m.noms[1 - k].length === 1 ? p.joueur.genre : genres[n], d));
      const fiches = `<div class="fiches-reperage">${infos.map(ficheReperage).join("")}</div>`;
      if (!suivant?.joueur) return `${fiches}<div class="boutons">${boutonsIC}</div>`;
      return `${fiches}${panneauEffort(p, p.planDeJeu ?? PLAN_NEUTRE)}${panneauPlan(p.planDeJeu ?? PLAN_NEUTRE, infos.map(i => i.nom))}
        ${BOUTONS_DEBUT_MATCH}`;
    };
    return `<div class="prochain-match">
      ${faceAFace(`Prochain match · <b>${m.code}</b> · contre ${esc(nomEquipe(poule, r.domicile === gab ? r.exterieur : r.domicile))}`,
        { ...camp(k as 0 | 1, formeDuJour(p, j.date)), moi: m.joueurs[k].indexOf("joueur") }, camp((1 - k) as 0 | 1), chances)}
      ${lignePression(p)}${panneauStats(p, true)}
      ${zoneMatchIC(m, k as 0 | 1, d)}
    </div>`;
  })() : `<div class="prochain-match fini">
      <div class="stade-grand">${victoires}/${mesDevoiles.length}</div>
      <div>${victoires} victoire${victoires > 1 ? "s" : ""}, ${mesDevoiles.length - victoires} défaite${mesDevoiles.length - victoires > 1 ? "s" : ""} pour toi ; points comptés mercredi soir.</div>
      <div class="boutons">${j.revele < j.ordre.length
        ? `<button class="principal" data-action="match-ic">Match suivant · ${suivant!.code}</button><button data-action="terminer-ic">Voir la fin de la journée</button>`
        : `<button class="principal" data-action="terminer-ic">Terminer la journée</button>`}</div>
    </div>`;
  const resultatDernier = dernier ? (() => {
    const k = campDuJoueur(dernier), gagne = dernier.vainqueur === k;
    const pts = dernier.points?.joueur ?? pointsDuMatch(dernier, k as 0 | 1).joueur;
    const sets = dernier.sets.map(x => (k === 0 ? [x.a, x.b] : [x.b, x.a]) as [number, number]);
    return bandeauResultat(dernier.code, gagne, sets, dernier.noms[1 - k].map(n => esc(nomTableau(n))).join(" / "), pts != null ? `<b>${signe(pts)} pts</b>` : "", j.dernierMatch);
  })() : "";

  const carteRencontre = (r: RencontreIC) => {
    const matchs = CODES_IC.map(code => r.matchs!.find(m => m.code === code)).filter((m): m is MatchIC => !!m);
    const vus = matchs.filter(m => devoiles.has(`${r.id}|${m.code}`));
    const score = [vus.filter(m => m.vainqueur === 0).length, vus.filter(m => m.vainqueur === 1).length];
    const camp = (m: MatchIC, k: 0 | 1, vu: boolean) => `<span class="${vu && m.vainqueur === k ? "gagnant" : ""} ${m.joueurs[k].includes("joueur") ? "moi" : ""}">${m.noms[k].map(n => esc(nomTableau(n))).join(" / ")}</span>`;
    return `<section class="carte rencontre-ic">
      <div class="tete-rencontre-ic">
        <span class="${r.domicile === gab ? "moi" : ""}">${esc(nomEquipe(poule, r.domicile))}</span>
        <span class="score-rencontre">${score[0]} - ${score[1]}</span>
        <span class="${r.exterieur === gab ? "moi" : ""}">${esc(nomEquipe(poule, r.exterieur))}</span>
      </div>
      <table class="matchs detail-rencontre">${matchs.map(m => {
        const vu = devoiles.has(`${r.id}|${m.code}`);
        const mien = m.joueurs.some(c => c.includes("joueur"));
        return `<tr class="${mien ? "du-joueur" : ""} ${vu ? "" : "a-jouer"}"><td><b>${m.code}</b></td><td>${camp(m, 0, vu)}</td>
          <td class="score-match">${vu ? (m.sets.length ? m.sets.map(x => `${x.a}-${x.b}`).join(" ") : "forfait") : "à jouer"}</td><td>${camp(m, 1, vu)}</td><td></td></tr>`;
      }).join("")}</table>
      <div class="discret">J${r.journee} · ${vus.length === matchs.length ? "rencontre terminée" : `${vus.length} match${vus.length > 1 ? "s" : ""} joué${vus.length > 1 ? "s" : ""} sur ${matchs.length}`}</div>
    </section>`;
  };

  return `<div class="journee">
    <section class="carte entete-journee">
      <div class="discret">${dateLongue(j.date)} · journée d'interclubs · forme du matin ${Math.round(lectureForme(p).forme)}</div>
      <h2 class="titre-journee">${esc(poule.libelle)} · équipe ${j.equipe}${j.equipe !== p.equipe ? " (dépannage)" : ""}</h2>
    </section>
    <div class="grille-journee">
      <div>${resultatDernier}${carteProchain}</div>
      <div>${rencontres.map(carteRencontre).join("")}</div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- écran principal

const nonLusTotal = (p: Partie) => (p.messages ?? []).filter(m => !m.lu).length;

/** le prochain rendez-vous du joueur, pour la barre du haut : tournoi inscrit ou rencontre d'interclubs */
function prochainRendezVous(p: Partie): string {
  const tournois = p.inscriptions.flatMap(i => { const t = tournoiDe(p, i.tournoiId); return t && t.date >= p.date && i.disciplines.some(d => i.statuts?.[d] !== "refusee") ? [{ date: t.date, nom: libelleTournoi(t) }] : []; });
  const poule = p.equipe != null ? p.interclubs.poules.find(x => x.equipeGab === p.equipe) : undefined;
  const gab = poule?.equipes.find(e => e.gab === p.equipe);
  const rencontre = gab && poule!.rencontres.filter(r => !r.jouee && r.date >= p.date && (r.domicile === gab.id || r.exterieur === gab.id)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const tous = [...tournois, ...(rencontre ? [{ date: rencontre.date, nom: `Interclubs, équipe ${p.equipe}` }] : [])].sort((a, b) => a.date.localeCompare(b.date));
  if (!tous.length) return "Aucune compétition prévue";
  const j = Math.round((Date.parse(tous[0].date) - Date.parse(p.date)) / 86400000);
  return `${tous[0].nom} · ${j === 0 ? "aujourd'hui" : j === 1 ? "demain" : `dans ${j} jours`}`;
}

function ecranPartie(p: Partie): string {
  const fin = p.terminee;
  const l = lectureForme(p);
  const contenu = p.journee ? ecranJournee(p, p.journee) : p.journeeIC ? ecranJourneeIC(p, p.journeeIC) : p.journeeEquipes ? ecranJourneeEquipes(p)
    : onglet === "entrainement" && !fin ? ongletEntrainement(p) : onglet === "tournois" && !fin ? ongletTournois(p)
    : onglet === "club" ? ongletClub(p) : onglet === "joueur" ? ongletJoueur(p) : ongletAccueil(p);
  // repère rapide (calculé à chaque affichage) : un tournoi inscrit ou une rencontre de son équipe à venir
  const aVenir = p.inscriptions.some(i => (tournoiDe(p, i.tournoiId)?.date ?? "") >= plusJours(p.date, -1)) || rencontreAVenir(p);
  const invitation = invitationEnAttente(p);
  const aComposer = compositionAFaire(p);
  // le bouton Continuer, façon jeu de gestion : il avance jusqu'au prochain événement ; les autres pas dans son menu
  const continuer = fin ? "" : p.journee ? `<span class="etat-jour">Jour de tournoi</span>` : p.journeeIC ? `<span class="etat-jour">Jour d'interclubs</span>`
    : p.journeeEquipes ? `<span class="etat-jour">Tournoi par équipes</span>`
    : invitation ? `<button class="continuer" data-action="tel-ouvrir" data-canal="${invitation.canal}" data-fil="${esc(invitation.fil)}"
        title="Une réponse est attendue avant de continuer">Répondre à ${esc(invitation.titreFil.split(" · ")[0])}</button>`
    : aComposer ? `<button class="continuer" data-action="aller-composer" title="Capitaine, ta composition est attendue avant de continuer">Faire ma composition</button>` : `<div class="groupe-continuer">
      <button class="continuer" data-action="suivante" title="Avancer jusqu'à lundi prochain (arrêt le matin d'un jour de match ou sur un événement important)">Continuer</button>
      <details class="menu-continuer"><summary aria-label="Autres façons d'avancer">▾</summary><div>
        <button data-action="jour">Jour suivant</button>
        <button data-action="jusquau" ${aVenir ? "" : "disabled"}>Jusqu'au prochain match</button>
        <button data-action="suivante">Jusqu'à lundi</button>
      </div></details>
    </div>`;
  const nav = (actif: boolean, action: string, attrs: string, libelle: string, icone: string) =>
    `<button class="${actif ? "actif" : ""}" data-action="${action}" ${attrs} ${enJournee(p) ? "disabled" : ""}><span class="icone" aria-hidden="true">${icone}</span>${libelle}</button>`;
  return `
  <div class="cadre">
  <aside class="barre-laterale">
    <div class="marque-jeu"><span class="blason" aria-hidden="true">GAB</span><div><b>Gabiste</b><span>Simulateur</span></div></div>
    <div class="carte-identite">
      <div class="nom">${esc(p.joueur.nom)} <span class="niveau-lateral" title="Niveau d'expérience">Niv. ${p.etat.niveau ?? 1}</span>${(p.etat.points ?? 0) ? ` <button class="pastille-nombre" data-action="onglet" data-onglet="joueur" title="Points à placer">${p.etat.points}</button>` : ""}</div>
      <div class="classements">${(["simple", "double", "mixte"] as const).map(d => `<span class="badge-classement niveau-${niveauClassement(p.classements[d])}" title="${NOMS_DISCIPLINES[d]}">${p.classements[d]}</span>`).join("")}</div>
      <div class="forme-laterale" title="Forme du jour"><span>Forme</span>${barre(l.forme, 100)}<b>${Math.round(l.forme)}</b></div>
      <div class="forme-laterale" title="Moral : ${humeur(p.motivation ?? MOTIVATION_DEPART)}"><span>Moral</span>${barre(p.motivation ?? MOTIVATION_DEPART, 100, "moral")}<b>${Math.round(p.motivation ?? MOTIVATION_DEPART)}</b></div>
    </div>
    <nav class="navigation">
      ${nav(onglet === "accueil", "onglet", 'data-onglet="accueil"', `Accueil${nonLusTotal(p) ? ` <span class="pastille-nombre">${nonLusTotal(p)}</span>` : ""}`, "✉")}
      ${nav(onglet === "joueur", "onglet", 'data-onglet="joueur"', `Joueur${pastilleTalents(p)}`, "☺")}
      ${nav(onglet === "entrainement", "onglet", 'data-onglet="entrainement"', `<span class="libelle-long">Entraînement</span><span class="libelle-court">Entraîn.</span>`, "◷")}
      ${nav(onglet === "tournois", "onglet", 'data-onglet="tournois"', "Tournois", "◎")}
      <div class="titre-nav">Club</div>
      ${nav(onglet === "club" && sousOngletClub === "joueurs", "nav-club", 'data-valeur="joueurs"', "Effectif", "☰")}
      ${nav(onglet === "club" && sousOngletClub === "relations", "nav-club", 'data-valeur="relations"', "Relations", "♥")}
      ${nav(onglet === "club" && sousOngletClub === "interclubs", "nav-club", 'data-valeur="interclubs"', "Interclubs", "⚑")}
      <details class="nav-plus"><summary><span class="icone" aria-hidden="true">⋯</span>Plus</summary><div>
        <button data-action="theme">${document.documentElement.dataset.theme === "clair" ? "Thème sombre" : "Thème clair"}</button>
        <button data-action="exporter">Exporter la partie</button>
        <button data-action="nouvelle">Nouvelle partie</button>
        <button data-action="aide">Aide</button>
        <button data-action="a-propos">À propos et données</button>
      </div></details>
    </nav>
    <div class="pied-lateral">
      <button data-action="theme">${document.documentElement.dataset.theme === "clair" ? "Thème sombre" : "Thème clair"}</button>
      <button data-action="exporter">Exporter la partie</button>
      <button data-action="nouvelle">Nouvelle partie</button>
      <button data-action="aide">Aide</button>
      <button data-action="a-propos">À propos et données</button>
    </div>
  </aside>
  <div class="colonne">
    <header class="barre-haut">
      <div class="date-jeu"><b>${fin ? "Saison terminée" : dateLongue(p.date)}</b><span>${esc(prochainRendezVous(p))}</span></div>
      ${!fin && joueurBlesseLe(p, p.date) ? `<span class="pastille blesse" title="${esc(p.blessure!.nom)}">Blessé</span>` : ""}
      ${boutonTelephone(p.messages ?? [], telephone.ouvert)}
      ${continuer}
    </header>
    ${message ? `<div class="message">${esc(message)}</div>` : ""}
    ${fin ? bandeauFinDeSaison(p) : ""}
    <main class="contenu">${aComposer && onglet === "accueil" ? carteCompositionObligatoire(p) : ""}${contenu}</main>
  </div>
  </div>
  ${panneauTelephone(telephone, p.messages ?? [], p.date, actionsTelephone(p))}
  ${telephone.ouvert ? "" : notifications(nouveauxMessages)}
  ${fenetreBilan()}`;
}

/** ce que le joueur peut écrire de lui-même dans son téléphone */
function actionsTelephone(p: Partie) {
  const suivi = p.entraineur ?? SUIVI_INITIAL;
  const possible = !p.terminee && !enJournee(p) && peutDemanderPlan(suivi, p.date);
  const raison = suivi.confiance < SEUIL_PLAN
    ? `Jordan te connaît encore peu : viens aux séances et donne-lui des retours.`
    : `Dernier plan le ${dateCourte(suivi.dernierPlan!)} : un nouveau plan est possible ${DELAI_PLAN} jours après.`;
  const attribues = creneauxAttribues(p), enCours = demandeEnCours(p), ouverts = creneauxOuverts(p);
  // le sondage n'a de sens que s'il y a un créneau ouvert que le joueur n'a pas déjà
  const aChanger = ouverts.some(c => !attribues.includes(c.id));
  const creneaux = {
    ouverts: (aChanger ? ouverts : []).map(c => ({ id: c.id, libelle: `${c.nom} · ${c.debut.replace(":", "h")} · ${c.entraineur!.split(" ")[0]}`, coche: attribues.includes(c.id) })),
    max: MAX_CRENEAUX_ENCADRES,
    enCours: enCours ? (enCours.reponse === "acceptee" ? `Changement de créneaux accepté, effectif le ${dateCourte(enCours.effet!).replace(/\.$/, "")}.` : "Sondage envoyé, Jordan répond demain.") : null,
    possible: !p.terminee && !enJournee(p),
  };
  return { verre: peutProposerVerre(p), plan: { possible, raison }, creneaux, expiree: (m: Message) => reponseExpiree(m, p.date), sondage: (m: Message) => etatSondage(p, m.id) };
}

/** niveau et expérience : la charge de travail fait monter de niveau, chaque niveau donne un point à placer */
function blocNiveau(p: Partie): string {
  const niveau = p.etat.niveau ?? 1, xp = p.etat.xp ?? 0, points = p.etat.points ?? 0, seuil = xpPourNiveau(niveau);
  return `<section class="carte niveau-joueur">
    <h2>Niveau et expérience</h2>
    <div class="ligne-niveau"><span class="niveau-grand">Niv. ${niveau}</span>${barre(xp, seuil, "xp")}<span class="discret">${Math.floor(xp)} / ${seuil} XP</span></div>
    ${points ? `<p><b>${points} point${points > 1 ? "s" : ""} à placer</b> dans tes attributs. <button class="lien-bouton" data-action="onglet" data-onglet="joueur">Les placer</button></p>`
      : `<p class="discret">Aucun point à placer pour l'instant.</p>`}
    <details class="aide"><summary>Comment gagner de l'expérience ?</summary><p class="discret">Chaque séance et chaque match rapportent de l'expérience selon leur charge (durée × intensité), et davantage s'ils sont de qualité : encadrés par un coach, variés, et pas joués épuisé. Un match de compétition compte plus. Chaque niveau donne ${POINTS_PAR_NIVEAU} points, et chaque succès débloqué en donne autant (le double pour les plus durs). Un +1 sur l'attribut de ton choix coûte ${COUT_POINT} points, puis de plus en plus cher : à partir de ${SEUILS_COUT[0]}, ${SEUILS_COUT[1]} et ${SEUILS_COUT[2]}, et en approchant de ton plafond. Les séances font aussi progresser un peu, d'elles-mêmes, ce qu'elles travaillent.</p></details>
  </section>`;
}

/** fin de saison : classement, tableaux joués, montées et descentes des équipes, puis la saison suivante */
function bandeauFinDeSaison(p: Partie): string {
  const tableaux = tableauxDeTournoi(p.resultats).filter(r => r.date >= debutDe(p)).length;
  return `<div class="bandeau-fin">
    <div>Fin de la saison ${libelleSaison(p.saison ?? 0)} : classé <b>${p.classements.simple}/${p.classements.double}/${p.classements.mixte}</b> après ${tableaux} tableau${tableaux > 1 ? "x" : ""} joué${tableaux > 1 ? "s" : ""}${p.equipe ? `, en équipe ${p.equipe}` : ""}.</div>
    <ul class="bilan-equipes">${bilanDeSaison(p).map(b => `<li class="${b.evolution === "montée" ? "plus" : b.evolution === "descente" ? "moins" : ""}">Équipe ${b.equipe} : ${b.rang}e sur ${b.nombre} en ${esc(b.division)}${b.evolution === "maintien" ? ", maintien" : ` → ${b.evolution} en ${esc(b.nouvelle)}`}</li>`).join("")}</ul>
    ${(() => {
      // la division de son équipe : qui monte, qui descend, qui arrive
      const m = p.equipe != null ? mouvementsDeDivision(p, p.equipe) : null;
      if (!m) return "";
      const liste = (xs: string[]) => (xs.length ? xs.map(esc).join(", ") : "personne");
      return `<details class="mouvements"><summary>Montées et descentes en ${esc(m.division)}</summary>
        <p><b>Montent</b> : ${liste(m.montent)}</p><p><b>Descendent</b> : ${liste(m.descendent)}</p><p><b>Arrivent</b> : ${liste(m.arrivent)}</p></details>`;
    })()}
    <button class="principal" data-action="saison-suivante">Commencer la saison ${libelleSaison((p.saison ?? 0) + 1)} →</button>
  </div>`;
}

/** palmarès des équipes du club, saison après saison */
function blocPalmares(p: Partie): string {
  const palmares = p.palmares ?? [];
  if (!palmares.length) return "";
  const saisons = [...new Set(palmares.map(x => x.saison))].sort((a, b) => b - a);
  const numeros = [...new Set(palmares.map(x => x.equipe))].sort((a, b) => a - b);
  return `<section class="carte"><h2>Palmarès des équipes</h2>
    <table class="table-tournois"><tr><th>Saison</th>${numeros.map(n => `<th>Équipe ${n}</th>`).join("")}</tr>
    ${saisons.map(s => `<tr><td>${libelleSaison(s)}</td>${numeros.map(n => {
      const b = palmares.find(x => x.saison === s && x.equipe === n);
      return `<td>${b ? `${esc(b.division)} · ${b.rang}e${b.evolution === "montée" ? " ↑" : b.evolution === "descente" ? " ↓" : ""}` : "–"}</td>`;
    }).join("")}</tr>`).join("")}</table></section>`;
}

/** l'aide de premier lancement, une étape à la fois */
function fenetreAide(n: number): string {
  const e = ETAPES_AIDE[n];
  return `<div class="voile aide-voile">
    <div class="fenetre aide" role="dialog" aria-modal="true" aria-labelledby="titre-aide" data-stop>
      <div class="discret">${n + 1} / ${ETAPES_AIDE.length}</div>
      <h2 id="titre-aide">${esc(e.titre)}</h2>
      <p>${esc(e.texte)}</p>
      <div class="boutons">
        ${n > 0 ? `<button data-action="aide-precedente">Précédent</button>` : ""}
        ${n < ETAPES_AIDE.length - 1 ? `<button class="principal" data-action="aide-suivante">Suivant</button><button data-action="aide-fermer">Passer</button>`
          : `<button class="principal" data-action="aide-fermer">C'est parti !</button>`}
      </div>
    </div>
  </div>`;
}

/** à propos du jeu : d'où viennent les données réelles, ce qui est inventé, comment demander un retrait */
function fenetreAPropos(): string {
  return `<div class="voile" data-action="fermer-a-propos">
    <div class="fenetre a-propos" role="dialog" aria-modal="true" aria-labelledby="titre-a-propos" data-stop>
      <h2 id="titre-a-propos">À propos et données</h2>
      <p><b>Gabiste Simulateur</b> est un jeu de carrière de badminton au Grenoble Alpes Badminton. C'est un projet indépendant et non officiel : ce n'est pas un produit de la FFBaD, de la ligue Auvergne-Rhône-Alpes ni du comité de l'Isère.</p>
      <p class="discret">Version ${esc(VERSION)} (bêta). Un bug, une idée ? Dis-le sur <a href="${DEPOT}/issues" target="_blank" rel="noopener">le dépôt du projet</a>.</p>
      <details><summary>Nouveautés</summary>${NOUVEAUTES.map(v => `<p><b>${esc(v.version)}</b> <span class="discret">· ${esc(v.date)}</span></p><ul>${v.points.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}</details>
      <h3>Les données réelles</h3>
      <ul>
        <li><b>myffbad (FFBaD)</b> : classements, cotes et résultats publics des joueurs de la ligue et des membres du club. Un profil rendu privé par son titulaire n'apparaît jamais sous son nom.</li>
        <li><b>ICBaD (FFBaD)</b> : poules, calendriers et lieux des interclubs 2026-2027, sans aucune composition nominative.</li>
        <li><b>Comité Isère Badminton</b> : circuits jeunes et championnats départementaux. <b>Ligue AURA</b> : championnats régionaux.</li>
      </ul>
      <h3>Ce qui est inventé</h3>
      <p>Tout le reste est de la fiction : niveaux réels, styles de jeu, amitiés, messages, conversations, résultats des matchs simulés, nouveaux adhérents. Rien de tout cela ne décrit les personnes réelles.</p>
      <h3>Ta partie</h3>
      <p>Elle est enregistrée uniquement dans ton navigateur : rien n'est envoyé nulle part. Pense à l'exporter de temps en temps pour la garder de côté.</p>
      <h3>Demander un retrait</h3>
      <p>Tu figures dans le jeu et tu ne le souhaites pas ? Ouvre une demande sur <a href="${DEPOT}/issues" target="_blank" rel="noopener">le dépôt du projet</a> : ton nom sera retiré à la mise à jour suivante. Ces demandes sont publiques, indique seulement le nom à retirer.</p>
      <div class="boutons"><button class="principal" data-action="fermer-a-propos">Fermer</button></div>
    </div>
  </div>`;
}

/** la sauvegarde n'a pas pu être chargée : la garder, essayer la copie de secours, ou repartir (sur confirmation) */
function ecranRecuperation(c: Chargement): string {
  const secours = chargerSecours();
  return `<main class="accueil erreur-affichage">
    <h1>Ta sauvegarde n'a pas pu être chargée</h1>
    <p>Rien n'est effacé : elle est toujours dans le navigateur. Raison : <b>${esc(c.probleme ?? "inconnue")}</b>.</p>
    <div class="boutons">
      ${c.brut ? `<button class="principal" data-action="telecharger-brut">Télécharger la sauvegarde telle quelle</button>` : ""}
      ${secours ? `<button data-action="essayer-secours">Reprendre la copie de secours (${esc(secours.joueur.nom)}, ${dateLongue(secours.date)})</button>` : ""}
      <button data-action="abandonner-sauvegarde">Commencer une nouvelle partie</button>
    </div>
    <p class="discret">La sauvegarde téléchargée pourra être réimportée après une mise à jour du jeu (écran d'accueil, « Reprendre une partie depuis un fichier »).</p>
  </main>`;
}

function rendre() {
  poserMatieres();
  const actif = document.activeElement as HTMLInputElement | null;
  const idActif = actif?.id, curseur = actif?.selectionStart ?? null;
  try {
    racine.innerHTML = (recuperation ? ecranRecuperation(recuperation) : partie ? ecranPartie(partie) : ecranNouvellePartie()) + (aPropos ? fenetreAPropos() : "") + (aide != null && partie && !aPropos ? fenetreAide(aide) : "");
  } catch (e) {
    // plutôt qu'un écran vide : l'erreur, et de quoi sauver la partie
    console.error(e);
    racine.innerHTML = `<main class="accueil erreur-affichage">
      <h1>Oups, l'affichage a planté</h1>
      <p>Ta partie n'est pas perdue : elle est toujours enregistrée dans le navigateur. Exporte-la pour la garder de côté, puis recharge la page après la prochaine mise à jour du jeu.</p>
      <pre class="discret">${esc(String((e as Error)?.stack ?? e)).slice(0, 600)}</pre>
      <div class="boutons"><button class="principal" data-action="exporter">Exporter ma sauvegarde</button></div>
    </main>`;
  }
  // une conversation s'ouvre sur ses derniers messages
  racine.querySelector(".tel-fil")?.scrollTo(0, 1e6);
  racine.querySelector(".lecture")?.scrollTo(0, 1e6);
  if (idActif) {
    const el = document.getElementById(idActif) as HTMLInputElement | null;
    if (el) { el.focus(); if (curseur != null && "setSelectionRange" in el) el.setSelectionRange(curseur, curseur); }
  }
}

// ---------------------------------------------------------------- actions sur le programme

/** applique une modification au programme : semaine type (`type-<jour>`) ou jour précis (`date-<AAAA-MM-JJ>`) */
function modifierProgramme(p: Partie, cible: string, f: (creneaux: string[], perso: SeanceProgrammee[]) => [string[], SeanceProgrammee[]]): Partie {
  if (cible.startsWith("type-")) {
    const js = Number(cible.slice(5));
    const [creneaux, perso] = f(p.programme.creneaux, p.programme.perso[js] ?? []);
    return definirProgramme(p, { ...p.programme, creneaux, perso: { ...p.programme.perso, [js]: perso } });
  }
  const date = cible.slice(5);
  const actuel = programmeDuJour(p, date);
  const [creneaux, perso] = f(actuel.creneaux, actuel.perso);
  return definirJour(p, date, { creneaux, perso });
}

// ---------------------------------------------------------------- événements

/** exécute une avancée dans le temps, puis montre le bilan : résultats de tournoi et événements marquants */
/** ce qui concerne le joueur dans le journal : ses interclubs (pas ceux des autres équipes), les vrais tournants de ses relations */
function concerneLeJoueur(q: Partie, e: Evenement): boolean {
  if (e.type === "interclubs") return e.texte.startsWith("Tes matchs") || e.texte.startsWith("Interclubs demain") || (q.equipe != null && e.texte.includes(`équipe ${q.equipe} :`));
  if (e.type === "relation") return /accepte désormais|n'a plus envie|Verre|verre|sortie|rejoins/.test(e.texte);
  return ["classement", "objectif", "creneau", "saison", "tirage", "succes", "progres"].includes(e.type) || (e.type === "inscription" && !/validée/.test(e.texte));
}

/** exécute une avancée dans le temps, puis montre le bilan : résultats de tournoi, événements marquants (les majeurs d'abord), messages à ne pas manquer */
function avancer(p: Partie, f: (p: Partie) => Partie, avecResultats = true) {
  const nbResultats = p.resultats.length, nbJournal = p.journal.length;
  coches.clear();
  agir(() => f(p));
  const q = partie!;
  const resultats = avecResultats ? q.resultats.slice(nbResultats) : [];
  const evenements = q.journal.slice(nbJournal).filter(e => concerneLeJoueur(q, e)).sort((a, b) => Number(estMajeur(b)) - Number(estMajeur(a)));
  const messages = evenementsMajeurs(p, q).messages;
  if (resultats.length || evenements.length || messages.length) { bilan = { resultats, evenements, messages }; rendre(); }
}

function surClic(ev: Event) {
  const cibleClic = ev.target as HTMLElement;
  const el = cibleClic.closest<HTMLElement>("[data-action]");
  // le match se joue : on regarde, ou on passe
  if (direct) { ev.preventDefault(); if (el?.dataset.action === "passer-direct") direct.finir(); return; }
  if (!el || el.tagName === "SELECT" || (el as HTMLInputElement).type === "checkbox") return;
  // un clic dans la fenêtre ne la ferme pas, sauf sur son bouton
  if (el.classList.contains("voile") && cibleClic.closest("[data-stop]")) return;
  // la fenêtre « À propos et données », depuis n'importe quel écran
  if (el.dataset.action === "a-propos") { aPropos = true; return rendre(); }
  if (el.dataset.action === "fermer-a-propos") { aPropos = false; return rendre(); }
  // l'aide : chaque étape montre l'onglet dont elle parle
  const etapeAide = (n: number | null) => {
    aide = n;
    if (n != null) { onglet = ETAPES_AIDE[n].onglet; if (ETAPES_AIDE[n].club) sousOngletClub = ETAPES_AIDE[n].club!; }
    else { onglet = "accueil"; localStorage.setItem(CLE_AIDE_VUE, "1"); }
    rendre();
  };
  if (el.dataset.action === "aide") return etapeAide(0);
  if (el.dataset.action === "aide-suivante" && aide != null) return etapeAide(Math.min(ETAPES_AIDE.length - 1, aide + 1));
  if (el.dataset.action === "aide-precedente" && aide != null) return etapeAide(Math.max(0, aide - 1));
  if (el.dataset.action === "aide-fermer") return etapeAide(null);
  // l'écran de récupération d'une sauvegarde illisible
  if (recuperation) {
    if (el.dataset.action === "telecharger-brut" && recuperation.brut) telechargerBrut(recuperation.brut);
    if (el.dataset.action === "essayer-secours") {
      const secours = chargerSecours();
      if (secours) { recuperation = null; sauver(secours); }
    }
    if (el.dataset.action === "abandonner-sauvegarde" && confirm("Effacer la sauvegarde illisible et commencer une nouvelle partie ? Pense à la télécharger d'abord.")) {
      effacer(); recuperation = null; rendre();
    }
    return;
  }
  const p = partie;
  if (!p) return;
  const t = el.dataset.tournoi!;
  switch (el.dataset.action) {
    case "parcours":
      onglet = "joueur"; parcoursOuvert = true;
      if (el.dataset.theme) themeOuvert = el.dataset.theme as ThemeParcours;
      return rendre();
    case "renforcer-atout": return agir(() => renforcerAtout(p, el.dataset.atout as Atout));
    case "fiche-joueur": parcoursOuvert = false; return rendre();
    case "onglet": parcoursOuvert = false; onglet = el.dataset.onglet as Onglet; message = null; limiteTournois = PAS_TOURNOIS; return rendre();
    case "plus-tournois": limiteTournois += PAS_TOURNOIS; return rendre();
    case "boite-fil": filChoisi = el.dataset.fil!; return agir(() => lireFil(p, el.dataset.fil!));
    case "boite-filtre": filtreBoite = el.dataset.valeur as typeof filtreBoite; return rendre();
    case "mois": mois = el.dataset.mois!; return rendre();
    case "phase": phaseJournee = el.dataset.phase!; return rendre();
    case "nav-club":
      onglet = "club";
      sousOngletClub = el.dataset.valeur as "joueurs" | "relations" | "interclubs";
      if (sousOngletClub === "interclubs" && p.equipe != null) equipeIC = p.equipe;
      return rendre();
    case "theme": {
      const clair = document.documentElement.dataset.theme !== "clair";
      if (clair) document.documentElement.dataset.theme = "clair"; else delete document.documentElement.dataset.theme;
      localStorage.setItem("gabiste-simulateur:theme", clair ? "clair" : "sombre");
      return rendre();
    }
    case "sous-onglet-club":
      sousOngletClub = el.dataset.valeur as "joueurs" | "relations" | "interclubs";
      if (sousOngletClub === "interclubs" && p.equipe != null) equipeIC = p.equipe;
      return rendre();
    case "club-genre": filtresClub.genre = el.dataset.valeur as "tous" | Genre; filtresClub.limite = 50; return rendre();
    case "club-categorie": filtresClub.categorie = el.dataset.valeur as "tous" | "adultes" | "jeunes"; filtresClub.limite = 50; return rendre();
    case "club-tri": filtresClub.tri = el.dataset.valeur as Discipline; return rendre();
    case "club-plus": filtresClub.limite += 50; return rendre();
    case "voir-equipe": onglet = "club"; sousOngletClub = "interclubs"; equipeIC = Number(el.dataset.equipe); rencontreOuverte = null; return rendre();
    case "voir-rencontre": rencontreOuverte = rencontreOuverte === el.dataset.rencontre ? null : el.dataset.rencontre!; return rendre();
    case "affichage": affichageTournois = el.dataset.affichage as "detail" | "tableau"; return rendre();
    case "deplier": tournoiDeplie = tournoiDeplie === t ? null : t; return rendre();
    case "voir-tournoi": {
      ev.preventDefault();
      Object.assign(filtres, { inscrits: true });
      affichageTournois = "tableau"; tournoiDeplie = t; limiteTournois = 1000;
      return rendre();
    }
    case "suivi": disciplineSuivi = el.dataset.discipline as Discipline; return rendre();
    case "resultats": disciplineResultats = el.dataset.discipline as Discipline; return rendre();
    case "choisir-jour": jourChoisi = el.dataset.date!; return rendre();
    case "jour-type": retenirAvantModif(p); return agir(() => definirJour(p, el.dataset.date!, null));
    case "oublier-comparaison": avantModif = null; return rendre();
    case "suivante": phaseJournee = null; return avancer(p, avancerJusquAuLundi);
    case "jour": return avancer(p, avancerJour);
    case "jusquau": phaseJournee = null; return avancer(p, avancerJusquAuTournoi);
    case "commencer-match": case "continuer-match": case "finir-match": {
      const plan = lirePlan(), a = el.dataset.action;
      phaseJournee = null;
      return jouerEnDirect(p, () => (a === "commencer-match" ? commencerMatch(p, plan) : a === "continuer-match" ? continuerMatch(p, plan) : finirMatch(p, plan)));
    }
    case "match-dun-coup": { const plan = lirePlan(); phaseJournee = null; agir(() => finirMatch(p, plan)); racine.querySelector(".bandeau-resultat")?.scrollIntoView({ block: "start" }); return; }
    case "placer-point": return agir(() => placerPointJoueur(p, el.dataset.attribut as Attribut));
    case "jouer-ic": return agir(() => jouerProchainMatchIC(p));
    case "match-ic": return agir(() => jouerMatchSuivantIC(p));
    case "aller-ic": return agir(() => allerAMonMatchIC(p));
    case "terminer-ic": {
      // « jouer tous mes matchs » dévoile la fin de la journée ; « terminer » l'applique
      if (p.journeeIC && p.journeeIC.revele < p.journeeIC.ordre.length) {
        let q = p;
        while (prochainMatchICDuJoueur(q)) q = jouerProchainMatchIC(q);
        return agir(() => jouerProchainMatchIC(q));
      }
      return avancer(p, terminerJourneeIC, false);
    }
    case "terminer-journee": {
      // « jouer tous mes matchs » révèle la fin de la journée ; « terminer » l'applique
      if (prochainMatchDuJoueur(p)) {
        let q = p;
        while (prochainMatchDuJoueur(q)) q = jouerProchainMatch(q);
        return agir(() => q);
      }
      return avancer(p, terminerJournee, false);
    }
    case "fermer-bilan": bilan = null; return rendre();
    case "saison-suivante": mois = null; jourChoisi = null; onglet = "accueil"; return agir(() => saisonSuivante(p));
    case "telephone": Object.assign(telephone, { ouvert: !telephone.ouvert, app: null, fil: null }); nouveauxMessages = []; return rendre();
    case "tel-app": Object.assign(telephone, { app: el.dataset.canal as Canal, fil: null }); return rendre();
    case "tel-retour": Object.assign(telephone, { app: null, fil: null }); return rendre();
    case "tel-fil": telephone.fil = el.dataset.fil!; return agir(() => lireFil(p, el.dataset.fil!));
    case "tel-ouvrir":
      Object.assign(telephone, { ouvert: true, app: el.dataset.canal as Canal, fil: el.dataset.fil! }); nouveauxMessages = []; bilan = null;
      return agir(() => lireFil(p, el.dataset.fil!));
    case "notif-fermer": nouveauxMessages = []; return rendre();
    case "tel-repondre": return agir(() => repondre(p, el.dataset.id!, el.dataset.choix!));
    case "tel-sondage": return agir(() => voterSondage(p, el.dataset.id!, el.dataset.date!));
    case "commencer-rencontre": {
      const compo = prochaineRencontreEquipes(p)?.capitaine ? lireComposition("equipes-jour") : undefined;
      return agir(() => commencerRencontreEquipes(p, compo));
    }
    case "match-equipes": return agir(() => matchSuivantEquipes(p));
    case "mon-match-equipes": return agir(() => matchSuivantEquipes(p, true));
    case "rencontre-equipes": {
      if (rencontreEnCoursEquipes(p)) return avancer(p, q => jouerRencontreDuJourEquipes(q), false);
      const prochaine = prochaineRencontreEquipes(p);
      const compo = prochaine?.capitaine ? lireComposition("equipes-jour") : undefined;
      return avancer(p, q => jouerRencontreDuJourEquipes(q, compo));
    }
    case "terminer-equipes": return avancer(p, terminerJourneeEquipes);
    // depuis la fenêtre de pause : on répond sans la fermer
    case "bilan-repondre": return agir(() => repondre(p, el.dataset.id!, el.dataset.choix!));
    case "tel-verre": return agir(() => proposerVerre(p));
    case "tel-plan":
      Object.assign(telephone, { ouvert: true, app: "whatsapp", fil: "coach-jordan" }); nouveauxMessages = [];
      return agir(() => lireFil(demanderPlan(p), "coach-jordan"));
    case "demande-creneaux": {
      const ids = [...document.querySelectorAll<HTMLInputElement>('input[name="demande-creneau"]:checked')].map(x => x.value);
      Object.assign(telephone, { ouvert: true, app: "whatsapp", fil: "coach-jordan" }); nouveauxMessages = [];
      return agir(() => lireFil(demanderChangementCreneaux(p, ids), "coach-jordan"));
    }
    case "f-ville": filtres.ville = el.dataset.ville && filtres.ville !== el.dataset.ville ? el.dataset.ville : null; return rendre();
    case "f-defaut":
      Object.assign(filtres, { disciplines: new Set(DISCIPLINES), niveaux: null, ouvert: true, bientot: true, places: false, inscrits: false, rayon: 100, mois: "", ville: null, recherche: "" });
      limiteTournois = PAS_TOURNOIS;
      return rendre();
    case "inscrire": {
      const choix = [...(coches.get(t) ?? inscriptionA(p, t)?.disciplines ?? [])];
      const partenaires = partenairesChoisis.get(t) ?? {};
      coches.delete(t); partenairesChoisis.delete(t);
      return agir(() => inscrire(p, t, choix, partenaires));
    }
    case "desinscrire": coches.delete(t); return agir(() => desinscrire(p, t));
    case "monter-equipe": {
      const ids = [...document.querySelectorAll<HTMLSelectElement>(`select.choix-coequipier[data-tournoi="${t}"]`)].map(s => s.value).filter(Boolean);
      return agir(() => monterEquipe(p, t, ids));
    }
    case "quitter-equipe": return agir(() => quitterEquipe(p, t));
    case "aller-composer": onglet = "accueil"; telephone.ouvert = false; rendre(); racine.querySelector("#a-composer")?.scrollIntoView({ block: "start" }); return;
    case "composer-equipe": return agir(() => definirCompositionEquipe(p, t, lireComposition(t)));
    case "composer-ic": {
      const rid = el.dataset.rencontre!;
      return agir(() => definirCompositionIC(p, rid, lireComposition(`ic-${rid}`) as CompositionIC));
    }
    case "retirer-perso": {
      const i = Number(el.dataset.i);
      retenirAvantModif(p);
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [c, perso.filter((_, k) => k !== i)]));
    }
    case "exporter": return exporter(p);
    case "nouvelle":
      if (confirm("Abandonner cette partie et en commencer une nouvelle ? Pense à l'exporter si tu veux la garder.")) {
        effacer(); partie = null; coches.clear(); mois = null; jourChoisi = null; onglet = "accueil";
        Object.assign(telephone, { ouvert: false, app: null, fil: null }); nouveauxMessages = []; rendre();
      }
      return;
  }
}

function surChangement(ev: Event) {
  const el = ev.target as HTMLInputElement | HTMLSelectElement;
  const p = partie;
  // un filtre change : la liste des tournois repart du début
  if (el.dataset.action?.startsWith("f-")) limiteTournois = PAS_TOURNOIS;
  // un choix dans un éditeur de composition : moyennes et hiérarchie recalculées sur place, sans rien envoyer
  if (el.classList.contains("choix-compo")) {
    const table = el.closest<HTMLTableElement>("table.editeur-compo");
    if (table) majMoyennesCompo(table);
    return;
  }
  if (el.id === "import" && el instanceof HTMLInputElement && el.files?.[0]) {
    importer(el.files[0]).then(sauver).catch(e => { message = (e as Error).message; rendre(); });
    return;
  }
  if (!p) return;
  switch (el.dataset.action) {
    case "creneau": {
      const id = el.dataset.id!, coche = (el as HTMLInputElement).checked;
      retenirAvantModif(p);
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [coche ? [...c, id] : c.filter(x => x !== id), perso]));
    }
    case "ajouter-perso": {
      if (!el.value) return;
      const id = el.value;
      const duree = EXERCICES_PERSO.find(e => e.id === id)?.duree;
      retenirAvantModif(p);
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [c, [...perso, { id, ...(duree ? { duree } : {}) }]]));
    }
    case "cocher": {
      const t = el.dataset.tournoi!, d = el.dataset.discipline as Discipline;
      const s = new Set(coches.get(t) ?? inscriptionA(p, t)?.disciplines ?? []);
      message = null;
      if ((el as HTMLInputElement).checked) s.add(d); else s.delete(d);
      if (s.size > 2) { message = "2 disciplines au plus par tournoi."; s.delete(d); }
      coches.set(t, s);
      return rendre();
    }
    case "f-discipline": case "f-niveau": case "f-ouvert": case "f-bientot": case "f-places": case "f-inscrits": {
      const coche = (el as HTMLInputElement).checked, v = el.dataset.valeur;
      if (el.dataset.action === "f-discipline") { if (coche) filtres.disciplines.add(v as Discipline); else filtres.disciplines.delete(v as Discipline); }
      else if (el.dataset.action === "f-niveau") {
        const n = new Set(niveauxActifs(p));
        if (coche) n.add(v as Niveau); else n.delete(v as Niveau);
        filtres.niveaux = n;
      }
      else if (el.dataset.action === "f-ouvert") filtres.ouvert = coche;
      else if (el.dataset.action === "f-bientot") filtres.bientot = coche;
      else if (el.dataset.action === "f-places") filtres.places = coche;
      else filtres.inscrits = coche;
      return rendre();
    }
    case "partenaire": {
      const t = el.dataset.tournoi!, d = el.dataset.discipline as Discipline;
      partenairesChoisis.set(t, { ...partenairesChoisis.get(t), [d]: el.value });
      if (!coches.has(t)) coches.set(t, new Set(inscriptionA(p, t)?.disciplines ?? []));
      return rendre();
    }
    case "f-rayon": filtres.rayon = Number(el.value); return rendre();
    case "f-mois": filtres.mois = el.value; return rendre();
    case "f-recherche": filtres.recherche = el.value.trim(); return rendre();
  }
}

function surEnvoi(ev: Event) {
  const form = ev.target as HTMLFormElement;
  if (form.id !== "form-nouvelle") return;
  ev.preventDefault();
  const donnees = new FormData(form);
  const nom = String(donnees.get("nom") || "Moi").trim();
  const genre = donnees.get("genre") as Genre;
  const profil = (donnees.get("profil") as Profil | null) ?? "etudiant";
  const style = (donnees.get("style") as StyleJeu | null) ?? undefined;
  const graine = Math.floor(Math.random() * 2 ** 31);
  const incarne = String(donnees.get("incarne") || "");
  onglet = "accueil";
  // la toute première partie : l'aide s'ouvre
  if (!localStorage.getItem(CLE_AIDE_VUE)) aide = 0;
  // la saison se prépare (quelques secondes sur un téléphone) : un écran d'attente d'abord
  racine.innerHTML = `<main class="accueil"><h1>Gabiste Simulateur</h1><p class="sous-titre">Préparation de la saison 2026-2027… calendrier, interclubs, effectif du club.</p></main>`;
  setTimeout(() => {
    try {
      sauver(incarne ? incarnerMembre(incarne, graine) : nouvellePartie({ nom, genre, attributs: attributsDeDepart(genre, profil), profil, style }, graine));
    } catch (e) {
      message = (e as Error).message;
      rendre();
    }
  }, 30);
}

function surTouche(ev: KeyboardEvent) {
  if (direct) { if (ev.key === "Escape") direct.finir(); return; }
  if (ev.key === "Escape" && aide != null) { aide = null; localStorage.setItem(CLE_AIDE_VUE, "1"); rendre(); return; }
  if (ev.key === "Escape" && aPropos) { aPropos = false; rendre(); return; }
  if (ev.key === "Escape" && bilan) { bilan = null; rendre(); }
  else if (ev.key === "Escape" && telephone.ouvert) { telephone.ouvert = false; rendre(); }
  const el = ev.target as HTMLElement;
  if ((ev.key === "Enter" || ev.key === " ") && el.getAttribute?.("role") === "button" && el.dataset?.action) {
    ev.preventDefault();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
}

export function demarrer(el: HTMLElement) {
  racine = el;
  // thème sombre par défaut ; le clair si le joueur l'a choisi
  if (localStorage.getItem("gabiste-simulateur:theme") === "clair") document.documentElement.dataset.theme = "clair";
  racine.addEventListener("click", surClic);
  racine.addEventListener("change", surChangement);
  racine.addEventListener("input", ev => {
    const el = ev.target as HTMLInputElement;
    if (el.dataset.action === "f-recherche") { filtres.recherche = el.value.trim(); limiteTournois = PAS_TOURNOIS; rendre(); }
    if (el.dataset.action === "club-recherche") { filtresClub.recherche = el.value.trim(); filtresClub.limite = 50; rendre(); }
  });
  racine.addEventListener("submit", surEnvoi);
  document.addEventListener("keydown", surTouche);
  rendre();
}
