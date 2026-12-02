/**
 * Interface du jeu, en trois onglets :
 * - Accueil : classement, forme, objectif en cours, calendrier du mois, attributs, journal ;
 * - Entraînement : semaine type, et réglage jour par jour sur le calendrier du mois ;
 * - Tournois : inscriptions pour toute la saison, résultats.
 * Après chaque semaine, une fenêtre résume les tournois joués et les événements marquants.
 * Tout l'état vit dans la partie (moteur) ; l'interface l'affiche et lui envoie les actions.
 */
import { ATTRIBUTS, INFOS_ATTRIBUTS, attributsUniformes, type FamilleAttribut } from "../moteur/attributs.ts";
import {
  DEBUT_SAISON, FIN_SAISON, clotureInscriptions, dateDuTableau, ouvertureInscriptions, peutSInscrire, plageSeries, plusJours, type Tournoi,
} from "../moteur/calendrier.ts";
import { CLASSEMENTS, type Classement } from "../moteur/classements.ts";
import { CRENEAUX_GAB, OBJECTIFS_CLUB, type Genre } from "../moteur/club.ts";
import { PARAMETRES_FORME, chargeSeance } from "../moteur/forme.ts";
import { DISCIPLINES, SEUILS_COTE, type Discipline } from "../moteur/niveau.ts";
import {
  avancerSemaine, definirJour, definirProgramme, desinscrire, etatInscription, inscriptionA, inscrire,
  lectureForme, modifiable, nouvellePartie, planDuJour, profilAcces, programmeDuJour, semaineAVenir, tournoiDe, tournoisAVenir,
  type EtatInscription, type Evenement, type Partie, type ResultatTableau,
} from "../moteur/partie.ts";
import { CATALOGUE, chargeDe, typeSeance, type FamilleSeance, type SeanceProgrammee } from "../moteur/seances.ts";
import { charger, effacer, enregistrer, exporter, importer } from "./sauvegarde.ts";

type Onglet = "accueil" | "entrainement" | "tournois";

let partie: Partie | null = charger();
let racine: HTMLElement;
let onglet: Onglet = "accueil";
/** mois affiché dans les calendriers (AAAA-MM) */
let mois: string | null = null;
/** jour sélectionné dans le calendrier de l'onglet Entraînement */
let jourChoisi: string | null = null;
/** disciplines cochées par tournoi avant l'inscription */
const coches = new Map<string, Set<Discipline>>();
let seulementAccessibles = true;
let message: string | null = null;
/** bilan de la semaine écoulée, affiché dans une fenêtre */
let bilan: { resultats: ResultatTableau[]; evenements: Evenement[] } | null = null;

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
const NOMS_FAMILLES_SEANCES: Record<FamilleSeance, string> = {
  "cardio": "Cardio", "vitesse-force": "Vitesse, force, mobilité", "multivolants": "Multivolants", "routines": "Routines",
  "jeu": "Jeu", "formats": "Formats", "hors-terrain": "Hors terrain", "competition": "Compétition",
};
const NOMS_FAMILLES_ATTRIBUTS: Record<FamilleAttribut, string> = { technique: "Technique", frappes: "Frappes", physique: "Physique", mental: "Mental" };
const JOURS_SEMAINE_TYPE = [1, 2, 3, 4, 5, 6, 0];
const signe = (n: number) => `${n >= 0 ? "+" : ""}${n}`;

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
  partie = p;
  enregistrer(p);
  rendre();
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

/** le D7 de départ : technique 54, physique 52, mental 50 */
const PROFIL_DEPART = {
  ...attributsUniformes(54), explosivite: 52, endurance: 52, recuperation: 52, deplacement: 52, lectureJeu: 50, sangFroid: 50,
};

