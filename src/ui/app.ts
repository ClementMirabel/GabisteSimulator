/**
 * Interface du jeu : un écran par semaine. Tout l'état vit dans la partie
 * (moteur) ; l'interface l'affiche et lui envoie les actions du joueur.
 */
import { ATTRIBUTS, INFOS_ATTRIBUTS, attributsUniformes, type FamilleAttribut } from "../moteur/attributs.ts";
import { peutSInscrire } from "../moteur/calendrier.ts";
import { CRENEAUX_GAB, OBJECTIFS_CLUB, type Genre } from "../moteur/club.ts";
import { PARAMETRES_FORME, chargeSeance } from "../moteur/forme.ts";
import { DISCIPLINES, SEUILS_COTE, type Discipline } from "../moteur/niveau.ts";
import {
  avancerSemaine, definirProgramme, desinscrire, inscriptionConseillee, inscriptionDuWeekEnd, inscrire, lectureForme,
  nouvellePartie, profilAcces, semaineAVenir, tournoisDuWeekEnd, type Evenement, type Partie,
} from "../moteur/partie.ts";
import { CATALOGUE, chargeDe, typeSeance, type FamilleSeance } from "../moteur/seances.ts";
import { CLASSEMENTS, type Classement } from "../moteur/classements.ts";
import { charger, effacer, enregistrer, exporter, importer } from "./sauvegarde.ts";

let partie: Partie | null = charger();
let racine: HTMLElement;
/** tableaux cochés par tournoi avant l'inscription */
const coches = new Map<string, Set<number>>();
let message: string | null = null;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const JOURS_COURTS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const dateLongue = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const dateCourte = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); return `${JOURS_COURTS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`; };
const NOMS_DISCIPLINES: Record<Discipline, string> = { simple: "Simple", double: "Double", mixte: "Mixte" };
const NOMS_FAMILLES_SEANCES: Record<FamilleSeance, string> = {
  "cardio": "Cardio", "vitesse-force": "Vitesse, force, mobilité", "multivolants": "Multivolants", "routines": "Routines",
  "jeu": "Jeu", "formats": "Formats", "hors-terrain": "Hors terrain", "competition": "Compétition",
};
const NOMS_FAMILLES_ATTRIBUTS: Record<FamilleAttribut, string> = { technique: "Technique", frappes: "Frappes", physique: "Physique", mental: "Mental" };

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

// ---------------------------------------------------------------- écran d'accueil

