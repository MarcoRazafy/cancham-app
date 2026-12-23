import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ecranSur } from "@/lib/agent/base";
import { chercherFiches, ficheDePage, GUIDE_PLATEFORME, PAGES_GUIDE } from "@/lib/agent/guide-plateforme";

/** Les adresses des pages d’un espace, d’après les fichiers page.tsx (ex. /admin/evenements/[id]). */
function pagesDe(espace: "admin" | "membre"): string[] {
  const racine = path.join(process.cwd(), "app");
  return readdirSync(path.join(racine, espace), { recursive: true, encoding: "utf8" })
    .filter((f) => path.basename(f) === "page.tsx")
    .map((f) => `/${espace}${path.dirname(f) === "." ? "" : `/${path.dirname(f).split(path.sep).join("/")}`}`);
}

describe("guide de la plateforme pour l’assistant IA", () => {
  it("a une fiche pour chaque page du back-office et de l’espace membre", () => {
    const couvertes = new Set(PAGES_GUIDE.flatMap((p) => p.chemins));
    const sansFiche = [...pagesDe("admin"), ...pagesDe("membre")].filter((p) => !couvertes.has(p));
    // Une page ajoutée sans fiche : ajoutez-la dans lib/agent/guide-plateforme.ts
    expect(sansFiche).toEqual([]);
  });

  it("ne garde pas de fiche pour une page disparue", () => {
    const existantes = new Set([...pagesDe("admin"), ...pagesDe("membre")]);
    expect(PAGES_GUIDE.flatMap((p) => p.chemins).filter((c) => !existantes.has(c))).toEqual([]);
  });

  it("retrouve la fiche d’une adresse, d’une adresse avec identifiant ou d’un nom", () => {
    expect(ficheDePage("/admin")?.nom).toBe("Tableau de bord");
    expect(ficheDePage("/admin/evenements/cmabc123?vue=inscrits")?.nom).toBe("Page d’un événement");
    expect(ficheDePage("/admin/evenements/nouveau")?.nom).toBe("Créer ou modifier un événement");
    expect(ficheDePage("/ailleurs")).toBeNull();
    expect(chercherFiches("Membres par pays")[0]?.nom).toBe("Tableau de bord");
    expect(chercherFiches("journal des e-mails")[0]?.nom).toBe("Journal des e-mails");
    expect(chercherFiches("")).toEqual([]);
    expect(GUIDE_PLATEFORME).toContain("Règlements annoncés (/admin/reglements)");
  });

  it("nettoie et borne le texte d’écran envoyé par le navigateur", () => {
    expect(ecranSur("[Tableau de bord]\n\n| Encaissements\u0007 |  Tendance")).toBe("[Tableau de bord] | Encaissements | Tendance");
    expect(ecranSur("x".repeat(5000))).toHaveLength(3000);
    expect(ecranSur(42)).toBe("");
  });
});