function ecranNouvellePartie(): string {
  return `
  <main class="accueil">
    <h1>Gabiste Simulateur</h1>
    <p class="sous-titre">Tu arrives au Grenoble Alpes Badminton, classé D7. Objectif : l'équipe 1, puis le Top 12.</p>
    <form id="form-nouvelle" class="carte">
      <label>Nom du joueur <input name="nom" required maxlength="30" value="Moi"></label>
      <fieldset class="genre">
        <legend>Genre</legend>
        <label><input type="radio" name="genre" value="homme" checked> Homme</label>
        <label><input type="radio" name="genre" value="femme"> Femme</label>
      </fieldset>
      <button class="principal" type="submit">Commencer la saison 2026-2027</button>
    </form>
    <label class="lien">Reprendre une partie depuis un fichier <input type="file" id="import" accept=".json,application/json" hidden></label>
  </main>`;
}

// ---------------------------------------------------------------- blocs communs

function barre(valeur: number, max = 100, classe = "") {
  return `<span class="barre ${classe}"><span style="width:${Math.max(0, Math.min(100, (valeur / max) * 100))}%"></span></span>`;
}

function blocClassement(p: Partie): string {
  const seuils = SEUILS_COTE[p.joueur.genre === "homme" ? "H" : "F"];
  return `<section class="carte classements">
    <h2>Classement</h2>
    <div class="trois">
      ${DISCIPLINES.map(d => {
        const attente = p.pointsEnAttente[d];
        const suivant = CLASSEMENTS[CLASSEMENTS.indexOf(p.classements[d]) + 1] as Exclude<Classement, "NC"> | undefined;
        const manque = suivant ? seuils[d][suivant] - p.cotes[d] : null;
        return `<div class="discipline">
          <div class="etiquette">${NOMS_DISCIPLINES[d]}</div>
          <div class="classement">${p.classements[d]}</div>
          <div class="cote">${p.cotes[d]} pts${attente ? ` <span class="${attente > 0 ? "plus" : "moins"}">${signe(attente)} en attente</span>` : ""}</div>
          ${manque != null ? `<div class="discret">${suivant} à ${manque} pts</div>` : ""}
        </div>`;
      }).join("")}
    </div>
    <p class="discret">Les points des tournois sont comptés dans la nuit du mercredi au jeudi.</p>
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

function blocForme(p: Partie): string {
  const l = lectureForme(p);
  const [etat, ton] = etatForme(l.forme, l.fatigue, l.condition);
  return `<section class="carte forme">
    <h2>Forme</h2>
    <div class="forme-principale"><span class="valeur">${Math.round(l.forme)}</span><span class="pastille ${ton}">${etat}</span></div>
    <div class="ligne"><span>Condition</span>${barre(l.condition, 120, "condition")}<span class="num">${Math.round(l.condition)}</span></div>
    <div class="ligne"><span>Fatigue</span>${barre(l.fatigue, 120, "fatigue")}<span class="num">${Math.round(l.fatigue)}</span></div>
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
    detail = "La sélection en équipe d'interclubs arrive dans une prochaine version.";
  }
  return `<section class="carte objectif">
    <h2>Objectif en cours</h2>
    <div class="titre-objectif">${esc(o.nom)}</div>
    ${o.debloque ? `<div class="discret">Débloque ${esc(o.debloque)}.</div>` : ""}
    <p>${detail}</p>
  </section>`;
}

