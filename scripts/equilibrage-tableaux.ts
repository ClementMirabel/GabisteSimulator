/**
 * Spécialisation par tableau : une saison à placer ses points selon les poids d'un tableau, avec des
 * tournois dans ce tableau seulement, pour comparer simple, double et mixte.
 *
 *   node scripts/equilibrage-tableaux.ts
 */
import { DISCIPLINES, POIDS_DISCIPLINES, noteDiscipline, type Discipline } from "../src/moteur/niveau.ts";
import { attributsUniformes } from "../src/moteur/attributs.ts";
import { avancerSemaine, inscriptionConseillee, nouvellePartie, type Partie } from "../src/moteur/partie.ts";
import { placerSelonTravail } from "../src/moteur/progression.ts";
import { parametresDuJoueur } from "../src/moteur/profils.ts";

const PROFIL_DEPART = { ...attributsUniformes(54), explosivite: 52, endurance: 52, recuperation: 52, deplacement: 52, lectureJeu: 50, sangFroid: 50 };
const GRAINES = Array.from({ length: 12 }, (_, i) => i + 1);

function saison(d: Discipline, graine: number): Partie {
  let p = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_DEPART, profil: "adulte" }, graine);
  let s = 0;
  while (!p.terminee) {
    if (s % 2 === 0) p = inscriptionConseillee(p, [d]);
    p = avancerSemaine(p);
    // les points de la semaine vont aux attributs qui comptent le plus dans ce tableau
    p = { ...p, etat: placerSelonTravail(p.etat, POIDS_DISCIPLINES[d], parametresDuJoueur(p.joueur.profil, p.joueur.age)) };
    s++;
  }
  return p;
}

const depart = nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_DEPART, profil: "adulte" }, 1);
console.log("Départ :", DISCIPLINES.map(d => `${d} ${depart.classements[d]} ${depart.cotes[d]} (note ${noteDiscipline(depart.etat.attributs, d).toFixed(1)})`).join(" · "));
for (const d of DISCIPLINES) {
  const ps = GRAINES.map(g => saison(d, g));
  const moy = (f: (p: Partie) => number) => ps.reduce((a, p) => a + f(p), 0) / ps.length;
  const v = moy(p => p.resultats.filter(r => r.discipline === d).reduce((a, r) => a + r.victoires, 0));
  const dd = moy(p => p.resultats.filter(r => r.discipline === d).reduce((a, r) => a + r.defaites, 0));
  console.log(`Spécialiste ${d.padEnd(6)} : cote ${d} ${Math.round(moy(p => p.cotes[d]))} (+${Math.round(moy(p => p.cotes[d] - depart.cotes[d]))}), note ${moy(p => noteDiscipline(p.etat.attributs, d)).toFixed(1)}, V/D ${v.toFixed(0)}/${dd.toFixed(0)}, classements ${ps.slice(0, 6).map(p => p.classements[d]).join(" ")}`);
}
