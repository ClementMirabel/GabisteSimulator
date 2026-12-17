import { describe, expect, it } from "vitest";
import { plusJours } from "./calendrier";
import { CODES_IC, CODES_TOP12, erreurCompositionIC, type Aligne } from "./interclubs";
import {
  avancerJourAuto, candidatsIC, compositionProposeeIC, definirCompositionIC, nouvellePartie, prochaineRencontreCapitaine, repondre, saisonSuivante, type Partie,
} from "./partie";
import { PROFIL_D7 } from "./scenarios";

const jusquA = (p: Partie, date: string) => { while (p.date < date && !p.terminee) p = avancerJourAuto(p); return p; };
const partie = () => jusquA(nouvellePartie({ nom: "Moi", genre: "homme", attributs: PROFIL_D7 }, 4), "2026-09-03");

describe("composition d'un capitaine (règles d'interclubs)", () => {
  const j = (id: string, genre: "homme" | "femme", cote: number, mute = false): Aligne =>
    ({ id, nom: id, genre, cotes: { simple: cote, double: cote, mixte: cote }, niveau: { simple: cote, double: cote, mixte: cote }, ...(mute ? { mute } : {}) });
  const joueurs = [j("h1", "homme", 1600), j("h2", "homme", 1500), j("h3", "homme", 1400), j("f1", "femme", 1500), j("f2", "femme", 1400), j("f3", "femme", 1300)];
  const bonne = { SH1: ["h1"], SH2: ["h2"], SD1: ["f1"], SD2: ["f2"], DH1: ["h3", "h2"], DD1: ["f3", "f2"], DX1: ["h1", "f1"], DX2: ["h3", "f3"] };

  it("une composition réglementaire passe ; un match vide est un forfait accepté", () => {
    expect(erreurCompositionIC(CODES_IC, joueurs, bonne)).toBeNull();
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, DD1: [] })).toBeNull();
  });

  it("refusée : mauvais genre, deux matchs dans la même discipline, trois matchs, hiérarchie, joueur absent, paire incomplète", () => {
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, SD2: ["h3"] })).toMatch(/une femme/);
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, DX2: ["h1", "f3"] })).toMatch(/même discipline/);
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, DH1: ["h1", "h2"] })).toMatch(/trois matchs|même discipline/);
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, SH1: ["h2"], SH2: ["h1"] })).toMatch(/hiérarchie/);
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, SH2: ["inconnu"] })).toMatch(/pas disponible/);
    expect(erreurCompositionIC(CODES_IC, joueurs, { ...bonne, DD1: ["f3"] })).toMatch(/il manque/);
  });

  it("deux mutés au plus ; en Top 12, seuls les 6 matchs comptent", () => {
    const mutes = joueurs.map((x, i) => (i < 3 ? { ...x, mute: true } : x));
    expect(erreurCompositionIC(CODES_IC, mutes, bonne)).toMatch(/mutés/);
    expect(erreurCompositionIC(CODES_TOP12, joueurs, { SH1: ["h1"], SD1: ["f1"], DH1: ["h2", "h3"], DD1: ["f2", "f3"], DX1: ["h1", "f1"], DX2: ["h2", "f2"] })).toBeNull();
  });
});