function blocAttributs(p: Partie): string {
  const familles = [...new Set(ATTRIBUTS.map(a => INFOS_ATTRIBUTS[a].famille))];
  return `<section class="carte attributs">
    <h2>Attributs</h2>
    ${familles.map(f => `<div class="famille"><h3>${NOMS_FAMILLES_ATTRIBUTS[f]}</h3>${ATTRIBUTS.filter(a => INFOS_ATTRIBUTS[a].famille === f).map(a => {
      const v = p.etat.attributs[a], gain = v - p.attributsDebutSaison[a];
      return `<div class="ligne" title="${esc(INFOS_ATTRIBUTS[a].description)}"><span>${INFOS_ATTRIBUTS[a].nom}</span>${barre(v - 30, 60)}<span class="num">${v.toFixed(1)}</span><span class="gain ${gain >= 0.05 ? "plus" : gain <= -0.05 ? "moins" : ""}">${Math.abs(gain) >= 0.05 ? `${gain > 0 ? "+" : ""}${gain.toFixed(1)}` : ""}</span></div>`;
    }).join("")}</div>`).join("")}
    <p class="discret">Progression depuis le début de la saison. Ce qui compte dans chaque tableau, à toi de le découvrir.</p>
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
  const ok = (x: string) => x >= DEBUT_SAISON.slice(0, 7) && x <= FIN_SAISON.slice(0, 7);
  return `<div class="nav-mois">
    <button data-action="mois" data-mois="${precedent}" ${ok(precedent) ? "" : "disabled"} aria-label="Mois précédent">‹</button>
    <b>${MOIS[mm - 1]} ${a}</b>
    <button data-action="mois" data-mois="${suivant}" ${ok(suivant) ? "" : "disabled"} aria-label="Mois suivant">›</button>
    ${m !== p.date.slice(0, 7) ? `<button class="lien-bouton" data-action="mois" data-mois="${p.date.slice(0, 7)}">Revenir à ce mois-ci</button>` : ""}
  </div>`;
}

/** calendrier du mois : séances prévues, tournois inscrits en couleur ; cliquable dans l'onglet Entraînement */
function calendrierMois(p: Partie, cliquable: boolean): string {
  const m = moisCourant(p);
  let debut = `${m}-01`;
  while (jourDe(debut).getUTCDay() !== 1) debut = plusJours(debut, -1);
  const cases: string[] = [];
  for (let d = debut; d.slice(0, 7) <= m || jourDe(d).getUTCDay() !== 1; d = plusJours(d, 1)) {
    const dansMois = d.slice(0, 7) === m;
    const dansSaison = d >= DEBUT_SAISON && d <= FIN_SAISON;
    if (!dansMois || !dansSaison) { cases.push(`<div class="case vide"></div>`); continue; }
    const plan = planDuJour(p, d);
    const actif = cliquable && !plan.passe;
    const classes = ["case", plan.passe ? "passe" : "", d === p.date ? "aujourdhui" : "", plan.tableau ? "avec-tournoi" : "",
      plan.treve ? "treve" : "", d === jourChoisi ? "choisi" : "", actif ? "cliquable" : ""].join(" ");
    const joues = p.resultats.filter(r => r.date === d);
    const contenu = plan.passe ? joues.map(r => `<div class="resultat-passe ${r.stade === "vainqueur" ? "gagne" : ""}">${esc(r.tableau)} : ${esc(stadeLisible(r.stade))}</div>`).join("") : [
      plan.tableau ? `<div class="etiquette-tournoi">${esc(plan.tableau.tournoi.nom)}<span>${plan.tableau.tirage ? `${esc(plan.tableau.tirage.nom)} · TS ${plan.tableau.tirage.teteDeSerie}/${plan.tableau.tirage.inscrits}` : NOMS_DISCIPLINES[plan.tableau.discipline]}</span></div>` : "",
      plan.treve ? `<div class="discret">Trêve</div>` : "",
      ...(plan.tableau ? [] : plan.seances.map(sp => `<div class="seance ${sp.id === "club-dirige" ? "club" : sp.id === "jeu-libre" ? "midi" : "perso"}">${esc(nomCourt(sp))}</div>`)),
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
  return `<section class="carte prochains">
    <h2>Mes prochains tournois</h2>
    ${prochains.length ? `<ul>${prochains.map(({ ins, t }) => `<li>
      <div><b>${dateCourte(t.date)}</b> · ${esc(t.nom)}</div>
      ${ins.disciplines.map(d => {
        const tirage = ins.tirages?.[d];
        return `<div class="discret">${NOMS_DISCIPLINES[d]} (${dateDuTableau(t, d) === t.date ? "samedi" : "dimanche"}) : ${tirage ? `<b>${esc(tirage.nom)}</b>, tête de série n°${tirage.teteDeSerie} sur ${tirage.inscrits}` : "tirage la semaine du tournoi"}</div>`;
      }).join("")}
    </li>`).join("")}</ul>` : `<p class="discret">Aucune inscription. Les inscriptions ouvrent 3 mois avant chaque tournoi : rendez-vous dans l'onglet Tournois.</p>`}
  </section>`;
}

function ongletAccueil(p: Partie): string {
  return `<div class="grille-accueil">
    <div class="colonne">
      ${blocClassement(p)}
      ${blocForme(p)}
      ${blocObjectif(p)}
      ${blocProchainsTournois(p)}
    </div>
    <div class="colonne large">
      <section class="carte">
        <h2>Calendrier du mois</h2>
        ${navigationMois(p)}
        ${calendrierMois(p, false)}
        <p class="discret">Le programme se règle dans l'onglet Entraînement, les tournois dans l'onglet Tournois.</p>
      </section>
      <div class="deux">
        ${blocAttributs(p)}
        ${blocJournal(p)}
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- onglet Entraînement

function optionsSeances(): string {
  const familles = [...new Set(CATALOGUE.map(s => s.famille))].filter(f => f !== "competition" && f !== "formats");
  return familles.map(f => `<optgroup label="${NOMS_FAMILLES_SEANCES[f]}">${CATALOGUE
    .filter(s => s.famille === f && !s.cibleLibre && s.id !== "jeu-libre")
    .map(s => `<option value="${s.id}">${esc(s.nom)} · ${s.duree} min</option>`).join("")}</optgroup>`).join("");
}

/** créneaux d'un jour de la semaine visibles par le joueur (accessibles, ou entraînements verrouillés) */
function creneauxDuJour(p: Partie, js: number) {
  const accessibles = new Set(CRENEAUX_GAB.filter(c => c.accessible(profilAcces(p))).map(c => c.id));
  return CRENEAUX_GAB.filter(c => c.jour === js && (!c.genre || c.genre === p.joueur.genre) && (accessibles.has(c.id) || c.seance === "club-dirige"))
    .sort((a, b) => a.debut.localeCompare(b.debut))
    .map(c => ({ c, ok: accessibles.has(c.id) }));
}

function editeurJour(p: Partie, js: number, creneauxCoches: string[], perso: SeanceProgrammee[], cible: string): string {
  return `${creneauxDuJour(p, js).map(({ c, ok }) => `<label class="creneau ${ok ? "" : "verrou"}" title="${esc(c.conditions)}">
      <input type="checkbox" data-action="creneau" data-cible="${cible}" data-id="${c.id}" ${creneauxCoches.includes(c.id) && ok ? "checked" : ""} ${ok ? "" : "disabled"}>
      <span>${c.seance === "jeu-libre" ? "Jeu libre" : "Club"} ${c.debut.replace(":", "h")}${ok ? "" : ` · ${esc(c.conditions)}`}</span>
    </label>`).join("")}
    ${perso.map((sp, i) => `<div class="perso">${esc(typeSeance(sp.id).nom)} <button class="retirer" data-action="retirer-perso" data-cible="${cible}" data-i="${i}" aria-label="Retirer">×</button></div>`).join("")}
    <select data-action="ajouter-perso" data-cible="${cible}"><option value="">+ séance perso</option>${optionsSeances()}</select>`;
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
      ${plan.tableau ? `<p class="avec-tournoi-texte">Tournoi : ${esc(plan.tableau.tournoi.nom)}, ${NOMS_DISCIPLINES[plan.tableau.discipline].toLowerCase()}. Pas d'entraînement ce jour-là.</p>` : ""}
      ${plan.seances.filter(s => s.theme).map(s => `<p class="discret">Thème de la séance du club : <b>${esc(s.theme!.nom)}</b></p>`).join("")}
      <div class="jour edition">${editeurJour(p, js, prog.creneaux, prog.perso, `date-${jour}`)}</div>
      ${plan.exception ? `<button data-action="jour-type" data-date="${jour}">Revenir à la semaine type</button>` : `<p class="discret">Modifier ce jour le règle à part, sans toucher à la semaine type.</p>`}
    </section>`;
  })() : `<section class="carte"><p class="discret">Clique sur un jour du calendrier pour le régler à part : une séance en plus, du repos avant un tournoi…</p></section>`;
  return `<div class="pile">
    <section class="carte programme">
      <h2>Semaine type</h2>
      <p class="discret">Appliquée chaque semaine, sauf aux jours réglés à part. Charge prévue cette semaine : <b>${Math.round(chargeSemaine(p))}</b> (optimum tenu dans la durée ≈ ${PARAMETRES_FORME.chargeRefHebdo}).</p>
      <div class="jours">${semaineType}</div>
    </section>
    <div class="grille-entrainement">
      <section class="carte">
        <h2>Le mois</h2>
        ${navigationMois(p)}
        ${calendrierMois(p, true)}
        <p class="legende"><span class="seance club">Club</span><span class="seance midi">Midi</span><span class="seance perso">Perso</span><span class="etiquette-tournoi">Tournoi inscrit</span><span><span class="marque">●</span> jour réglé à part</span></p>
      </section>
      <div>${panneauJour}</div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- onglet Tournois

const LIBELLES_ETAT: Record<EtatInscription, string> = {
  "ouverte": "", "pas-ouverte": "pas encore ouvert", "complet": "complet", "close": "clos", "hors-serie": "hors de mes séries", "absente": "",
};

function carteTournoi(p: Partie, t: Tournoi): string {
  const ins = inscriptionA(p, t.id);
  const inscrit = !!ins;
  const ouvertAModif = modifiable(p, t);
  const choix = coches.get(t.id) ?? new Set<Discipline>(ins?.disciplines ?? []);
  const etats = Object.fromEntries(t.disciplines.map(d => [d, etatInscription(p, t, d)])) as Record<Discipline, EtatInscription>;
  const cochable = (d: Discipline) => ouvertAModif && (etats[d] === "ouverte" || !!ins?.disciplines.includes(d));
  const accessible = t.disciplines.some(d => etats[d] !== "hors-serie");
  const modifie = inscrit && (choix.size !== ins!.disciplines.length || [...choix].some(d => !ins!.disciplines.includes(d)));
  const peutAgir = t.disciplines.some(cochable);
  const jour = (d: Discipline) => (dateDuTableau(t, d) === t.date ? "sam." : "dim.");
  const fenetre = p.date < ouvertureInscriptions(t) ? `Inscriptions à partir du ${dateCourte(ouvertureInscriptions(t))}`
    : ouvertAModif ? `Clôture le ${dateCourte(clotureInscriptions(t))}` : "Inscriptions closes";
  return `<div class="tournoi ${inscrit ? "inscrit" : ""} ${accessible ? "" : "ferme"}">
    <div class="titre-tournoi">
      <div><b>${esc(t.nom)}</b> <span class="discret">· ${dateCourte(t.date)} · séries ${plageSeries(t)} · ${fenetre}</span></div>
      <div>${t.gros ? `<span class="pastille gros" title="Les tableaux affichent complet avant la clôture">Gros tournoi</span> ` : ""}${inscrit ? `<span class="pastille ok">Inscrit</span>` : ""}</div>
    </div>
    <div class="disciplines">
      ${t.disciplines.map(d => {
        const tirage = ins?.tirages?.[d];
        const etiquette = tirage ? `<span class="tirage">${esc(tirage.nom)} · tête de série n°${tirage.teteDeSerie}/${tirage.inscrits}</span>`
          : LIBELLES_ETAT[etats[d]] && !ins?.disciplines.includes(d) ? `<span class="discret">${LIBELLES_ETAT[etats[d]]}</span>` : `<span class="discret">${t.inscrits[d]} inscrits</span>`;
        return `<label class="${cochable(d) ? "" : "verrou"}">
          <input type="checkbox" data-action="cocher" data-tournoi="${t.id}" data-discipline="${d}" ${choix.has(d) ? "checked" : ""} ${cochable(d) ? "" : "disabled"}>
          ${NOMS_DISCIPLINES[d]} <span class="jour-tableau">${jour(d)}</span> ${etiquette}</label>`;
      }).join("")}
      ${!ouvertAModif ? "" : inscrit
        ? `${modifie ? `<button data-action="inscrire" data-tournoi="${t.id}" ${choix.size ? "" : "disabled"}>Modifier</button>` : ""}<button data-action="desinscrire" data-tournoi="${t.id}">Se désinscrire</button>`
        : peutAgir ? `<button data-action="inscrire" data-tournoi="${t.id}" ${choix.size ? "" : "disabled"}>S'inscrire</button>` : ""}
    </div>
  </div>`;
}

function tableMatchs(r: ResultatTableau): string {
  return `<table class="matchs">${r.matchs.map(m => `<tr class="${m.victoire ? "v" : "d"}"><td>${esc(m.tour)}</td><td>${esc(m.adversaires)} <span class="discret">${m.cotesAdverses.join("/")}</span></td><td>${m.victoire ? "V" : "D"} ${m.score}</td><td class="discret">forme ${m.forme}</td><td class="num">${signe(m.points)}</td></tr>`).join("")}</table>`;
}

function blocResultats(p: Partie, nombre = 10): string {
  const derniers = p.resultats.slice(-nombre).reverse();
  if (!derniers.length) return `<section class="carte resultats"><h2>Résultats</h2><p class="discret">Pas encore de tournoi joué.</p></section>`;
  return `<section class="carte resultats">
    <h2>Résultats</h2>
    ${derniers.map(r => `<details>
      <summary><span>${dateCourte(r.date)} · ${esc(r.tournoi)} · ${esc(r.tableau)}</span><span class="stade">${stadeLisible(r.stade)}</span><span class="${r.points >= 0 ? "plus" : "moins"}">${signe(r.points)}</span></summary>
      <div class="discret">Tête de série n°${r.teteDeSerie} sur ${r.inscrits} · tableau ${r.numeroTableau} sur ${r.nombreTableaux}</div>
      ${tableMatchs(r)}
    </details>`).join("")}
  </section>`;
}

function ongletTournois(p: Partie): string {
  const tournois = tournoisAVenir(p).filter(t => !seulementAccessibles || t.disciplines.some(d => peutSInscrire(p.classements[d], t)) || !!inscriptionA(p, t.id));
  const parMois = new Map<string, Tournoi[]>();
  for (const t of tournois) parMois.set(t.date.slice(0, 7), [...(parMois.get(t.date.slice(0, 7)) ?? []), t]);
  const aVenir = p.inscriptions.filter(i => (tournoiDe(p, i.tournoiId)?.date ?? "") >= p.date).length;
  return `<div class="grille-tournois">
    <section class="carte">
      <h2>Tournois de la saison</h2>
      <div class="barre-outils">
        <label><input type="checkbox" data-action="filtre" ${seulementAccessibles ? "checked" : ""}> Seulement ceux ouverts à mon classement</label>
        <span class="discret">${aVenir} inscription${aVenir > 1 ? "s" : ""} à venir</span>
      </div>
      <p class="discret">Les inscriptions ouvrent 3 mois avant et ferment 10 jours avant ; les gros tournois affichent complet plus tôt. Un tableau par jour : avec les trois disciplines, simple ou mixte le samedi et double le dimanche ; avec double et mixte, double le samedi et mixte le dimanche. On peut jouer le samedi à un tournoi et le dimanche à un autre. La semaine du tournoi, le tirage range les inscrits par cote en tableaux de niveau : on sait alors si on est tête de série.</p>
      ${[...parMois.entries()].map(([m, ts]) => `<h3>${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</h3>${ts.map(t => carteTournoi(p, t)).join("")}`).join("") || `<p class="discret">Aucun tournoi à venir.</p>`}
    </section>
    <div>${blocResultats(p)}</div>
  </div>`;
}

// ---------------------------------------------------------------- fenêtre de bilan

function fenetreBilan(): string {
  if (!bilan) return "";
  const { resultats, evenements } = bilan;
  return `<div class="voile" data-action="fermer-bilan">
    <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="titre-bilan" data-stop>
      <h2 id="titre-bilan">${resultats.length ? `Le week-end · ${[...new Set(resultats.map(r => r.tournoi))].map(esc).join(" et ")}` : "La semaine en bref"}</h2>
      ${resultats.map(r => `<div class="resultat-tableau">
        <div class="tete-resultat">
          <div><b>${esc(r.tableau)}</b> <span class="discret">· ${dateCourte(r.date)}${resultats.some(x => x.tournoi !== r.tournoi) ? ` · ${esc(r.tournoi)}` : ""}</span><div class="discret">Tête de série n°${r.teteDeSerie} sur ${r.inscrits} · tableau ${r.numeroTableau} sur ${r.nombreTableaux}</div></div>
          <div class="stade-grand">${stadeLisible(r.stade)}</div>
        </div>
        ${tableMatchs(r)}
        <div class="pied-resultat">${r.victoires} victoire${r.victoires > 1 ? "s" : ""}, ${r.defaites} défaite${r.defaites > 1 ? "s" : ""} · <b class="${r.points >= 0 ? "plus" : "moins"}">${signe(r.points)} pts</b> <span class="discret">(comptés mercredi soir)</span></div>
      </div>`).join("")}
      ${evenements.length ? `<ul class="evenements">${evenements.map(e => `<li class="ev-${e.type}">${esc(e.texte)}</li>`).join("")}</ul>` : ""}
      <button class="principal" data-action="fermer-bilan">Continuer</button>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- écran principal

function ecranPartie(p: Partie): string {
  const fin = p.terminee;
  const l = lectureForme(p);
  const onglets: [Onglet, string][] = [["accueil", "Accueil"], ["entrainement", "Entraînement"], ["tournois", "Tournois"]];
  const contenu = onglet === "entrainement" && !fin ? ongletEntrainement(p) : onglet === "tournois" && !fin ? ongletTournois(p) : ongletAccueil(p);
  return `
  <header class="entete">
    <div class="identite"><h1>Gabiste Simulateur</h1><div class="discret">${esc(p.joueur.nom)} · ${p.classements.simple}/${p.classements.double}/${p.classements.mixte} · forme ${Math.round(l.forme)}</div></div>
    <nav class="onglets">${onglets.map(([id, nom]) => `<button class="${onglet === id ? "actif" : ""}" data-action="onglet" data-onglet="${id}">${nom}</button>`).join("")}</nav>
    <div class="date">${fin ? "Saison terminée" : `Semaine du ${dateLongue(p.date)}`}</div>
    ${fin ? "" : `<button class="principal" data-action="suivante">Semaine suivante →</button>`}
    <details class="menu"><summary aria-label="Menu">⋯</summary><div>
      <button data-action="exporter">Exporter la partie</button>
      <button data-action="nouvelle">Nouvelle partie</button>
    </div></details>
  </header>
  ${message ? `<div class="message">${esc(message)}</div>` : ""}
  ${fin ? `<div class="bandeau-fin">Fin de saison : classé <b>${p.classements.simple}/${p.classements.double}/${p.classements.mixte}</b> après ${p.resultats.length} tableaux joués.</div>` : ""}
  <main class="contenu">${contenu}</main>
  ${fenetreBilan()}`;
}

function rendre() {
  racine.innerHTML = partie ? ecranPartie(partie) : ecranNouvellePartie();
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

function semaineSuivante(p: Partie) {
  const nbResultats = p.resultats.length, nbJournal = p.journal.length;
  coches.clear();
  agir(() => avancerSemaine(p));
  const q = partie!;
  const resultats = q.resultats.slice(nbResultats);
  const evenements = q.journal.slice(nbJournal).filter(e => ["classement", "objectif", "creneau", "saison", "tirage"].includes(e.type));
  if (resultats.length || evenements.length) { bilan = { resultats, evenements }; rendre(); }
}

function surClic(ev: Event) {
  const cibleClic = ev.target as HTMLElement;
  const el = cibleClic.closest<HTMLElement>("[data-action]");
  if (!el || el.tagName === "SELECT" || (el as HTMLInputElement).type === "checkbox") return;
  // un clic dans la fenêtre ne la ferme pas, sauf sur son bouton
  if (el.classList.contains("voile") && cibleClic.closest("[data-stop]")) return;
  const p = partie;
  if (!p) return;
  const t = el.dataset.tournoi!;
  switch (el.dataset.action) {
    case "onglet": onglet = el.dataset.onglet as Onglet; message = null; return rendre();
    case "mois": mois = el.dataset.mois!; return rendre();
    case "choisir-jour": jourChoisi = el.dataset.date!; return rendre();
    case "jour-type": return agir(() => definirJour(p, el.dataset.date!, null));
    case "suivante": return semaineSuivante(p);
    case "fermer-bilan": bilan = null; return rendre();
    case "inscrire": {
      const choix = [...(coches.get(t) ?? [])];
      coches.delete(t);
      return agir(() => inscrire(p, t, choix));
    }
    case "desinscrire": coches.delete(t); return agir(() => desinscrire(p, t));
    case "retirer-perso": {
      const i = Number(el.dataset.i);
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [c, perso.filter((_, k) => k !== i)]));
    }
    case "exporter": return exporter(p);
    case "nouvelle":
      if (confirm("Abandonner cette partie et en commencer une nouvelle ? Pense à l'exporter si tu veux la garder.")) {
        effacer(); partie = null; coches.clear(); mois = null; jourChoisi = null; onglet = "accueil"; rendre();
      }
      return;
  }
}

function surChangement(ev: Event) {
  const el = ev.target as HTMLInputElement | HTMLSelectElement;
  const p = partie;
  if (el.id === "import" && el instanceof HTMLInputElement && el.files?.[0]) {
    importer(el.files[0]).then(sauver).catch(e => { message = (e as Error).message; rendre(); });
    return;
  }
  if (!p) return;
  switch (el.dataset.action) {
    case "creneau": {
      const id = el.dataset.id!, coche = (el as HTMLInputElement).checked;
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [coche ? [...c, id] : c.filter(x => x !== id), perso]));
    }
    case "ajouter-perso": {
      if (!el.value) return;
      const id = el.value;
      return agir(() => modifierProgramme(p, el.dataset.cible!, (c, perso) => [c, [...perso, { id }]]));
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
    case "filtre": seulementAccessibles = (el as HTMLInputElement).checked; return rendre();
  }
}

function surEnvoi(ev: Event) {
  const form = ev.target as HTMLFormElement;
  if (form.id !== "form-nouvelle") return;
  ev.preventDefault();
  const donnees = new FormData(form);
  const nom = String(donnees.get("nom") || "Moi").trim();
  const genre = donnees.get("genre") as Genre;
  const graine = Math.floor(Math.random() * 2 ** 31);
  onglet = "accueil";
  sauver(nouvellePartie({ nom, genre, attributs: PROFIL_DEPART }, graine));
}

function surTouche(ev: KeyboardEvent) {
  if (ev.key === "Escape" && bilan) { bilan = null; rendre(); }
  const el = ev.target as HTMLElement;
  if ((ev.key === "Enter" || ev.key === " ") && el.dataset?.action === "choisir-jour") { ev.preventDefault(); el.click(); }
}

export function demarrer(el: HTMLElement) {
  racine = el;
  racine.addEventListener("click", surClic);
  racine.addEventListener("change", surChangement);
  racine.addEventListener("submit", surEnvoi);
  document.addEventListener("keydown", surTouche);
  rendre();
}
