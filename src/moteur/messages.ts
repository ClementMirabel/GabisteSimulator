/**
 * Le téléphone du joueur : mails, SMS et WhatsApp que lui envoient le
 * président, l'entraîneur, les membres du club et les organisateurs de
 * tournois. Les textes sont choisis parmi quelques variantes, de façon
 * déterministe (même partie, mêmes messages).
 */
import { aleaDeCle, libelleCourtCreneau, libelleLongCreneau, type Creneau, type Entraineur, type Genre } from "./club.ts";
import type { MembreClub } from "./effectif.ts";
import type { PlanEntrainement } from "./entraineur.ts";
import type { GroupeClub } from "./social.ts";
import type { Annulation, EvenementClub, Stage } from "./agenda.ts";
import type { Tournoi } from "./calendrier.ts";

export type Canal = "mail" | "sms" | "whatsapp";

/** ce que déclenche la réponse du joueur à un message */
export type ActionMessage =
  | { type: "retour-seance"; theme: string; themeSouhaite: string; qualite?: number }
  | { type: "plan"; plan: PlanEntrainement }
  | { type: "rejoindre"; groupe: string }
  | { type: "sortie"; groupe: string; date: string }
  | { type: "invitation-verre"; date: string; hote: string; participants: string[]; activite?: string }
  | { type: "depannage"; date: string; equipe: number; renfort?: boolean }
  | { type: "voyage"; tournoiId: string; discipline: string }
  | { type: "creneau"; creneau: string }
  | { type: "evenement"; id: string; date: string }
  | { type: "stage"; id: string; date: string }
  | { type: "planning-jeunes"; tournois: string[] }
  | { type: "finale-jeunes"; tournoi: Tournoi }
  | { type: "equipe"; tournoiId: string; capitaine: string; coequipiers: string[] }
  | { type: "capitanat"; equipe: number }
  /** sondage de présence du mois : une case par séance du créneau */
  | { type: "sondage-presence"; creneau: string; dates: string[] };

export interface ChoixMessage { id: string; libelle: string }

export interface Message {
  id: string;
  date: string;
  canal: Canal;
  /** conversation : un contact, un groupe ou un expéditeur de mails */
  fil: string;
  /** nom affiché de la conversation (contact ou groupe) */
  titreFil: string;
  /** auteur du message (dans un groupe, celui qui écrit) */
  de: string;
  objet?: string;
  texte: string;
  lu?: boolean;
  /** heure affichée, HH:MM */
  heure: string;
  /** message écrit par le joueur */
  moi?: boolean;
  /** réponses proposées au joueur, et celle qu'il a choisie */
  choix?: ChoixMessage[];
  reponse?: string;
  action?: ActionMessage;
}

/** personnages du club */
/** un des deux co-présidents du club (bureau publié sur myffbad, club 604) */
export const PRESIDENT_NOM = "Julien BUSO";
export const PRESIDENT = `${PRESIDENT_NOM} · co-président du GAB`;
const SIGNATURE_PRESIDENT = `${PRESIDENT_NOM}
Co-président du Grenoble Alpes Badminton`;

/**
 * les entraîneurs (encadrants publiés sur myffbad) : Elwenn, jeune
 * entraîneur, gère ses créneaux ; Jordan, le directeur sportif, gère le
 * reste et décide des changements de créneaux. On leur écrit sur WhatsApp.
 */
export const COACHS: Record<Entraineur, { fil: string; titre: string; prenom: string }> = {
  "Jordan THIRIET": { fil: "coach-jordan", titre: "Jordan · directeur sportif", prenom: "Jordan" },
  "Elwenn HOUHA": { fil: "coach-elwenn", titre: "Elwenn · coach", prenom: "Elwenn" },
  "Maud WICHER": { fil: "coach-maud", titre: "Maud · coach", prenom: "Maud" },
};
export const DIRECTEUR_SPORTIF: Entraineur = "Jordan THIRIET";
export const filCoach = (e: Entraineur) => ({ fil: COACHS[e].fil, titreFil: COACHS[e].titre, canal: "whatsapp" as const });
export const ENTRAINEUR = COACHS[DIRECTEUR_SPORTIF].titre;
export const GROUPE_CLUB = { fil: "groupe-club", titre: "GAB38 · Le club 🏸" };