function ecranAccueil(): string {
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

/** le D7 de départ : technique 54, physique 52, mental 50 */
const PROFIL_DEPART = {
  ...attributsUniformes(54), explosivite: 52, endurance: 52, recuperation: 52, deplacement: 52, lectureJeu: 50, sangFroid: 50,
};

// ---------------------------------------------------------------- en-tête : classement et forme

function blocClassement(p: Partie): string {
  return `<section class="carte classements">
    <h2>Classement</h2>
    <div class="trois">
      ${DISCIPLINES.map(d => {
        const attente = p.pointsEnAttente[d];
        const seuils = SEUILS_COTE[p.joueur.genre === "homme" ? "H" : "F"][d];
        const i = CLASSEMENTS.indexOf(p.classements[d]);
        const suivant = CLASSEMENTS[i + 1] as Exclude<Classement, "NC"> | undefined;
        const manque = suivant ? seuils[suivant] - p.cotes[d] : null;
        return `<div class="discipline">
          <div class="etiquette">${NOMS_DISCIPLINES[d]}</div>
          <div class="classement">${p.classements[d]}</div>
          <div class="cote">${p.cotes[d]} pts${attente ? ` <span class="${attente > 0 ? "plus" : "moins"}">${attente > 0 ? "+" : ""}${attente} en attente</span>` : ""}</div>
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

function barre(valeur: number, max = 100, classe = "") {
  return `<span class="barre ${classe}"><span style="width:${Math.max(0, Math.min(100, (valeur / max) * 100))}%"></span></span>`;
}

function blocForme(p: Partie): string {
  const l = lectureForme(p);
  const [etat, ton] = etatForme(l.forme, l.fatigue, l.condition);
  const charge = semaineAVenir(p).reduce((s, j) => s + j.seances.reduce((x, sp) => x + chargeSeance(chargeDe(sp)), 0), 0);
  const optimum = PARAMETRES_FORME.chargeRefHebdo;
  return `<section class="carte forme">
    <h2>Forme</h2>
    <div class="forme-principale"><span class="valeur">${Math.round(l.forme)}</span><span class="pastille ${ton}">${etat}</span></div>
    <div class="ligne"><span>Condition</span>${barre(l.condition, 120, "condition")}<span class="num">${Math.round(l.condition)}</span></div>
    <div class="ligne"><span>Fatigue</span>${barre(l.fatigue, 120, "fatigue")}<span class="num">${Math.round(l.fatigue)}</span></div>
    <p class="discret">Charge prévue cette semaine : <b>${Math.round(charge)}</b> (hors tournoi) · charge optimale tenue dans la durée ≈ ${optimum}.
    ${l.ratioCharge != null && l.ratioCharge > 1.5 ? `<br><span class="moins">Charge récente très au-dessus de ton habitude : attention à la surcharge.</span>` : ""}</p>
  </section>`;
}

// ---------------------------------------------------------------- programme de la semaine

function optionsSeances(): string {
  const familles = [...new Set(CATALOGUE.map(s => s.famille))].filter(f => f !== "competition" && f !== "formats");
  return familles.map(f => `<optgroup label="${NOMS_FAMILLES_SEANCES[f]}">${CATALOGUE
    .filter(s => s.famille === f && !s.cibleLibre && s.id !== "jeu-libre")
    .map(s => `<option value="${s.id}">${esc(s.nom)} · ${s.duree} min</option>`).join("")}</optgroup>`).join("");
}

function blocProgramme(p: Partie): string {
  const accessibles = new Set(CRENEAUX_GAB.filter(c => c.accessible(profilAcces(p))).map(c => c.id));
  const jours = semaineAVenir(p);
  const weekEnd = tournoisDuWeekEnd(p).length > 0 && inscriptionDuWeekEnd(p);
  const options = optionsSeances();
  return `<section class="carte programme">
    <h2>Programme de la semaine</h2>
    <div class="jours">
      ${jours.map(({ date }) => {
        const js = new Date(date + "T00:00:00Z").getUTCDay();
        const creneaux = CRENEAUX_GAB.filter(c => c.jour === js && (!c.genre || c.genre === p.joueur.genre)
          && (accessibles.has(c.id) || c.seance === "club-dirige"))
          .sort((a, b) => a.debut.localeCompare(b.debut));
        const perso = p.programme.perso[js] ?? [];
        const tournoi = weekEnd && (js === 6 || js === 0);
        return `<div class="jour ${tournoi ? "tournoi" : ""}">
          <div class="nom-jour">${dateCourte(date)}</div>
          ${tournoi ? `<div class="evenement">Tournoi</div>` : ""}
          ${creneaux.map(c => {
            const ok = accessibles.has(c.id);
            return `<label class="creneau ${ok ? "" : "verrou"}" title="${esc(c.conditions)}">
              <input type="checkbox" data-action="creneau" data-id="${c.id}" ${p.programme.creneaux.includes(c.id) && ok ? "checked" : ""} ${ok ? "" : "disabled"}>
              <span>${c.seance === "jeu-libre" ? "Jeu libre" : "Club"} ${c.debut.replace(":", "h")}${ok ? "" : ` · ${esc(c.conditions)}`}</span>
            </label>`;
          }).join("")}
          ${perso.map((sp, i) => `<div class="perso">${esc(typeSeance(sp.id).nom)} <button class="retirer" data-action="retirer-perso" data-jour="${js}" data-i="${i}" aria-label="Retirer">×</button></div>`).join("")}
          <select data-action="ajouter-perso" data-jour="${js}"><option value="">+ séance perso</option>${options}</select>
        </div>`;
      }).join("")}
    </div>
  </section>`;
}

// ---------------------------------------------------------------- tournois

function blocTournois(p: Partie): string {
  const tournois = tournoisDuWeekEnd(p);
  const inscription = inscriptionDuWeekEnd(p);
  if (!tournois.length) return `<section class="carte tournois"><h2>Tournois du week-end</h2><p class="discret">Pas de tournoi ce week-end.</p></section>`;
  return `<section class="carte tournois">
    <h2>Tournois du week-end · ${dateCourte(tournois[0].date)}</h2>
    ${tournois.map(t => {
      const inscrit = inscription?.tournoiId === t.id;
      const choix = coches.get(t.id) ?? new Set<number>();
      return `<div class="tournoi ${inscrit ? "inscrit" : ""}">
        <div class="titre-tournoi"><b>${esc(t.nom)}</b>${inscrit ? `<span class="pastille ok">Inscrit</span>` : ""}</div>
        <div class="tableaux">
          ${t.tableaux.map((tab, i) => {
            const ok = peutSInscrire(p.classements[tab.discipline], tab);
            const coche = inscrit ? inscription!.tableaux.includes(i) : choix.has(i);
            return `<label class="tableau ${ok ? "" : "verrou"}" title="${ok ? `${tab.inscrits} inscrits` : `classé ${p.classements[tab.discipline]} : trop fort pour ce tableau`}">
              <input type="checkbox" data-action="cocher" data-tournoi="${t.id}" data-i="${i}" ${coche ? "checked" : ""} ${ok && !inscrit && !inscription ? "" : "disabled"}>
              ${NOMS_DISCIPLINES[tab.discipline]} ${tab.series.join("/")}
            </label>`;
          }).join("")}
        </div>
        ${inscrit
          ? `<button data-action="desinscrire" data-tournoi="${t.id}">Se désinscrire</button>`
          : inscription ? "" : `<button data-action="inscrire" data-tournoi="${t.id}" ${choix.size ? "" : "disabled"}>S'inscrire</button>`}
      </div>`;
    }).join("")}
    ${!inscription ? `<button class="lien-bouton" data-action="conseil">Inscription conseillée (simple + double à mon niveau)</button>` : ""}
    <p class="discret">2 tableaux au plus, un par discipline. On peut jouer dans sa série ou au-dessus.</p>
  </section>`;
}

// ---------------------------------------------------------------- joueur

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

function blocObjectifs(p: Partie): string {
  return `<section class="carte objectifs">
    <h2>Objectifs</h2>
    <ul>${OBJECTIFS_CLUB.map(o => `<li class="${p.objectifsAtteints.includes(o.id) ? "atteint" : ""}"><span class="coche">${p.objectifsAtteints.includes(o.id) ? "✓" : "○"}</span> ${esc(o.nom)}${o.debloque ? `<span class="discret"> · débloque ${esc(o.debloque)}</span>` : ""}</li>`).join("")}</ul>
  </section>`;
}

function blocResultats(p: Partie): string {
  const derniers = p.resultats.slice(-6).reverse();
  if (!derniers.length) return "";
  return `<section class="carte resultats">
    <h2>Derniers tournois</h2>
    ${derniers.map(r => `<details>
      <summary><span>${dateCourte(r.date)} · ${esc(r.tournoi)} · ${esc(r.tableau)}</span><span class="stade">${r.stade === "vainqueur" ? "🏆 Vainqueur" : r.stade === "poule" ? "Sorti en poule" : r.stade[0].toUpperCase() + r.stade.slice(1)}</span><span class="${r.points >= 0 ? "plus" : "moins"}">${r.points >= 0 ? "+" : ""}${r.points}</span></summary>
      <table>${r.matchs.map(m => `<tr class="${m.victoire ? "v" : "d"}"><td>${esc(m.tour)}</td><td>${esc(m.adversaires)} <span class="discret">${m.cotesAdverses.join("/")}</span></td><td>${m.victoire ? "V" : "D"} ${m.score}</td><td class="discret">forme ${m.forme}</td><td>${m.points >= 0 ? "+" : ""}${m.points}</td></tr>`).join("")}</table>
    </details>`).join("")}
  </section>`;
}

function blocJournal(p: Partie): string {
  const evenements: Evenement[] = p.journal.slice(-25).reverse();
  return `<section class="carte journal">
    <h2>Journal</h2>
    <ul>${evenements.map(e => `<li class="ev-${e.type}"><span class="date">${dateCourte(e.date)}</span> ${esc(e.texte)}</li>`).join("")}</ul>
  </section>`;
}

// ---------------------------------------------------------------- écran principal

function ecranPartie(p: Partie): string {
  const fin = p.terminee;
  return `
  <header class="entete">
    <div><h1>Gabiste Simulateur</h1><div class="discret">${esc(p.joueur.nom)} · GAB38</div></div>
    <div class="date">${fin ? "Saison terminée" : `Semaine du ${dateLongue(p.date)}`}</div>
    <div class="actions">
      <button data-action="exporter">Exporter</button>
      <button data-action="nouvelle">Nouvelle partie</button>
    </div>
  </header>
  ${message ? `<div class="message">${esc(message)}</div>` : ""}
  <main class="grille">
    <div class="colonne">
      ${blocClassement(p)}
      ${blocForme(p)}
      ${fin ? `<section class="carte"><h2>Fin de saison</h2><p>Classé <b>${p.classements.simple}/${p.classements.double}/${p.classements.mixte}</b>. ${p.resultats.length} tableaux joués.</p></section>` : `
      ${blocTournois(p)}
      <button class="principal suivant" data-action="suivante">Semaine suivante →</button>`}
    </div>
    <div class="colonne large">
      ${fin ? "" : blocProgramme(p)}
      ${blocResultats(p)}
      <div class="deux">
        ${blocAttributs(p)}
        <div>${blocObjectifs(p)}${blocJournal(p)}</div>
      </div>
    </div>
  </main>`;
}

function rendre() {
  racine.innerHTML = partie ? ecranPartie(partie) : ecranAccueil();
}

// ---------------------------------------------------------------- événements

function surClic(ev: Event) {
  const el = (ev.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!el || el.tagName === "SELECT" || (el as HTMLInputElement).type === "checkbox") return;
  const p = partie;
  if (!p) return;
  const t = el.dataset.tournoi!;
  switch (el.dataset.action) {
    case "suivante": coches.clear(); return agir(() => avancerSemaine(p));
    case "inscrire": return agir(() => inscrire(p, t, [...(coches.get(t) ?? [])]));
    case "desinscrire": return agir(() => desinscrire(p, t));
    case "conseil": {
      const q = inscriptionConseillee(p);
      if (q === p) { message = "Aucun tableau accessible ce week-end."; return rendre(); }
      return agir(() => q);
    }
    case "retirer-perso": {
      const jour = Number(el.dataset.jour), i = Number(el.dataset.i);
      const perso = { ...p.programme.perso, [jour]: (p.programme.perso[jour] ?? []).filter((_, k) => k !== i) };
      return agir(() => definirProgramme(p, { ...p.programme, perso }));
    }
    case "exporter": return exporter(p);
    case "nouvelle":
      if (confirm("Abandonner cette partie et en commencer une nouvelle ? Pense à l'exporter si tu veux la garder.")) {
        effacer(); partie = null; coches.clear(); rendre();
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
      const creneaux = coche ? [...p.programme.creneaux, id] : p.programme.creneaux.filter(x => x !== id);
      return agir(() => definirProgramme(p, { ...p.programme, creneaux }));
    }
    case "ajouter-perso": {
      if (!el.value) return;
      const jour = Number(el.dataset.jour);
      const perso = { ...p.programme.perso, [jour]: [...(p.programme.perso[jour] ?? []), { id: el.value }] };
      return agir(() => definirProgramme(p, { ...p.programme, perso }));
    }
    case "cocher": {
      const t = el.dataset.tournoi!, i = Number(el.dataset.i);
      const s = new Set(coches.get(t) ?? []);
      if ((el as HTMLInputElement).checked) s.add(i); else s.delete(i);
      coches.set(t, s);
      return rendre();
    }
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
  sauver(nouvellePartie({ nom, genre, attributs: PROFIL_DEPART }, graine));
}

export function demarrer(el: HTMLElement) {
  racine = el;
  racine.addEventListener("click", surClic);
  racine.addEventListener("change", surChangement);
  racine.addEventListener("submit", surEnvoi);
  rendre();
}
