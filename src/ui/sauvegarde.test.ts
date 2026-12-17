import { beforeEach, describe, expect, it } from "vitest";
import { attributsDeDepart, nouvellePartie } from "../moteur/partie";

/** un stockage du navigateur simulé, avec une limite de taille réglable */
function stockage(limite = Infinity) {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const total = [...m.entries()].filter(([x]) => x !== k).reduce((s, [, y]) => s + y.length, 0) + v.length;
      if (total > limite) throw new Error("QuotaExceededError");
      m.set(k, v);
    },
    removeItem: (k: string) => { m.delete(k); },
    m,
  };
}

const partie = () => nouvellePartie({ nom: "Test S", genre: "homme", attributs: attributsDeDepart("homme") }, 7);

describe("sauvegarde à toute épreuve", () => {
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = stockage(); });

  it("une sauvegarde illisible n'est jamais effacée : le problème et la sauvegarde brute sont rendus", async () => {
    const { chargerPartie } = await import("./sauvegarde");
    localStorage.setItem("gabiste-simulateur:partie", "{ pas du json");
    const c = chargerPartie();
    expect(c.partie).toBeNull();
    expect(c.probleme).toBeTruthy();
    expect(c.brut).toBe("{ pas du json");
    expect(localStorage.getItem("gabiste-simulateur:partie")).toBe("{ pas du json");
  });

  it("un chargement réussi garde une copie de secours, qu'on peut reprendre si la sauvegarde s'abîme", async () => {
    const { chargerPartie, chargerSecours, enregistrer } = await import("./sauvegarde");
    enregistrer(partie());
    expect(chargerPartie().partie?.joueur.nom).toBe("Test S");
    localStorage.setItem("gabiste-simulateur:partie", JSON.stringify({ ...partie(), version: 99 }));
    const c = chargerPartie();
    expect(c.probleme).toMatch(/format 99/);
    expect(chargerSecours()?.joueur.nom).toBe("Test S");
  });

  it("stockage plein : la copie de secours cède sa place ; sinon un message clair invite à exporter", async () => {
    const { chargerPartie, enregistrer } = await import("./sauvegarde");
    const p = partie(), taille = JSON.stringify(p).length;
    (globalThis as { localStorage?: unknown }).localStorage = stockage(taille * 2 + 20);
    enregistrer(p);
    chargerPartie(); // crée la copie de secours
    expect(() => enregistrer({ ...p, journal: [...p.journal, ...p.journal.slice(0, 1)] })).not.toThrow();
    expect(localStorage.getItem("gabiste-simulateur:partie:secours")).toBeNull();
    (globalThis as { localStorage?: unknown }).localStorage = stockage(10);
    expect(() => enregistrer(p)).toThrow(/plus de place/);
  });

  it("les soirées et stages restés acceptés d'une saison passée sont oubliés au chargement", async () => {
    const { chargerPartie } = await import("./sauvegarde");
    const action = { type: "evenement" as const, id: "badnoel", date: "2027-12-16" };
    const p = { ...partie(), saison: 1, date: "2027-12-10", agenda: { evenements: ["integration", "badnoel"], stages: ["stage-toussaint-progression"] },
      messages: [{ id: "x", date: "2027-12-01", canal: "mail", fil: "club", titreFil: "Club", de: "Club", texte: "", heure: "10:00", reponse: "oui", action }] };
    localStorage.setItem("gabiste-simulateur:partie", JSON.stringify(p));
    expect(chargerPartie().partie!.agenda).toEqual({ evenements: ["badnoel"], stages: [] });
  });
});