const choisirTexte = <T>(cle: string, variantes: readonly T[]): T => variantes[Math.floor(aleaDeCle(cle) * variantes.length)];
const heureDe = (cle: string, de: number, a: number) => {
  const minutes = de * 60 + Math.floor(aleaDeCle(`${cle}|heure`) * (a - de) * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};
export const prenomDe = (nom: string) => {
  // « Simon COGNET » ou « COGNET Simon » : le prénom est le mot qui n'est pas en capitales
  const mots = nom.split(" ");
  return mots.find(m => m !== m.toUpperCase()) ?? mots[0];
};
const accord = (g: Genre, masculin: string, feminin: string) => (g === "femme" ? feminin : masculin);

function message(m: Omit<Message, "id" | "heure"> & { heure?: string }, cle: string): Message {
  return { ...m, id: `${m.date}|${cle}`, heure: m.heure ?? heureDe(cle, 8, 22) };
}

/** à l'arrivée au club : le mail du président et l'accueil sur le groupe WhatsApp */
export function messagesBienvenue(nom: string, genre: Genre, date: string, classements: string, membres: readonly MembreClub[]): Message[] {
  const prenom = prenomDe(nom);
  const capitaine = membres.find(m => m.equipe === 1 && m.genre === "homme") ?? membres[0];
  const animateur = membres.find(m => !m.jeune && m.equipe === null && m.genre === "femme") ?? membres[1];
  return [
    message({
      date, canal: "mail", fil: "president", titreFil: PRESIDENT, de: PRESIDENT, heure: "09:12",
      objet: `Bienvenue au GAB, ${prenom} !`,
      texte: `Bonjour ${prenom},

Toute l'équipe du Grenoble Alpes Badminton est ravie de t'accueillir parmi nous pour cette saison 2026-2027 !

Quelques repères pour bien démarrer :
• Le mardi soir, Elwenn encadre l'entraînement adultes (de D7 à N3) : c'est le meilleur endroit pour rencontrer du monde.
• Le lundi (19h45, avec Elwenn) et le jeudi (19h30, avec Maud), le Collectif progression accueille tous les niveaux : encadré une semaine sur deux, jeu libre l'autre semaine.
• Le midi, du lundi au vendredi, le jeu libre à la halle Clemenceau permet de taper quelques volants entre midi et deux.
• Le mercredi (à partir de R5) et le jeudi (à partir de N3), Jordan, notre directeur sportif, mène des entraînements plus exigeants : les entraîneurs te les proposeront quand tu monteras.
• Nos dix équipes d'interclubs, de la N2 au départemental (les équipes 7 à 10 jouent en semaine, le soir), recrutent chaque saison : on suit les tournois de chacun.

Tu arrives classé${accord(genre, "", "e")} ${classements} : il y a de quoi faire ! Les inscriptions aux tournois ouvrent trois mois avant, pense à regarder le calendrier.

Je t'ajoute au groupe WhatsApp du club, c'est là que tout se passe.

À très vite sur les terrains,
${SIGNATURE_PRESIDENT}`,
    }, "bienvenue-mail"),
    message({
      date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: "", heure: "09:15",
      texte: `${PRESIDENT} a ajouté ${nom}`,
    }, "bienvenue-ajout"),
    message({
      date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: animateur.nom, heure: "09:31",
      texte: choisirTexte(`${date}|accueil`, [
        `Bienvenue ${prenom} ! 👋 On se voit mardi ?`,
        `Bienvenue au club ${prenom} 🏸 Tu verras, le mardi c'est l'ambiance !`,
        `Hello ${prenom}, bienvenue ! N'hésite pas si tu cherches des partenaires 😉`,
      ]),
    }, "bienvenue-accueil"),
    message({
      date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: capitaine.nom, heure: "10:02",
      texte: `Bienvenue ! Et pour info, l'équipe 1 reçoit en N2 dans quelques semaines, venez nombreux pour encourager 📣`,
    }, "bienvenue-capitaine"),
  ];
}

/** un membre accepte de jouer en tournoi avec le joueur : il le lui propose sur WhatsApp */
export function messagePartenaire(m: MembreClub, genreJoueur: Genre, nomJoueur: string, date: string): Message {
  const prenom = prenomDe(nomJoueur);
  const discipline = m.genre === genreJoueur ? "double" : "mixte";
  const texte = choisirTexte(`${date}|${m.id}|partenaire`, [
    `Salut ${prenom} ! Sympa la séance 🏸 Si tu cherches quelqu'un pour un tournoi en ${discipline}, je suis ${accord(m.genre, "partant", "partante")} !`,
    `Hello ! On joue bien ensemble je trouve 😄 Ça te dit qu'on s'inscrive en ${discipline} sur un prochain tournoi ?`,
    `Coucou ${prenom}, j'ai un créneau libre sur les prochains week-ends. Tournoi en ${discipline} ensemble ? 💪`,
    `Yo ! Faudrait qu'on se fasse un tournoi en ${discipline} tous les deux, je suis ${accord(m.genre, "chaud", "chaude")} 🔥`,
  ]);
  return message({ date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, texte }, `partenaire|${m.id}`);
}

/** la convocation de l'organisateur, quelques jours avant le tournoi */
export function messageConvocation(
  tournoi: { id: string; nom: string; ville: string }, tableau: string, jour: string, date: string, teteDeSerie: number, inscrits: number,
): Message {
  const cle = `${tournoi.id}|${tableau}|convocation`;
  const convocation = choisirTexte(cle, ["7h45", "8h00", "8h15", "8h30", "9h00", "9h30", "10h00"]);
  return message({
    date, canal: "mail", fil: `orga-${tournoi.id}`, titreFil: `Organisation · ${tournoi.nom}`, de: `Organisation · ${tournoi.nom}`,
    objet: `Convocation · ${tableau}`,
    texte: `Bonjour,

Le tirage au sort du ${tournoi.nom} a été effectué. Vous êtes convoqué·e le ${jour} à ${convocation} au gymnase de ${tournoi.ville} pour le tableau ${tableau} (tête de série n°${teteDeSerie} sur ${inscrits}).

Merci de vous présenter à la table de marque dès votre arrivée. Les volants plumes sont à la charge des joueurs ; une buvette sera à votre disposition toute la journée.

Bon tournoi !
Le juge-arbitre et l'équipe d'organisation`,
  }, cle);
}

export interface BilanTournoi {
  tournoi: string;
  tableau: string;
  stade: string;
  victoires: number;
  defaites: number;
  points: number;
  teteDeSerie: number;
  /** plus faible chance de victoire parmi les matchs gagnés, en % */
  plusBelleVictoire?: { adversaires: string; chances: number };
}

/** l'entraîneur félicite le joueur après un tournoi où il a particulièrement performé ; null sinon */
export function messageEntraineur(nomJoueur: string, b: BilanTournoi, date: string): Message | null {
  const prenom = prenomDe(nomJoueur);
  const cle = `${date}|${b.tableau}|coach`;
  let texte: string | null = null;
  if (b.stade === "vainqueur") texte = choisirTexte(cle, [
    `Bravo ${prenom} pour la victoire en ${b.tableau} ! 🏆 Le travail du mardi paie. On en reparle à la prochaine séance.`,
    `Énorme ${prenom}, vainqueur du ${b.tableau} ! Profite bien, et pense à récupérer cette semaine.`,
  ]);
  else if (b.stade === "finale") texte = choisirTexte(cle, [
    `Finale en ${b.tableau}, belle perf ${prenom} 👏 On regardera ensemble ce qui a manqué pour aller au bout.`,
    `Bravo pour la finale ${prenom} ! Tu progresses vite, continue comme ça.`,
  ]);
  else if (b.plusBelleVictoire && b.plusBelleVictoire.chances < 30) texte = choisirTexte(cle, [
    `J'ai vu ta victoire contre ${b.plusBelleVictoire.adversaires} 😮 Personne ne t'attendait là. Bravo ${prenom} !`,
    `Belle perf contre ${b.plusBelleVictoire.adversaires} ce week-end ! C'est ce genre de match qui fait progresser.`,
  ]);
  else if (b.points >= 30) texte = `Bon week-end ${prenom} : +${b.points} points en ${b.tableau}, c'est solide. Continue !`;
  return texte ? message({ date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, texte, heure: heureDe(cle, 18, 22) }, cle) : null;
}

/** un titre en tournoi est salué sur le groupe du club */
export function messageTitreGroupe(nomJoueur: string, b: BilanTournoi, date: string, membres: readonly MembreClub[]): Message | null {
  if (b.stade !== "vainqueur") return null;
  const cle = `${date}|${b.tableau}|titre`;
  const auteur = membres.filter(m => !m.jeune)[Math.floor(aleaDeCle(cle) * Math.max(1, membres.filter(m => !m.jeune).length))] ?? membres[0];
  return message({
    date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: auteur.nom, heure: heureDe(cle, 19, 23),
    texte: choisirTexte(cle, [
      `Bravo à ${nomJoueur} qui remporte le ${b.tableau} au ${b.tournoi} ! 🏆👏`,
      `Victoire de ${prenomDe(nomJoueur)} en ${b.tableau} ce week-end 🔥 Bravo !`,
    ]),
  }, cle);
}

export const nonLus = (messages: readonly Message[] | undefined) => (messages ?? []).filter(m => !m.lu).length;

/** marque comme lus les messages d'une conversation */
export const marquerLus = (messages: readonly Message[], fil: string): Message[] =>
  messages.map(m => (m.fil === fil && !m.lu ? { ...m, lu: true } : m));

// ---------------------------------------------------------------- réponses du joueur

/** le message que le joueur envoie (ses messages sont lus d'office) */
export function messageDuJoueur(
  base: Pick<Message, "fil" | "titreFil" | "canal">, nomJoueur: string, texte: string, date: string, heure: string, cle: string,
): Message {
  return { id: `${date}|${cle}|moi`, date, heure, ...base, de: nomJoueur, texte, moi: true, lu: true };
}

/** heure un peu après une autre (réponse) */
export const heureApres = (heure: string, cle: string, min = 2, max = 40) => {
  const [h, m] = heure.split(":").map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + min + Math.floor(aleaDeCle(`${cle}|delai`) * (max - min)));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** une réponse écrite par un autre (entraîneur, membre) dans une conversation */
export function reponseDe(base: Pick<Message, "fil" | "titreFil" | "canal">, de: string, texte: string, date: string, heure: string, cle: string): Message {
  return { id: `${date}|${cle}`, date, heure, ...base, de, texte };
}

// ---------------------------------------------------------------- entraîneur

/** la conversation avec le directeur sportif (plan, félicitations, blessures, changements de créneaux) */
export const FIL_ENTRAINEUR = filCoach(DIRECTEUR_SPORTIF);

/** après une séance encadrée, l'entraîneur de la séance demande un retour */
export function demandeRetour(nomJoueur: string, theme: string, themeSouhaite: string, date: string, qualite = 1, coach: Entraineur = DIRECTEUR_SPORTIF): Message {
  const cle = `${date}|retour`;
  // l'entraîneur laisse deviner comment la séance s'est passée : un retour sincère compte davantage
  const ressenti = qualite >= 1.1 ? choisirTexte(`${cle}|bonne`, ["Je trouve qu'on a bien bossé ce soir.", "Bonne énergie ce soir, ça faisait plaisir."])
    : qualite <= 0.9 ? choisirTexte(`${cle}|ratee`, ["Pas simple ce soir avec le monde qu'il y avait, les exercices ont un peu traîné.", "J'ai eu l'impression que ça ne prenait pas trop ce soir."])
    : "";
  return message({
    date, ...filCoach(coach), de: COACHS[coach].titre, heure: heureDe(cle, 21, 23),
    texte: `${choisirTexte(cle, [
      `Salut ${prenomDe(nomJoueur)}, la séance « ${theme} » de ce soir, ça t'a plu ?`,
      `Petit retour sur la séance « ${theme} » ? J'essaie d'adapter le contenu au groupe.`,
      `Alors, ce « ${theme} » ? Trop dur, trop facile ? Dis-moi 🙂`,
    ])}${ressenti ? ` ${ressenti}` : ""}`,
    choix: [
      { id: "top", libelle: "Top, merci ! 👍" },
      { id: "facile", libelle: "Un peu trop facile" },
      { id: "dur", libelle: "Un peu dur pour moi" },
      ...(themeSouhaite !== theme ? [{ id: "theme", libelle: `J'aimerais travailler : ${themeSouhaite.toLowerCase()}` }] : []),
    ],
    action: { type: "retour-seance", theme, themeSouhaite, qualite },
  }, cle);
}