describe("capitanat dans une partie", () => {
  it("capitaine, le joueur fixe la composition de la prochaine rencontre et c'est elle qui est jouée", () => {
    let p = partie();
    expect(p.equipe).not.toBeNull();
    p = { ...p, capitanat: p.equipe };
    const { rencontre } = prochaineRencontreCapitaine(p)!;
    p = jusquA(p, plusJours(rencontre.date, -3));
    const compo = compositionProposeeIC(p, rencontre.id);
    // une composition fautive est refusée
    const [code] = Object.entries(compo).find(([c, x]) => c.startsWith("SH") && x?.length)!;
    expect(() => definirCompositionIC(p, rencontre.id, { ...compo, [code]: [candidatsIC(p, rencontre.id).find(x => x.genre === "femme")!.id] })).toThrow(/un homme/);
    p = definirCompositionIC(p, rencontre.id, compo);
    p = jusquA(p, plusJours(rencontre.date, 1));
    const jouee = p.interclubs.poules.find(po => po.equipeGab === p.capitanat)!.rencontres.find(r => r.id === rencontre.id)!;
    expect(jouee.jouee).toBe(true);
    const k = jouee.domicile === `gab-${p.capitanat}` ? 0 : 1;
    // chaque match joué l'a été par les joueurs choisis (sauf un absent de dernière minute)
    const conformes = jouee.matchs!.filter(m => m.code !== "MO" && (compo[m.code as keyof typeof compo] ?? []).join() === m.joueurs[k].join());
    expect(conformes.length).toBeGreaterThanOrEqual(jouee.matchs!.length - 2);
    expect(p.journal.some(e => /ta composition est envoyée/.test(e.texte))).toBe(true);
  }, 60000);

  it("à l'intersaison, le club propose le capitanat à qui stagne dans son équipe avec la confiance de l'entraîneur ; pas sans", () => {
    const fin = (confiance: number, debut: number | null) => {
      const p = partie();
      return saisonSuivante({ ...p, terminee: true, equipeDebutSaison: debut ?? p.equipe, entraineur: { ...p.entraineur!, confiance } });
    };
    const proposee = fin(85, null);
    const offre = proposee.messages!.find(m => m.action?.type === "capitanat");
    expect(offre).toBeDefined();
    const apres = repondre(proposee, offre!.id, "oui");
    expect(apres.capitanat).toBe(proposee.equipe);
    // confiance trop faible, ou équipe changée en cours de saison : pas d'offre
    expect(fin(40, null).messages!.some(m => m.action?.type === "capitanat")).toBe(false);
    const p = partie();
    expect(fin(85, (p.equipe ?? 1) + 1).messages!.some(m => m.action?.type === "capitanat")).toBe(false);
  }, 60000);
});

describe("brûlage dans une partie", () => {
  it("chaque rencontre jouée compte, même quand l'équipe en joue deux dans la journée", () => {
    let p = partie();
    const poule = p.interclubs.poules.find(po => po.equipeGab === p.equipe)!;
    const gab = `gab-${p.equipe}`;
    const parJour = new Map<string, number>();
    for (const r of poule.rencontres) if ([r.domicile, r.exterieur].includes(gab)) parJour.set(r.date, (parJour.get(r.date) ?? 0) + 1);
    const jour = [...parJour].filter(([d, n]) => n >= 2 && d > p.date).map(([d]) => d).sort()[0];
    expect(jour).toBeDefined();
    p = jusquA(p, plusJours(jour, 1));
    const jouees = p.interclubs.poules.find(po => po.equipeGab === poule.equipeGab)!.rencontres
      .filter(r => r.jouee && r.matchs?.some(m => m.joueurs.some(c => c.includes("joueur"))));
    expect(p.compteurIC?.rencontres[poule.equipeGab] ?? 0).toBe(jouees.length);
  }, 60000);

  it("la veille d'une rencontre, le temps n'avance pas tant que la composition n'est pas validée", async () => {
    const { avancerJour, avancerJusquAuLundi, compositionAFaire } = await import("./partie");
    let p = partie();
    p = { ...p, capitanat: p.equipe };
    const { rencontre } = prochaineRencontreCapitaine(p)!;
    const veille = plusJours(rencontre.date, -1);
    p = jusquA(p, veille);
    expect(compositionAFaire(p)).toMatchObject({ type: "interclubs", aRefaire: false });
    expect(avancerJour(p)).toBe(p);
    expect(avancerJusquAuLundi(p).date).toBe(veille);
    const compo = compositionProposeeIC(p, rencontre.id);
    const q = definirCompositionIC(p, rencontre.id, compo);
    expect(compositionAFaire(q)).toBeNull();
    expect(avancerJour(q).date).toBe(rencontre.date);
    // un joueur aligné se blesse entre-temps : la composition est à refaire, et celle proposée tient
    const blesse = Object.values(compo).flat().find(id => id && id !== "joueur")!;
    const r = { ...q, blessuresMembres: [{ id: blesse, debut: p.date, fin: plusJours(p.date, 20), nom: "entorse" }] } as unknown as Partie;
    if (!candidatsIC(r, rencontre.id).some(x => x.id === blesse)) expect(compositionAFaire(r)).toMatchObject({ aRefaire: true });
  }, 60000);
});
