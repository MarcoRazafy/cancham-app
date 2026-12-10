import { describe, expect, it } from "vitest";
import {
  choisirBillet,
  lireBilletsSaisis,
  placesRestantes,
  prixBillet,
  prixLePlusBas,
  resumePrix,
  versBillet,
  type Billet,
} from "@/lib/billets-evenement";
import { fmtMoney } from "@/lib/format";

const saisie = (lignes: [string, string, string, string][], liste = "membres") => {
  const fd = new FormData();
  for (const [id, nom, prix, places] of lignes) {
    fd.append(`billetId-${liste}`, id);
    fd.append(`billetNom-${liste}`, nom);
    fd.append(`billetPrix-${liste}`, prix);
    fd.append(`billetPlaces-${liste}`, places);
  }
  return fd;
};

describe("billets d’un événement", () => {
  it("lit les billets : 0 Ar = gratuit, places vides = sans limite, ids gardés", () => {
    expect(lireBilletsSaisis(saisie([["b1", " Standard ", "0", ""], ["", "VIP", "75000", "20"]]), "membres")).toEqual([
      { id: "b1", nom: "Standard", prix: 0, places: null, ordre: 0 },
      { id: null, nom: "VIP", prix: 75000, places: 20, ordre: 1 },
    ]);
  });

  it("accepte un prix saisi avec des espaces ou l’unité", () => {
    const lus = lireBilletsSaisis(saisie([["", "Standard", "50 000", ""], ["", "VIP", "75 000 Ar", "1 000"]], "public"), "public");
    expect(lus).toEqual([
      { id: null, nom: "Standard", prix: 50000, places: null, ordre: 0 },
      { id: null, nom: "VIP", prix: 75000, places: 1000, ordre: 1 },
    ]);
  });

  it("refuse un billet sans nom, un prix négatif ou décimal, des places à 0 ou deux noms identiques", () => {
    expect(lireBilletsSaisis(saisie([["", "", "10", ""]]), "membres")).toMatch(/Donnez un nom/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "-5", ""]]), "membres")).toMatch(/prix du billet « VIP »/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "12,5", ""]]), "membres")).toMatch(/ariary/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "5000", "0"]]), "membres")).toMatch(/nombre de places/);
    expect(lireBilletsSaisis(saisie([["", "VIP", "5000", ""], ["", "vip", "9000", ""]]), "membres")).toMatch(/même nom/);
    expect(lireBilletsSaisis(new FormData(), "public")).toBe("Ajoutez au moins un billet du public.");
  });

  it("refuse un billet payant sous le minimum du paiement en ligne (5 000 Ar)", () => {
    expect(lireBilletsSaisis(saisie([["", "Standard", "4999", ""]], "public"), "public")).toMatch(/minimum du paiement en ligne/);
    expect(lireBilletsSaisis(saisie([["", "Standard", "1", ""]]), "membres")).toMatch(/minimum du paiement en ligne/);
    expect(lireBilletsSaisis(saisie([["", "Standard", "5000", ""]], "public"), "public")).toEqual([
      { id: null, nom: "Standard", prix: 5000, places: null, ordre: 0 },
    ]);
  });

  it("places restantes, prix le plus bas et libellés du prix", () => {
    expect(placesRestantes({ places: 20 }, 18)).toBe(2);
    expect(placesRestantes({ places: 5 }, 9)).toBe(0);
    expect(placesRestantes({ places: null }, 300)).toBeNull();
    expect(prixLePlusBas([{ prix: 40000 }, { prix: 15000 }])).toBe(15000);
    expect(prixBillet(0)).toBe("Gratuit");
    expect(prixBillet(75000)).toBe(fmtMoney(75000));
    expect(resumePrix([{ prix: 25000 }])).toBe(fmtMoney(25000));
    expect(resumePrix([{ prix: 25000 }, { prix: 75000 }])).toBe(`Dès ${fmtMoney(25000)}`);
    expect(resumePrix([{ prix: 0 }, { prix: 75000 }])).toBe(`Gratuit ou dès ${fmtMoney(75000)}`);
    expect(resumePrix([], 30000)).toBe(fmtMoney(30000));
  });

  it("calcule les places restantes d’un billet lu en base", () => {
    expect(versBillet({ id: "b", nom: "VIP", prix: 75000, places: 10, _count: { participants: 4 } })).toEqual({
      id: "b",
      nom: "VIP",
      prix: 75000,
      places: 10,
      restantes: 6,
    });
  });

  it("choisit le billet demandé, ou le seul proposé, et refuse un billet complet", () => {
    const standard: Billet = { id: "s", nom: "Standard", prix: 25000, places: null, restantes: null };
    const vip: Billet = { id: "v", nom: "VIP", prix: 75000, places: 10, restantes: 2 };
    expect(choisirBillet([standard], "", 1)).toBe(standard);
    expect(choisirBillet([standard, vip], "", 1)).toBe("Choisissez votre billet.");
    expect(choisirBillet([standard, vip], "inconnu", 1)).toBe("Choisissez votre billet.");
    expect(choisirBillet([standard, vip], "v", 2)).toBe(vip);
    expect(choisirBillet([standard, vip], "v", 3)).toBe("Il ne reste que 2 places en billet « VIP ».");
    expect(choisirBillet([{ ...vip, restantes: 0 }], "v", 1)).toMatch(/complet/);
    expect(choisirBillet([], "", 1)).toMatch(/pas encore ouvertes/);
  });
});