/** un membre que le joueur connaît déjà l'accueille à son arrivée et lui propose de rejouer ensemble */
export function messageConnaissance(m: MembreClub, genreJoueur: Genre, nomJoueur: string, date: string): Message {
  const discipline = m.genre === genreJoueur ? "double" : "mixte";
  const cle = `${date}|${m.id}|connaissance`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 11, 20),
    texte: choisirTexte(cle, [
      `Hey ${prenomDe(nomJoueur)} ! J'ai vu que tu arrivais au GAB, trop bien 😄 On s'était bien entendus en ${discipline} au tournoi l'an dernier, on remet ça cette saison ?`,
      `Salut ! Content de te voir au club. Si tu cherches quelqu'un pour le ${discipline} en tournoi, je suis ${accord(m.genre, "partant", "partante")}, comme la saison dernière 🏸`,
    ]),
  }, cle);
}

export const TEXTES_RETOUR: Record<string, (souhait: string) => string> = {
  top: () => "Merci, ça fait plaisir ! À la prochaine 💪",
  facile: () => "Noté ! Je te mettrai avec des joueurs un peu plus forts sur les prochains exercices.",
  dur: () => "Ok, c'est normal au début. Prends le temps de bien placer le geste, la vitesse viendra.",
  theme: souhait => `Bonne idée, on fera du « ${souhait.toLowerCase()} » dans les prochaines semaines.`,
};

/** l'entraîneur du créneau remarque deux absences de suite */
export function messageAbsences(nomJoueur: string, date: string, coach: Entraineur = DIRECTEUR_SPORTIF): Message {
  const cle = `${date}|absences`;
  return message({
    date, ...filCoach(coach), de: COACHS[coach].titre, heure: heureDe(cle, 21, 23),
    texte: choisirTexte(cle, [
      `On ne t'a pas vu aux deux dernières séances ${prenomDe(nomJoueur)}, tout va bien ?`,
      `Hello, ça fait deux séances que tu n'es pas venu·e. La régularité, c'est la clé pour progresser 😉`,
    ]),
  }, cle);
}

/** le plan d'entraînement préparé par l'entraîneur */
export function messagePlan(plan: PlanEntrainement, date: string, heure: string): Message {
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure,
    texte: `Voilà ce que je te propose pour les quatre prochaines semaines :\n\n${plan.lignes.map(l => `• ${l}`).join("\n")}\n\nSi ça te va, je te le mets en place.`,
    choix: [{ id: "appliquer", libelle: "Appliquer ce plan ✅" }, { id: "plus-tard", libelle: "Merci, je regarde" }],
    action: { type: "plan", plan },
  }, `${date}|plan`);
}

// ---------------------------------------------------------------- vie du club

/** un groupe se lance : annonce sur le groupe du club */
export function annonceGroupe(g: GroupeClub, auteur: MembreClub, date: string): Message {
  const cle = `${date}|${g.fil}|lancement`;
  const activite = g.seance.id === "footing" ? "courir" : "rouler";
  return message({
    date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: auteur.nom, heure: heureDe(cle, 12, 21),
    texte: `Hello tout le monde ! On lance « ${g.titre} » : rendez-vous le ${g.rendezVous} pour ${activite} ensemble, tous niveaux. Qui veut être ajouté au groupe ?`,
    choix: [{ id: "oui", libelle: "Moi ! 🙋" }, { id: "non", libelle: "Pas pour moi" }],
    action: { type: "rejoindre", groupe: g.fil },
  }, cle);
}

/** une sortie proposée sur le groupe */
export function messageSortie(g: GroupeClub, auteur: MembreClub, date: string, dateSortie: string): Message {
  const cle = `${dateSortie}|${g.fil}|sortie`;
  const activite = g.seance.id === "footing" ? "Footing" : "Sortie vélo";
  return message({
    date, canal: "whatsapp", fil: g.fil, titreFil: g.titre, de: auteur.nom, heure: heureDe(cle, 8, 20),
    texte: choisirTexte(cle, [
      `${activite} ce ${g.rendezVous}, qui vient ? 🙌`,
      `On remet ça ce ${g.rendezVous} ? ${g.seance.id === "footing" ? "Allure tranquille, une petite heure." : "Parcours roulant, pause café à mi-chemin ☕"}`,
      `${activite} ce week-end, ${g.rendezVous}. Motivé·es ?`,
    ]),
    choix: [{ id: "oui", libelle: "Je viens 💪" }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "sortie", groupe: g.fil, date: dateSortie },
  }, cle);
}

/** un membre propose un verre pour le lendemain soir */
export function messageInvitationVerre(hote: MembreClub, nomJoueur: string, date: string, dateVerre: string, participants: string[]): Message {
  const cle = `${dateVerre}|${hote.id}|verre`;
  return message({
    date, canal: "whatsapp", fil: hote.id, titreFil: hote.nom, de: hote.nom, heure: heureDe(cle, 21, 23),
    texte: choisirTexte(cle, [
      `Hey ${prenomDe(nomJoueur)} ! On se fait un verre demain soir avec quelques-uns du club ? 🍻`,
      `Demain soir on va boire un coup en ville avec deux-trois personnes du club, tu viens ?`,
      `Ça te dit un verre demain après le boulot ? On sera quelques gabistes 😄`,
    ]),
    choix: [{ id: "oui", libelle: "Carrément 🍻" }, { id: "non", libelle: "Pas demain, désolé" }],
    action: { type: "invitation-verre", date: dateVerre, hote: hote.id, participants },
  }, cle);
}

