/**
 * Le téléphone du joueur : un écran d'accueil avec trois applications
 * (Messages pour les SMS, WhatsApp, Mail), la liste des conversations et
 * leur fil. Les nouveaux messages s'annoncent par une notification.
 */
import { aleaDeCle } from "../moteur/club.ts";
import { COACHS, prenomDe, type Canal, type Message } from "../moteur/messages.ts";

export interface EtatTelephone {
  ouvert: boolean;
  app: Canal | null;
  fil: string | null;
}

/** ce que le joueur peut écrire de lui-même, selon la conversation */
export interface ActionsTelephone {
  /** proposer un verre ce soir (groupe du club, un soir de séance) */
  verre: boolean;
  /** demander un plan à l'entraîneur : possible, sinon pourquoi */
  plan: { possible: boolean; raison: string };
  /** changer de créneaux encadrés : un sondage envoyé au directeur sportif */
  creneaux: { ouverts: { id: string; libelle: string; coche: boolean }[]; max: number; enCours: string | null; possible: boolean };
  /** une réponse proposée a expiré (sortie passée) */
  expiree: (m: Message) => boolean;
  /** un sondage de présence : chaque séance, si le joueur vient, les votes « présent », si on peut encore voter */
  sondage: (m: Message) => { date: string; present: boolean; votes: number; ouvert: boolean }[] | null;
}

const JOURS_SONDAGE = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

/** le sondage de présence, à la WhatsApp : une ligne par séance, cochée si le joueur vient */
export function carteSondage(m: Message, lignes: NonNullable<ReturnType<ActionsTelephone["sondage"]>>): string {
  const max = Math.max(1, ...lignes.map(l => l.votes));
  return `<div class="tel-sondage-presence" role="group" aria-label="Sondage de présence">
    ${lignes.map(l => {
      const jour = `${JOURS_SONDAGE[new Date(l.date + "T00:00:00Z").getUTCDay()]} ${Number(l.date.slice(8))}/${l.date.slice(5, 7)}`;
      return `<button class="tel-option${l.present ? " coche" : ""}" data-action="tel-sondage" data-id="${esc(m.id)}" data-date="${l.date}" ${l.ouvert ? "" : "disabled"}
        aria-pressed="${l.present}" title="${l.ouvert ? (l.present ? "Tu viens : clique pour te désinscrire" : "Clique pour dire que tu viens") : "Séance passée"}">
        <span class="tel-case" aria-hidden="true">${l.present ? "✓" : ""}</span><span class="tel-option-libelle">${jour}</span>
        <span class="tel-option-votes">${l.votes}</span><span class="tel-option-barre" style="--part:${Math.round((l.votes / max) * 100)}%"></span></button>`;
    }).join("")}
    <div class="tel-indice">Coche les séances où tu viens : ton programme de ces jours-là suit.</div>
  </div>`;
}

