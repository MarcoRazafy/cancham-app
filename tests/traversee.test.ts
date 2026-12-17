import { describe, expect, it } from "vitest";
import { etatBilletterie, offreTable, phrasePlaces } from "@/lib/traversee";

describe("table de 10 personnes", () => {
  it("calcule l'économie par rapport aux billets individuels", () => {
    expect(offreTable(500_000)).toEqual({
      prix: 4_500_000,
      places: 10,
      parPersonne: 450_000,
      economie: 500_000,
    });
  });

  it("n'annonce aucune économie si le billet individuel revient moins cher", () => {
    expect(offreTable(400_000).economie).toBe(0);
  });
});

describe("billetterie de La Traversée", () => {
  const billet = (restantes: number | null) => ({ restantes });

  it("attend l'événement et ses billets", () => {
    expect(etatBilletterie(null)).toBe("bientot");
    expect(
      etatBilletterie({ restantes: 300, termine: false, billets: [] }),
    ).toBe("bientot");
  });

  it("est ouverte tant qu'il reste une place dans un billet", () => {
    expect(
      etatBilletterie({
        restantes: 12,
        termine: false,
        billets: [billet(0), billet(null)],
      }),
    ).toBe("ouvert");
  });

  it("ferme quand la salle ou tous les billets sont pleins", () => {
    expect(
      etatBilletterie({
        restantes: 0,
        termine: false,
        billets: [billet(null)],
      }),
    ).toBe("complet");
    expect(
      etatBilletterie({ restantes: 40, termine: false, billets: [billet(0)] }),
    ).toBe("complet");
    expect(
      etatBilletterie({ restantes: 40, termine: true, billets: [billet(5)] }),
    ).toBe("termine");
  });

  it("n'annonce les places restantes qu'en fin de vente", () => {
    expect(phrasePlaces("ouvert", 300)).toBe(
      "Quand elle est pleine, la billetterie ferme.",
    );
    expect(phrasePlaces("ouvert", 1)).toMatch(/^Plus que 1 place\. /);
    expect(phrasePlaces("ouvert", 12)).toMatch(/^Plus que 12 places\. /);
    expect(phrasePlaces("complet", 0)).toMatch(/pleine/);
    // L'événement n'affiche pas ses places : la phrase générale, « Complet » restant annoncé
    expect(phrasePlaces("ouvert", 12, false)).toBe(
      "Quand elle est pleine, la billetterie ferme.",
    );
    expect(phrasePlaces("complet", 0, false)).toMatch(/pleine/);
  });
});