/** une soirée proposée sur le groupe WhatsApp de son groupe d'amis (resto, jeux, ciné, barbecue…) */
export function messageSortieEntreAmis(base: { fil: string; titreFil: string; canal: "whatsapp" }, hote: MembreClub, activite: string, date: string, dateSortie: string, participants: string[]): Message {
  const cle = `${dateSortie}|${base.fil}|soiree-amis`;
  const jour = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][new Date(dateSortie + "T00:00:00Z").getUTCDay()];
  return message({
    date, ...base, de: hote.nom, heure: heureDe(cle, 18, 22),
    texte: choisirTexte(cle, [
      `Qui est chaud pour ${activite} ${jour} soir ? 😄`,
      `${jour[0].toUpperCase()}${jour.slice(1)} soir : ${activite}, ça vous dit ? 🙌`,
      `On se fait ${activite} ${jour} ? Ça fait longtemps !`,
    ]),
    choix: [{ id: "oui", libelle: "J'en suis ! 🙌" }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "invitation-verre", date: dateSortie, hote: hote.id, participants, activite },
  }, cle);
}

/** la veille d'une rencontre du dimanche, l'habitude de l'équipe : un verre après les interclubs */
export function messageVerreApresIC(auteur: MembreClub, equipe: number, division: string, date: string, dateVerre: string, participants: string[]): Message {
  const cle = `${dateVerre}|verre-ic|${equipe}`;
  return message({
    date, ...filEquipe(equipe, division), de: auteur.nom, heure: heureDe(cle, 20, 22),
    texte: choisirTexte(cle, [
      "Et demain soir, verre après les IC comme d'hab ? 🍻",
      "On garde la tradition : un verre après la rencontre demain ? 🍻",
      "Qui reste boire un coup après les interclubs demain ? 😄",
    ]),
    choix: [{ id: "oui", libelle: "Évidemment 🍻" }, { id: "non", libelle: "Pas cette fois, je rentre" }],
    action: { type: "invitation-verre", date: dateVerre, hote: auteur.id, participants },
  }, cle);
}

export const TEXTE_PROPOSITION_VERRE = "Qui est chaud pour un verre après la séance ce soir ? 🍻";
export const REPONSES_VERRE_OUI = ["Chaud 🍻", "Je viens !", "Ok pour moi 🙌", "Go, à toute !", "J'arrive après la douche 😄"];
export const REPONSES_VERRE_NON = ["Pas ce soir, je suis crevé·e 😴", "Désolé, je bosse tôt demain", "Une prochaine fois !"];
export const choisirReponse = (cle: string, liste: readonly string[]) => choisirTexte(cle, liste);

// ---------------------------------------------------------------- interclubs

export const filEquipe = (equipe: number, division: string) => ({ fil: `equipe-${equipe}`, titreFil: `GAB ${equipe} · ${division} 🏸`, canal: "whatsapp" as const });

/** le partenaire de l'équipe du dessus a parlé du joueur au capitaine */
export function messageSoutienPartenaire(m: MembreClub, nomJoueur: string, equipe: number, date: string): Message {
  const cle = `${date}|${m.id}|soutien`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 18, 22),
    texte: choisirTexte(cle, [
      `${prenomDe(nomJoueur)}, j'ai parlé de toi au capitaine de l'équipe ${equipe}. Je lui ai dit qu'on jouait super bien ensemble 😉`,
      `Je t'ai recommandé·e pour l'équipe ${equipe}, le capi devrait te contacter 🤞`,
    ]),
  }, cle);
}

/** l'entraîneur recommande le joueur au capitaine */
export function messageSoutienEntraineur(nomJoueur: string, equipe: number, date: string): Message {
  const cle = `${date}|entraineur|soutien`;
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 18, 22),
    texte: `${prenomDe(nomJoueur)}, j'ai glissé ton nom au capitaine de l'équipe ${equipe}. Ton investissement aux séances se voit, tu mérites ta chance.`,
  }, cle);
}

const RAISONS_SELECTION: Record<string, (detail: string) => string> = {
  classement: detail => `ta cote ${detail} est au-dessus de celle de nos titulaires depuis un bon moment (on regarde aussi la saison passée)`,
  partenaire: detail => `${detail} m'a dit beaucoup de bien de toi`,
  entraineur: () => "Jordan me dit que tu ne rates pas une séance et que tu progresses bien",
  depannage: detail => `tes ${detail} dépannages réussis cette saison nous ont convaincus`,
  valeur: detail => `avec ta progression, ${detail} dépasserait la valeur de notre équipe, et le règlement (art. 5) impose des valeurs décroissantes`,
  brule: detail => `tu as joué trop de rencontres avec nous pour redescendre (${detail})`,
};

/** le capitaine annonce la sélection */
export function messageSelection(capitaine: MembreClub, nomJoueur: string, equipe: number, division: string, voie: string, detail: string, date: string, intersaison = false): Message {
  const cle = `${date}|selection|${equipe}`;
  return message({
    date, canal: "whatsapp", fil: capitaine.id, titreFil: capitaine.nom, de: capitaine.nom, heure: heureDe(cle, 19, 22),
    texte: `Salut ${prenomDe(nomJoueur)} ! Je suis capitaine de l'équipe ${equipe} (${division}). ${RAISONS_SELECTION[voie](detail)[0].toUpperCase()}${RAISONS_SELECTION[voie](detail).slice(1)} : on aimerait que tu rejoignes l'équipe${intersaison ? " pour cette saison" : ""} ! Je t'ajoute au groupe 🙌`,
  }, cle);
}

const JOURS_RENCONTRE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export type MotifAbsenceIC = "blessure" | "absence" | "tournoi";

/**
 * un joueur de l'équipe prévient le groupe qu'il ne sera pas là à la
 * prochaine rencontre (blessure, empêchement, ou tournoi pour le joueur
 * lui-même) ; le capitaine lui répond
 */
export function messagesAbsenceIC(auteur: { id: string; nom: string; genre: Genre }, moi: boolean, motif: MotifAbsenceIC, capitaine: MembreClub | undefined,
  equipe: number, division: string, jour: string, date: string): Message[] {
  const cle = `absence-ic|${auteur.id}|${jour}`;
  const quand = JOURS_RENCONTRE[new Date(jour + "T00:00:00Z").getUTCDay()];
  const texte = choisirTexte(`${cle}|texte`, motif === "blessure" ? [
    `Mauvaise nouvelle, je me suis blessé·e 🤕 Je ne pourrai pas jouer ${quand}, désolé·e les gars.`,
    `Je suis blessé·e, pas d'interclubs pour moi ${quand}. Je viendrai encourager si je peux !`,
    `Petite blessure, je préfère ne pas forcer : je ne joue pas ${quand}. Sorry 😕`,
  ] : motif === "tournoi" ? [
    `Je suis inscrit·e en tournoi ${quand}, je ne pourrai pas être là pour la rencontre. Désolé·e !`,
    `Attention, j'ai un tournoi ${quand} : pas dispo pour les interclubs.`,
  ] : [
    `Je ne serai pas dispo ${quand}, empêchement de dernière minute 😕`,
    `Désolé·e, je ne peux pas venir ${quand} (boulot). Je vous suis de loin !`,
    `Pas là ${quand}, week-end en famille prévu depuis longtemps. Bon courage à vous 💪`,
  ]);
  const msgs = [message({ date, ...filEquipe(equipe, division), de: auteur.nom, ...(moi ? { moi: true, lu: true } : {}), heure: heureDe(cle, 9, 19), texte }, cle)];
  if (capitaine && capitaine.id !== auteur.id) {
    const cleCapi = `${cle}|capitaine`;
    const prenom = prenomDe(auteur.nom);
    msgs.push(message({
      date, ...filEquipe(equipe, division), de: capitaine.nom, heure: heureDe(cleCapi, 19, 23),
      texte: choisirTexte(cleCapi, motif === "blessure" ? [
        `Merci de prévenir ${prenom}, soigne-toi bien ! On s'organise pour la compo.`,
        `Aïe, bon rétablissement ${prenom} 🤕 Je refais la compo.`,
      ] : [
        `Ok, merci de prévenir ${prenom}. Je m'organise.`,
        `Noté ${prenom} 👍 Je cherche une solution pour la compo.`,
      ]),
    }, cleCapi));
  }
  return msgs;
}