export const APPS: Record<Canal, { nom: string; icone: string }> = {
  sms: { nom: "Messages", icone: "💬" },
  whatsapp: { nom: "WhatsApp", icone: "🟢" },
  mail: { nom: "Mail", icone: "✉️" },
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const dateMessage = (iso: string, aujourdhui: string) => {
  if (iso === aujourdhui) return "aujourd'hui";
  const d = new Date(iso + "T00:00:00Z");
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`;
};
const ordre = (m: Message) => `${m.date} ${m.heure}`;

/** initiales et teinte stable d'un contact */
function avatar(nom: string, petit = false): string {
  const initiales = nom.replace(/[^\p{L} ]/gu, "").split(" ").filter(Boolean).slice(0, 2).map(m => m[0]).join("").toUpperCase() || "?";
  const teinte = Math.floor(aleaDeCle(`avatar|${nom}`) * 360);
  return `<span class="avatar${petit ? " petit" : ""}" style="--teinte:${teinte}" aria-hidden="true">${esc(initiales)}</span>`;
}

const nonLusDe = (messages: readonly Message[], filtre: (m: Message) => boolean) => messages.filter(m => !m.lu && filtre(m)).length;
const pastille = (n: number) => (n ? `<span class="pastille-non-lu" aria-label="${n} non lu${n > 1 ? "s" : ""}">${n}</span>` : "");

/** bouton de l'en-tête, avec le nombre de messages non lus */
export function boutonTelephone(messages: readonly Message[], ouvert: boolean): string {
  const n = nonLusDe(messages, () => true);
  return `<button class="bouton-telephone${ouvert ? " actif" : ""}" data-action="telephone" aria-expanded="${ouvert}" title="Téléphone"
    aria-label="Téléphone${n ? `, ${n} message${n > 1 ? "s" : ""} non lu${n > 1 ? "s" : ""}` : ""}">📱${pastille(n)}</button>`;
}

function ecranAccueil(messages: readonly Message[], date: string): string {
  const d = new Date(date + "T00:00:00Z");
  return `<div class="tel-accueil">
    <div class="tel-date">${["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}</div>
    <div class="tel-apps">${(Object.keys(APPS) as Canal[]).map(c => `
      <button class="tel-app app-${c}" data-action="tel-app" data-canal="${c}">
        <span class="tel-icone" aria-hidden="true">${APPS[c].icone}</span>${pastille(nonLusDe(messages, m => m.canal === c))}
        <span class="tel-nom-app">${APPS[c].nom}</span>
      </button>`).join("")}
    </div>
  </div>`;
}

function listeConversations(messages: readonly Message[], canal: Canal, date: string): string {
  const fils = new Map<string, Message[]>();
  // le directeur sportif est toujours joignable sur WhatsApp, même avant son premier message
  if (canal === "whatsapp" && !messages.some(m => m.fil === "coach-jordan")) {
    fils.set("coach-jordan", [{ id: "coach-jordan-vide", date, heure: "", canal: "whatsapp", fil: "coach-jordan", titreFil: "Jordan · directeur sportif", de: "", texte: "Écrire à Jordan", lu: true }]);
  }
  for (const m of messages.filter(x => x.canal === canal)) fils.set(m.fil, [...(fils.get(m.fil) ?? []), m]);
  const lignes = [...fils.values()].map(ms => ms.sort((a, b) => ordre(a).localeCompare(ordre(b)))).sort((a, b) => ordre(b.at(-1)!).localeCompare(ordre(a.at(-1)!)));
  return `<div class="tel-barre"><button class="tel-retour" data-action="tel-retour" aria-label="Retour à l'accueil">‹</button><b>${APPS[canal].nom}</b><span></span></div>
  <div class="tel-liste">${lignes.length ? lignes.map(ms => {
    const dernier = ms.at(-1)!, n = nonLusDe(ms, () => true);
    const apercu = canal === "mail" ? dernier.objet ?? dernier.texte : `${dernier.de && dernier.fil.startsWith("groupe") ? `${prenomDe(dernier.de)} : ` : ""}${dernier.texte}`;
    return `<button class="tel-conversation${n ? " non-lu" : ""}" data-action="tel-fil" data-fil="${esc(dernier.fil)}">
      ${avatar(dernier.titreFil)}
      <span class="tel-resume"><span class="tel-ligne"><b>${esc(dernier.titreFil)}</b><span class="tel-quand">${dateMessage(dernier.date, date)}</span></span>
      <span class="tel-ligne"><span class="tel-apercu">${esc(apercu.split("\n")[0])}</span>${pastille(n)}</span></span>
    </button>`;
  }).join("") : `<p class="tel-vide">Aucun message pour l'instant.</p>`}</div>`;
}

function zoneSaisie(canal: Canal, fil: string, actions: ActionsTelephone): string {
  if (canal === "mail") return "";
  if (fil === "groupe-club" && actions.verre) {
    return `<div class="tel-saisie"><button class="tel-action" data-action="tel-verre">🍻 Proposer un verre après la séance de ce soir</button></div>`;
  }
  if (fil === "coach-jordan") {
    const c = actions.creneaux;
    const sondage = c.enCours ? `<span class="tel-indice">${esc(c.enCours)}</span>` : c.ouverts.length ? `<details class="tel-sondage"><summary class="tel-action">📊 Changer mes créneaux</summary>
      <div class="tel-sondage-corps"><b>Sondage · mes créneaux (${c.max} max)</b>
      ${c.ouverts.map(o => `<label><input type="checkbox" name="demande-creneau" value="${esc(o.id)}" ${o.coche ? "checked" : ""}> ${esc(o.libelle)}</label>`).join("")}
      <button class="tel-action" data-action="demande-creneaux" ${c.possible ? "" : "disabled"}>Envoyer à Jordan</button></div></details>` : "";
    return `<div class="tel-saisie">${sondage}<button class="tel-action" data-action="tel-plan" ${actions.plan.possible ? "" : "disabled"}>📋 Demander un plan d'entraînement</button>
      ${actions.plan.possible ? "" : `<span class="tel-indice">${esc(actions.plan.raison)}</span>`}</div>`;
  }
  return `<div class="tel-saisie tel-indice">Réponds avec les propositions sous les messages.</div>`;
}

function filConversation(messages: readonly Message[], canal: Canal, fil: string, date: string, actions: ActionsTelephone): string {
  const ms = messages.filter(m => m.fil === fil).sort((a, b) => ordre(a).localeCompare(ordre(b)));
  // un fil encore vide (le directeur sportif, joignable avant son premier message) prend le nom du contact
  const titre = ms[0]?.titreFil ?? Object.values(COACHS).find(c => c.fil === fil)?.titre ?? "";
  const groupe = fil.startsWith("groupe");
  let jour = "";
  const corps = ms.map(m => {
    const separateur = m.date !== jour ? `<div class="tel-jour">${dateMessage((jour = m.date), date)}</div>` : "";
    if (canal === "mail") return `${separateur}<article class="tel-mail">
      <div class="tel-mail-tete">${avatar(m.de, true)}<div><b>${esc(m.de)}</b><div class="discret">${m.heure}</div></div></div>
      <h3>${esc(m.objet ?? "")}</h3><div class="tel-texte">${esc(m.texte)}</div></article>`;
    if (!m.de) return `${separateur}<div class="tel-systeme">${esc(m.texte)}</div>`;
    if (m.moi) return `${separateur}<div class="tel-bulle moi"><span class="tel-texte">${esc(m.texte)}</span><span class="tel-heure">${m.heure}</span></div>`;
    const choix = m.choix && !m.reponse && !actions.expiree(m)
      ? `<div class="tel-choix">${m.choix.map(c => `<button data-action="tel-repondre" data-id="${esc(m.id)}" data-choix="${esc(c.id)}">${esc(c.libelle)}</button>`).join("")}</div>`
      : "";
    const sondage = actions.sondage(m);
    return `${separateur}<div class="tel-bulle">${groupe ? `<b class="tel-auteur" style="--teinte:${Math.floor(aleaDeCle(`avatar|${m.de}`) * 360)}">${esc(m.de)}</b>` : ""}
      <span class="tel-texte">${esc(m.texte)}</span>${sondage ? carteSondage(m, sondage) : ""}<span class="tel-heure">${m.heure}</span></div>${choix}`;
  }).join("");
  return `<div class="tel-barre"><button class="tel-retour" data-action="tel-app" data-canal="${canal}" aria-label="Retour aux conversations">‹</button>
    ${avatar(titre, true)}<b class="tel-titre-fil">${esc(titre)}</b><span></span></div>
  <div class="tel-fil fil-${canal}">${corps || `<div class="tel-systeme">Pas encore de message. Tu peux lui écrire ci-dessous.</div>`}</div>
  ${zoneSaisie(canal, fil, actions)}`;
}

/** le téléphone ouvert, à droite de l'écran */
export function panneauTelephone(etat: EtatTelephone, messages: readonly Message[], date: string, actions: ActionsTelephone): string {
  if (!etat.ouvert) return "";
  const ecran = etat.app && etat.fil ? filConversation(messages, etat.app, etat.fil, date, actions)
    : etat.app ? listeConversations(messages, etat.app, date) : ecranAccueil(messages, date);
  return `<aside class="telephone" aria-label="Téléphone">
    <div class="tel-statut"><span>GAB</span><span class="tel-encoche"></span><button class="tel-fermer" data-action="telephone" aria-label="Fermer le téléphone">✕</button></div>
    <div class="tel-ecran">${ecran}</div>
  </aside>`;
}

/** notifications des messages qui viennent d'arriver */
export function notifications(nouveaux: readonly Message[]): string {
  if (!nouveaux.length) return "";
  const visibles = nouveaux.slice(-3);
  return `<div class="notifications" role="status">${visibles.map(m => `
    <button class="notification" data-action="tel-ouvrir" data-canal="${m.canal}" data-fil="${esc(m.fil)}">
      <span class="tel-icone petit" aria-hidden="true">${APPS[m.canal].icone}</span>
      <span class="tel-resume"><span class="tel-ligne"><b>${esc(m.canal === "mail" ? m.de : m.titreFil)}</b><span class="tel-quand">${APPS[m.canal].nom}</span></span>
      <span class="tel-apercu">${esc(m.canal === "mail" ? m.objet ?? "" : `${m.fil.startsWith("groupe") && m.de ? `${prenomDe(m.de)} : ` : ""}${m.texte}`)}</span></span>
    </button>`).join("")}
    ${nouveaux.length > 3 ? `<div class="notification-plus">+ ${nouveaux.length - 3} autre${nouveaux.length > 4 ? "s" : ""}</div>` : ""}
    <button class="notifications-fermer" data-action="notif-fermer" aria-label="Masquer les notifications">✕</button>
  </div>`;
}