/** la composition annoncée la veille d'une rencontre */
export function messageComposition(capitaine: MembreClub, equipe: number, division: string, lignes: { code: string; noms: string[] }[],
  remplacants: string[], adversaire: string, date: string): Message {
  const cle = `${date}|compo|${equipe}`;
  const intro = choisirTexte(cle, [`Compo de demain contre ${adversaire} 📋`, `Voilà la compo pour demain contre ${adversaire} :`, `Compo pour ${adversaire} demain, la voici :`]);
  const fin = choisirTexte(`${cle}|fin`, ["Rendez-vous 1 h avant au gymnase 💪", "On se retrouve 1 h avant pour s'échauffer. Allez le GAB ! 🔥", "1 h avant au gymnase, on va chercher la victoire 💪"]);
  return message({
    date, ...filEquipe(equipe, division), de: capitaine.nom, heure: heureDe(cle, 18, 21),
    texte: [intro, ...lignes.map(l => `${l.code} : ${l.noms.map(prenomDe).join(" / ")}`),
      ...(remplacants.length ? [`Remplaçant${remplacants.length > 1 ? "s" : ""} : ${remplacants.map(prenomDe).join(", ")}, venez encourager 📣`] : []), fin].join("\n"),
  }, cle);
}

/** le président fait le bilan de la saison passée et lance la nouvelle */
export function messageNouvelleSaison(
  nomJoueur: string, saison: string, bilan: { equipe: number; division: string; rang: number; nombre: number; evolution: string; nouvelle: string }[],
  equipeJoueur: number | null, date: string,
): Message {
  const lignes = bilan.map(b => `• Équipe ${b.equipe} : ${b.rang}e sur ${b.nombre} en ${b.division}${b.evolution === "montée" ? ` → montée en ${b.nouvelle} 🎉` : b.evolution === "descente" ? ` → descente en ${b.nouvelle}` : `, maintien`}`);
  return message({
    date, canal: "mail", fil: "president", titreFil: PRESIDENT, de: PRESIDENT, heure: "09:05",
    objet: `C'est reparti pour la saison ${saison} !`,
    texte: `Bonjour ${prenomDe(nomJoueur)},

J'espère que tu as passé un bel été. Petit retour sur les interclubs de la saison dernière :

${lignes.join("\n")}

${equipeJoueur ? `Tu repars avec l'équipe ${equipeJoueur}, on compte sur toi !` : "Les capitaines ont l'œil sur toi pour les équipes de cette saison."} Les créneaux reprennent dès cette semaine.

Bonne saison à toutes et à tous,
${SIGNATURE_PRESIDENT}`,
  }, `nouvelle-saison|${saison}`);
}

/** le mail de rentrée du président : les dates à retenir de la saison */
export function messageDatesSaison(nomJoueur: string, saison: string, dates: readonly { date: string; libelle: string }[], date: string): Message {
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const quand = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`; };
  return message({
    date, canal: "mail", fil: "president", titreFil: PRESIDENT, de: PRESIDENT, heure: "09:20",
    objet: `Saison ${saison} : les dates à retenir`,
    texte: `Bonjour ${prenomDe(nomJoueur)},

Nouvelle saison, nouveaux objectifs ! Voici les grands rendez-vous de l'année, à noter dans ton agenda :

${dates.map(x => `• ${quand(x.date)} : ${x.libelle}`).join("\n")}

Les inscriptions aux tournois ouvrent trois mois avant, et le groupe WhatsApp du club relaiera chaque événement.

Belle saison à toi,
${SIGNATURE_PRESIDENT}`,
  }, `dates-saison|${saison}`);
}

// ---------------------------------------------------------------- blessures et dépannage

/** l'entraîneur apprend la blessure */
export function messageBlessure(nomJoueur: string, blessure: string, fourchette: string, date: string): Message {
  const cle = `${date}|blessure`;
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 20, 23),
    texte: `Aïe ${prenomDe(nomJoueur)}, j'ai appris pour ta blessure (${blessure.toLowerCase()}). Repos complet, on ne force pas : retour estimé ${fourchette}. Je préviens les capitaines. Soigne-toi bien 🤕`,
  }, cle);
}

export function messageRetourBlessure(nomJoueur: string, date: string): Message {
  const cle = `${date}|retour-blessure`;
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 18, 21),
    texte: `Content de te savoir remis·e ${prenomDe(nomJoueur)} ! Reprends en douceur les premiers jours, ne charge pas trop d'un coup.`,
  }, cle);
}

/** un ami monte une équipe pour un tournoi par équipes et invite le joueur */
export function messageInvitationEquipe(capitaine: MembreClub, autres: readonly MembreClub[], nomJoueur: string, nomTournoi: string, dateTournoi: string, tournoiId: string, date: string, note = ""): Message {
  const cle = `${tournoiId}|invitation-equipe`;
  const avec = autres.length ? ` avec ${autres.map(x => prenomDe(x.nom)).join(" et ")}` : "";
  return message({
    date, canal: "whatsapp", fil: capitaine.id, titreFil: capitaine.nom, de: capitaine.nom, heure: heureDe(cle, 12, 22),
    texte: `Hello ${prenomDe(nomJoueur)} ! Je monte une équipe pour le ${nomTournoi} le ${Number(dateTournoi.slice(8, 10))}/${dateTournoi.slice(5, 7)}${avec}. Tu viens avec nous ? 🏸${note ? ` ${note}` : ""}`,
    choix: [{ id: "oui", libelle: "Carrément, inscris-moi !" }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "equipe", tournoiId, capitaine: capitaine.id, coequipiers: [capitaine.id, ...autres.map(x => x.id)] },
  }, cle);
}

/** à l'intersaison, l'entraîneur propose au joueur le capitanat de son équipe */
export function messageCapitanat(nomJoueur: string, equipe: number, division: string, date: string): Message {
  const cle = `${date}|capitanat|${equipe}`;
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 18, 21),
    texte: `${prenomDe(nomJoueur)}, on a fait le point avec le bureau pour la nouvelle saison. Tu connais l'équipe ${equipe} par cœur et on te fait confiance : est-ce que tu voudrais en être le capitaine (${division}) ? Tu ferais les compositions de chaque rencontre.`,
    choix: [{ id: "oui", libelle: "Avec plaisir, je prends !" }, { id: "non", libelle: "Pas cette saison" }],
    action: { type: "capitanat", equipe },
  }, cle);
}

/** le capitaine de l'équipe du dessus demande un dépannage */
export function messageDepannage(
  capitaine: MembreClub, absent: MembreClub, nomJoueur: string, equipe: number, division: string, date: string, dateRencontre: string, avertissement?: string,
): Message {
  const cle = `${dateRencontre}|depannage|${equipe}`;
  const jour = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][new Date(dateRencontre + "T00:00:00Z").getUTCDay()];
  return message({
    date, canal: "whatsapp", fil: capitaine.id, titreFil: capitaine.nom, de: capitaine.nom, heure: heureDe(cle, 18, 22),
    texte: `Salut ${prenomDe(nomJoueur)} ! ${prenomDe(absent.nom)} ne peut pas venir et on joue ${jour} en ${division} avec l'équipe ${equipe}. Tu pourrais nous dépanner ? Ce serait l'occasion de te montrer 😉${avertissement ? `

⚠️ ${avertissement}` : ""}`,
    choix: [{ id: "oui", libelle: "Je suis dispo 💪" }, { id: "non", libelle: "Désolé, pas possible" }],
    action: { type: "depannage", date: dateRencontre, equipe },
  }, cle);
}

/** un membre sollicité est déjà inscrit avec son partenaire habituel */
export function messageRefusPartenaire(m: MembreClub, habituel: { nom: string }, nomJoueur: string, tournoi: string, discipline: string, date: string): Message {
  const cle = `${date}|${m.id}|${tournoi}|refus`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, [
      `Ah zut ${prenomDe(nomJoueur)}, je suis déjà inscrit·e en ${discipline} avec ${prenomDe(habituel.nom)} au ${tournoi} 😕 On se fait le suivant ?`,
      `Désolé·e, pour le ${tournoi} je joue déjà avec ${prenomDe(habituel.nom)}, on fait tous nos tournois ensemble. Une prochaine fois !`,
    ]),
  }, cle);
}

/** un membre qui ne fera pas ce tournoi : il ne joue presque qu'en interclubs, ou ce week-end ne lui dit rien */
export function messageRefusTournoi(m: MembreClub, interclubs: boolean, nomJoueur: string, tournoi: string, date: string): Message {
  const cle = `${date}|${m.id}|${tournoi}|refus-tournoi`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, interclubs ? [
      `C'est gentil ${prenomDe(nomJoueur)} ! Mais je ne fais quasiment pas de tournois, moi c'est surtout les interclubs 😅`,
      `Merci de penser à moi ! Les tournois c'est pas trop mon truc, je garde mes week-ends pour les interclubs 🙂`,
    ] : [
      `Ah ce week-end-là je ne pourrai pas pour le ${tournoi}, désolé·e 😕`,
      `Le ${tournoi} ? Pas cette fois, j'ai déjà prévu autre chose. Une prochaine fois !`,
    ]),
  }, cle);
}

/** un membre qui joue avec ses amis habituels ce week-end-là */
export function messageRefusCercle(m: MembreClub, nomJoueur: string, tournoi: string, date: string): Message {
  const cle = `${date}|${m.id}|${tournoi}|refus-cercle`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, [
      `Ah désolé·e ${prenomDe(nomJoueur)}, pour le ${tournoi} on s'est déjà organisé entre amis 😅`,
      `Merci ! Mais au ${tournoi} je joue avec mes potes habituels, on y va tous ensemble. Une prochaine fois ?`,
    ]),
  }, cle);
}

/** un membre qui décline : ce n'est pas sa discipline, ou son tableau fort tombe le même jour */
export function messageRefusDiscipline(m: MembreClub, nomJoueur: string, tournoi: string, discipline: string, tableauFort: string | null, date: string): Message {
  const cle = `${date}|${m.id}|${tournoi}|refus-discipline`;
  const d = discipline.toLowerCase();
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, tableauFort ? [
      `Merci ${prenomDe(nomJoueur)} ! Mais au ${tournoi} le ${d} tombe le même jour que le ${tableauFort.toLowerCase()}, et je préfère faire mon ${tableauFort.toLowerCase()} 😉`,
      `Ah, ça tombe en même temps que mon ${tableauFort.toLowerCase()} au ${tournoi}, je reste sur mon tableau. Désolé·e !`,
    ] : [
      `C'est sympa ${prenomDe(nomJoueur)}, mais le ${d} c'est vraiment pas mon truc 😅`,
      `Je ne joue presque jamais en ${d}, je vais passer pour le ${tournoi}. Merci quand même !`,
    ]),
  }, cle);
}

/** un joueur N qui a l'habitude de jouer loin propose un gros tournoi national, covoiturage compris */
export function messageVoyage(m: MembreClub, nomJoueur: string, tournoi: { id: string; nom: string; ville: string; distance: number; date: string }, discipline: string, date: string): Message {
  const cle = `${date}|${tournoi.id}|voyage`;
  const jour = `${Number(tournoi.date.slice(8, 10))}/${tournoi.date.slice(5, 7)}`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, [
      `${prenomDe(nomJoueur)}, je monte au ${tournoi.nom} le ${jour} (${tournoi.distance} km). Il y aura du très lourd, parfait pour progresser. Tu viens ? On partage la route 🚗`,
      `Ça te dit un gros tournoi ? Le ${tournoi.nom}, le ${jour}. C'est loin mais les matchs valent le déplacement 💪 Je peux t'emmener.`,
    ]),
    choix: [{ id: "oui", libelle: `Je m'inscris (${discipline}) 🚗` }, { id: "non", libelle: "Trop loin pour moi" }],
    action: { type: "voyage", tournoiId: tournoi.id, discipline },
  }, cle);
}

// ---------------------------------------------------------------- créneaux attribués

/**
 * un créneau s'ouvre au niveau du joueur : son entraîneur l'invite à venir
 * l'essayer. Réponse obligatoire ; s'il a déjà ses trois créneaux, accepter
 * veut dire en laisser un.
 */
export function messageInvitationCreneau(nomJoueur: string, c: Creneau, date: string, attribues: readonly Creneau[], max: number): Message {
  const coach = c.entraineur!;
  const cle = `${date}|creneau|${c.id}`;
  const prenom = prenomDe(nomJoueur);
  const accroche = c.id === "lundi"
    ? `Salut ${prenom} ! Maintenant que tu es dans les deux premières équipes, ta place est aussi le lundi soir (19h30-21h30), à l'entraînement des équipes 1 et 2. Tu viens ?`
    : choisirTexte(cle, [
      `Salut ${prenom}, j'ai vu que tu progresses bien 👀 Ça te dirait de venir essayer l'${libelleLongCreneau(c)} ?`,
      `Hello ${prenom} ! Avec ton nouveau niveau, l'${libelleLongCreneau(c)} serait parfait pour toi. Tu veux venir essayer ?`,
    ]);
  const plein = attribues.length >= max;
  return message({
    date, ...filCoach(coach), de: COACHS[coach].titre, heure: heureDe(cle, 18, 22),
    texte: `${accroche}${plein ? ` Tu as déjà ${max} créneaux encadrés, il faudrait en laisser un.` : " Ce serait dès la semaine prochaine."}`,
    choix: [
      ...(plein
        ? attribues.map(x => ({ id: `remplacer:${x.id}`, libelle: `Oui, à la place du ${libelleCourtCreneau(x).replace(/^le /, "")}` }))
        : [{ id: "oui", libelle: "Oui avec plaisir, je serai là ! 💪" }]),
      { id: "non", libelle: "Non merci, pas pour l'instant" },
    ],
    action: { type: "creneau", creneau: c.id },
  }, cle);
}

export const reponseInvitationCreneau = (accepte: boolean, c: Creneau, cle: string) => accepte
  ? choisirTexte(cle, [`Top, à ${libelleCourtCreneau(c).replace(/^le /, "")} alors ! 🙌`, `Super, je t'ajoute au groupe. À ${libelleCourtCreneau(c).replace(/^le /, "")} !`])
  : choisirTexte(cle, ["Pas de souci, la porte reste ouverte. Dis-moi si tu changes d'avis.", "Ok, aucun problème. Si un jour ça te tente, fais-moi signe."]);

const enumerer = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`);

/** le joueur demande au directeur sportif de changer ses créneaux */
export const texteDemandeCreneaux = (creneaux: readonly Creneau[]) =>
  `Salut ${COACHS[DIRECTEUR_SPORTIF].prenom}, est-ce qu'à partir de la semaine prochaine je pourrais changer mes créneaux pour ${enumerer(creneaux.map(libelleCourtCreneau))} ?`;

/** la réponse du directeur sportif à une demande de changement */
export function reponseDemandeCreneaux(accepte: boolean, raison: "frequence" | "assiduite" | "confiance", creneaux: readonly Creneau[], date: string): Message {
  const cle = `${date}|creneaux|reponse`;
  const texte = accepte
    ? choisirTexte(cle, [
      `Ok pour moi 👍 À partir de lundi : ${enumerer(creneaux.map(libelleCourtCreneau))}. Je préviens les autres.`,
      `Ça marche, on fait comme ça dès lundi. Bon entraînement !`,
    ])
    : raison === "frequence" ? "On a déjà changé tes créneaux il y a peu. On garde l'organisation actuelle un moment, on en reparle dans quelques semaines."
    : raison === "assiduite" ? "Montre-moi d'abord que tu es régulier·e sur tes créneaux actuels, et on en reparle."
    : "Je préfère attendre un peu : je ne te connais pas encore assez pour bouger les groupes. Continue comme ça !";
  return message({ date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 12, 21), texte }, cle);
}

// ---------------------------------------------------------------- agenda du club

const JOURS_AGENDA = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS_AGENDA = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const jourLong = (iso: string) => `${JOURS_AGENDA[new Date(iso + "T00:00:00Z").getUTCDay()]} ${Number(iso.slice(8, 10))} ${MOIS_AGENDA[Number(iso.slice(5, 7)) - 1]}`;

/** le club annonce un créneau annulé sur son groupe */
export function messageAnnulation(a: Annulation): Message {
  const cle = `${a.date}|annulation`;
  return message({
    date: a.annonce, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: PRESIDENT, heure: heureDe(cle, 9, 19),
    texte: `⚠️ Créneaux annulés ${jourLong(a.date)} ${a.plage === "soir" ? "en soirée" : "toute la journée"} à ${a.salle.replace("Centre Sportif ", "")} : ${a.raison}. Désolés pour la gêne, on se retrouve aux créneaux suivants !`,
  }, cle);
}

/** le club invite ses adhérents à un événement */
export function messageEvenement(e: EvenementClub, date: string, tournoi?: { nom: string; ville: string; cloture: string }): Message {
  const cle = `${e.date}|${e.id}|invitation`;
  return message({
    date, canal: "whatsapp", fil: GROUPE_CLUB.fil, titreFil: GROUPE_CLUB.titre, de: PRESIDENT, heure: heureDe(cle, 10, 20),
    texte: `📣 ${e.nom} ${e.fin ? `le week-end du ${jourLong(e.date)}` : `${jourLong(e.date)}`} : ${e.description}.${tournoi ? ` Cette année : ${tournoi.nom} (${tournoi.ville}). ⚠️ Le gîte, on s'en occupe, mais l'inscription au tournoi, c'est à chacun de la faire, avant le ${jourLong(tournoi.cloture)} !` : ""} ${e.occupeClemenceau ? "Les créneaux du soir à Clemenceau sont libérés pour l'occasion. " : ""}Dites-nous si vous venez, ce sera l'occasion de croiser les joueurs des autres créneaux ! 🙌`,
    choix: [{ id: "oui", libelle: e.femmes ? "Je viens avec une copine 💃" : "Je m'inscris 🙋" }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "evenement", id: e.id, date: e.date },
  }, cle);
}

/** le club propose un stage pendant les vacances */
export function messageStage(st: Stage, nomJoueur: string, date: string, enchaine: readonly string[] = []): Message {
  const cle = `${st.debut}|${st.id}|mail`;
  return message({
    date, canal: "mail", fil: "stages", titreFil: "GAB · Stages", de: "GAB · Stages", heure: heureDe(cle, 9, 18),
    objet: st.nom,
    texte: `Bonjour ${prenomDe(nomJoueur)},

Le club organise un ${st.nom.toLowerCase()} du ${jourLong(st.debut)} au ${jourLong(st.fin)}, de 9 h à 16 h, encadré par ${st.entraineur.split(" ")[0]}.
${st.niveau === "performance" ? "Ouvert aux jeunes et aux adultes classés D8 et plus : technique, physique, matchs à thème, avec un groupe resserré." : "Ouvert aux jeunes et aux adultes jusqu'à D8 : les bases techniques, beaucoup de volume, dans la bonne humeur."}

Quatre journées complètes : de quoi progresser vite, et rencontrer d'autres joueurs du club.${enchaine.length ? `

Attention : tu as ${enchaine.join(" et ")} le week-end qui suit. Quatre jours de stage, ça fatigue : tu risques d'y arriver entamé.` : ""}

Sportivement,
Le pôle stages du GAB`,
    choix: [{ id: "oui", libelle: "Je m'inscris aux 4 jours ✅" }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "stage", id: st.id, date: st.debut },
  }, cle);
}

/** l'entraîneur remarque le moral du joueur : en berne, ou à bloc */
export function messageMotivation(nomJoueur: string, niveau: "basse" | "haute", date: string): Message {
  const cle = `${date}|motivation|${niveau}`;
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 18, 22),
    texte: niveau === "basse" ? choisirTexte(cle, [
      `${prenomDe(nomJoueur)}, t'as l'air un peu cramé en ce moment. Lève le pied quelques jours, va boire un coup avec le groupe, et trouve-toi un tournoi sympa pour te relancer 😉`,
      `Je te sens moins dedans ces temps-ci. C'est normal, ça arrive à tout le monde : coupe un peu, et reviens avec l'envie.`,
    ]) : choisirTexte(cle, [
      `T'es en feu en ce moment ${prenomDe(nomJoueur)} 🔥 Profite de la dynamique, c'est le moment d'aller chercher des perfs.`,
      `Super état d'esprit en ce moment, ça se voit sur le terrain. Continue comme ça 💪`,
    ]),
  }, cle);
}

/** Jordan organise le planning des gros tournois d'un jeune bien classé, et l'y accompagne */
export function messagePlanningJeunes(nomJoueur: string, tournois: readonly { id: string; nom: string; date: string }[], date: string): Message {
  const cle = `${date}|planning-jeunes`;
  const liste = tournois.map(t => `• ${t.nom}, le ${Number(t.date.slice(8, 10))}/${t.date.slice(5, 7)}`).join("\n");
  return message({
    date, ...FIL_ENTRAINEUR, de: ENTRAINEUR, heure: heureDe(cle, 18, 21),
    texte: `Salut ${prenomDe(nomJoueur)} ! Avec ton niveau, je te propose ce programme de gros tournois pour les semaines à venir :\n${liste}\nJe m'occupe des inscriptions et je viens te coacher sur place 💪`,
    choix: [{ id: "oui", libelle: "Carrément, merci Jordan ! 🔥" }, { id: "non", libelle: "Pas cette fois, je préfère souffler" }],
    action: { type: "planning-jeunes", tournois: tournois.map(t => t.id) },
  }, cle);
}

/** remplaçant dans son équipe : le capitaine de l'équipe du dessous lui propose de venir jouer avec eux */
export function messageRenfort(capitaine: MembreClub, nomJoueur: string, equipe: number, equipeHaute: number, division: string, date: string, dateRencontre: string): Message {
  const cle = `${dateRencontre}|renfort|${equipe}`;
  return message({
    date, canal: "whatsapp", fil: capitaine.id, titreFil: capitaine.nom, de: capitaine.nom, heure: heureDe(cle, 19, 22),
    texte: `Salut ${prenomDe(nomJoueur)} ! J'ai vu que tu n'es pas dans la compo de l'équipe ${equipeHaute} demain. On joue aussi en ${division} avec l'équipe ${equipe} : tu viens avec nous plutôt que de regarder ? 😉`,
    choix: [{ id: "oui", libelle: "Avec plaisir, je viens ! 💪" }, { id: "non", libelle: "Non, je reste avec l'équipe " + equipeHaute }],
    action: { type: "depannage", date: dateRencontre, equipe, renfort: true },
  }, cle);
}

/** un membre qui apprécie le joueur lui propose de faire équipe sur un tournoi proche */
export function messagePropositionTournoi(m: MembreClub, nomJoueur: string, tournoi: { id: string; nom: string; date: string }, discipline: string, date: string): Message {
  const cle = `${date}|${tournoi.id}|proposition|${m.id}`;
  const jour = `${Number(tournoi.date.slice(8, 10))}/${tournoi.date.slice(5, 7)}`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, [
      `Hello ${prenomDe(nomJoueur)} ! Je m'inscris au ${tournoi.nom} le ${jour}. On fait le ${discipline} ensemble ? 🏸`,
      `Ça te dit le ${tournoi.nom} le ${jour} ? Je cherche quelqu'un pour le ${discipline}, j'ai pensé à toi 😉`,
      `Dispo le ${jour} ? Il y a le ${tournoi.nom}, ce serait cool de jouer le ${discipline} ensemble !`,
    ]),
    choix: [{ id: "oui", libelle: `Carrément, inscris-nous en ${discipline} ! 🙌` }, { id: "non", libelle: "Pas dispo ce week-end" }],
    action: { type: "voyage", tournoiId: tournoi.id, discipline },
  }, cle);
}

/** le week-end déplacement club approche : un membre propose de jouer un tableau ensemble (même action qu'une proposition de tournoi) */
export function messagePropositionDeplacement(m: MembreClub, nomJoueur: string, tournoi: { id: string; nom: string; date: string }, discipline: string, date: string): Message {
  const cle = `${date}|${tournoi.id}|deplacement|${m.id}`;
  return message({
    date, canal: "whatsapp", fil: m.id, titreFil: m.nom, de: m.nom, heure: heureDe(cle, 12, 22),
    texte: choisirTexte(cle, [
      `Hello ${prenomDe(nomJoueur)} ! Tu viens au week-end déplacement du club ? On fait le ${discipline} ensemble au ${tournoi.nom} ? 🚐🏸`,
      `Le déplacement club approche (${tournoi.nom}) ! Je cherche quelqu'un pour le ${discipline}, ça te dit ? Ambiance gîte garantie 😄`,
      `On sera tous au ${tournoi.nom} pour le week-end club 🎉 Partant·e pour le ${discipline} avec moi ?`,
    ]),
    choix: [{ id: "oui", libelle: `Carrément, inscris-nous en ${discipline} ! 🙌` }, { id: "non", libelle: "Pas cette fois" }],
    action: { type: "voyage", tournoiId: tournoi.id, discipline },
  }, cle);
}

/** qualifié pour la finale du circuit départemental jeunes : la convocation du comité */
export function messageFinaleJeunes(nomJoueur: string, t: Tournoi, rang: number, date: string): Message {
  const cle = `${date}|finale-jeunes`;
  return message({
    date, canal: "mail", fil: "comite38", titreFil: "Comité de l'Isère · Jeunes", de: "Comité de l'Isère · Jeunes", heure: heureDe(cle, 9, 18),
    objet: "Qualification pour la finale du circuit départemental jeunes",
    texte: `Bonjour ${prenomDe(nomJoueur)},

Félicitations : tu termines ${rang === 1 ? "1er" : `${rang}e`} du circuit départemental jeunes de ta catégorie, et tu es qualifié${"·e"} pour la finale, lors des ${t.nom.toLowerCase()} le ${Number(t.date.slice(8, 10))}/${t.date.slice(5, 7)} à ${t.ville}.

Huit joueurs par tableau, deux poules de quatre, puis demi-finales et finale. Le titre de champion de l'Isère est en jeu !

Merci de confirmer ta participation.

La commission jeunes du comité de l'Isère`,
    choix: [{ id: "oui", libelle: "Je confirme ma participation 🏆" }, { id: "non", libelle: "Je ne pourrai pas venir" }],
    action: { type: "finale-jeunes", tournoi: t },
  }, cle);
}

// ---------------------------------------------------------------- sondage de présence

const JOURS_GROUPE = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const MOIS_SONDAGE = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** le groupe WhatsApp d'un créneau encadré, comme au club : « Compétiteurs Adultes Mardi » */
export function filCreneau(c: Creneau): { fil: string; titreFil: string; canal: "whatsapp" } {
  const jour = JOURS_GROUPE[c.jour];
  const titre = c.jeunes ? `Jeunes ${jour}` : c.id === "lundi" ? `Équipes 1 et 2 ${jour}`
    : `Compétiteurs Adultes ${jour}${c.genre ? (c.genre === "homme" ? " Hommes" : " Femmes") : ""}`;
  return { fil: `groupe-creneau-${c.id}`, titreFil: titre, canal: "whatsapp" };
}

/**
 * quelques jours avant la fin du mois, Jordan poste sur le groupe du créneau
 * un sondage avec toutes les séances du mois suivant : chacun coche celles
 * où il vient
 */
export function messageSondagePresence(c: Creneau, dates: readonly string[], date: string): Message {
  const mois = MOIS_SONDAGE[Number(dates[0].slice(5, 7)) - 1];
  const cle = `sondage-presence|${c.id}|${dates[0].slice(0, 7)}`;
  return message({
    date, ...filCreneau(c), de: DIRECTEUR_SPORTIF, heure: heureDe(cle, 18, 22),
    texte: choisirTexte(`${cle}|texte`, [
      `📊 Sondage présence ${mois} : cochez les séances où vous venez, que je prépare les terrains et les groupes 🙏`,
      `Hello tout le monde ! Le sondage de ${mois} est là, merci de cocher vos présences avant la fin du mois 🏸`,
      `📅 Présences ${mois} : votez pour chaque séance, ça m'aide à organiser. Merci !`,
    ]),
    action: { type: "sondage-presence", creneau: c.id, dates: [...dates] },
  }, cle);
}
