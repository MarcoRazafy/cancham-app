import { describe, expect, it } from "vitest";
import {
  billetComplet,
  choisirBillet,
  destinatairesBillets,
  lireBilletsSaisis,
  lirePersonnes,
  placesRestantes,
  prixBillet,
  prixLePlusBas,
  repartirPrix,
  resumePrix,
  versBillet,
  type Billet,
} from "@/lib/billets-evenement";
import { codeRepresentant, rangCode } from "@/lib/codes-accueil";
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
      { id: "b1", nom: "Standard", prix: 0, places: null, personnes: 1, ordre: 0 },
      { id: null, nom: "VIP", prix: 75000, places: 20, personnes: 1, ordre: 1 },
    ]);
  });

  it("accepte un prix saisi avec des espaces ou l’unité", () => {
    const lus = lireBilletsSaisis(saisie([["", "Standard", "50 000", ""], ["", "VIP", "75 000 Ar", "1 000"]], "public"), "public");
    expect(lus).toEqual([
      { id: null, nom: "Standard", prix: 50000, places: null, personnes: 1, ordre: 0 },
      { id: null, nom: "VIP", prix: 75000, places: 1000, personnes: 1, ordre: 1 },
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
      { id: null, nom: "Standard", prix: 5000, places: null, personnes: 1, ordre: 0 },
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
    expect(versBillet({ id: "b", nom: "VIP", prix: 75000, places: 10, personnes: 1, _count: { participants: 4 } })).toEqual({
      id: "b",
      nom: "VIP",
      prix: 75000,
      places: 10,
      restantes: 6,
      personnes: 1,
    });
  });

  it("choisit le billet demandé, ou le seul proposé, et refuse un billet complet", () => {
    const standard: Billet = { id: "s", nom: "Standard", prix: 25000, places: null, restantes: null, personnes: 1 };
    const vip: Billet = { id: "v", nom: "VIP", prix: 75000, places: 10, restantes: 2, personnes: 1 };
    expect(choisirBillet([standard], "", 1)).toBe(standard);
    expect(choisirBillet([standard, vip], "", 1)).toBe("Choisissez votre billet.");
    expect(choisirBillet([standard, vip], "inconnu", 1)).toBe("Choisissez votre billet.");
    expect(choisirBillet([standard, vip], "v", 2)).toBe(vip);
    expect(choisirBillet([standard, vip], "v", 3)).toBe("Il ne reste que 2 places en billet « VIP ».");
    expect(choisirBillet([{ ...vip, restantes: 0 }], "v", 1)).toMatch(/complet/);
    expect(choisirBillet([], "", 1)).toMatch(/pas encore ouvertes/);
  });
});

const personnesSaisies = (
  personnes: { nom: string; fonction?: string; email?: string; telephone?: string }[],
) => {
  const fd = new FormData();
  personnes.forEach((p, i) => {
    fd.append("representant", p.nom);
    fd.append("fonction", p.fonction ?? "");
    // L'acheteur donne ses coordonnées à part (email, telephone)
    if (i > 0) {
      fd.append("emailPersonne", p.email ?? "");
      fd.append("telephonePersonne", p.telephone ?? "");
    }
  });
  return fd;
};

describe("billets de groupe (table de 10…)", () => {
  const groupe = (personnes: string, places = "") => {
    const fd = new FormData();
    fd.append("billetId-public", "");
    fd.append("billetNom-public", "Table");
    fd.append("billetPrix-public", "4500000");
    fd.append("billetPlaces-public", places);
    fd.append("billetPersonnes-public", personnes);
    return fd;
  };

  it("lit le nombre de personnes d’un billet du public, toujours 1 pour les membres", () => {
    expect(lireBilletsSaisis(groupe("10", "50"), "public")).toEqual([
      { id: null, nom: "Table", prix: 4500000, places: 50, personnes: 10, ordre: 0 },
    ]);
    expect(lireBilletsSaisis(groupe(""), "public")).toMatchObject([{ personnes: 1 }]);
    const membres = saisie([["", "Standard", "0", ""]]);
    membres.append("billetPersonnes-membres", "10");
    expect(lireBilletsSaisis(membres, "membres")).toMatchObject([{ personnes: 1 }]);
  });

  it("refuse 0, plus de 20 personnes, ou moins de places que de personnes", () => {
    expect(lireBilletsSaisis(groupe("0"), "public")).toMatch(/de 1 à 20 personnes/);
    expect(lireBilletsSaisis(groupe("21"), "public")).toMatch(/de 1 à 20 personnes/);
    expect(lireBilletsSaisis(groupe("2,5"), "public")).toMatch(/de 1 à 20 personnes/);
    expect(lireBilletsSaisis(groupe("10", "8"), "public")).toMatch(/au moins 10 places/);
  });

  it("est complet quand il ne reste plus de quoi inscrire toutes ses personnes", () => {
    const table: Billet = { id: "t", nom: "Table", prix: 4500000, places: 50, restantes: 12, personnes: 10 };
    expect(billetComplet(table)).toBe(false);
    expect(billetComplet({ ...table, restantes: 9 })).toBe(true);
    expect(billetComplet({ ...table, restantes: null })).toBe(false);
    expect(choisirBillet([table], "t", 10)).toBe(table);
    expect(choisirBillet([{ ...table, restantes: 9 }], "t", 10)).toMatch(/complet/);
  });

  it("répartit le prix entre les personnes sans perdre un ariary", () => {
    expect(repartirPrix(4_500_000, 10)).toEqual(Array(10).fill(450_000));
    const parts = repartirPrix(100_000, 3);
    expect(parts).toEqual([33_334, 33_333, 33_333]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(100_000);
    expect(repartirPrix(25_000, 1)).toEqual([25_000]);
    expect(repartirPrix(0, 4)).toEqual([0, 0, 0, 0]);
  });

  it("lit chaque personne : tout pour la première, seul le nom pour les suivantes", () => {
    expect(
      lirePersonnes(
        personnesSaisies([
          { nom: " Rakoto  Jean ", fonction: "Directeur" },
          { nom: "Rasoa", email: "RASOA@exemple.mg", telephone: "+261 34 00 000 00" },
          { nom: "Hery" },
        ]),
      ),
    ).toEqual([
      { nom: "Rakoto Jean", fonction: "Directeur", email: null, telephone: null },
      { nom: "Rasoa", fonction: null, email: "rasoa@exemple.mg", telephone: "+261 34 00 000 00" },
      { nom: "Hery", fonction: null, email: null, telephone: null },
    ]);
  });

  it("refuse une personne sans nom, l’acheteur sans fonction, une adresse ou un numéro faux, un doublon", () => {
    expect(lirePersonnes(new FormData())).toBe("Indiquez votre nom et votre prénom.");
    expect(lirePersonnes(personnesSaisies([{ nom: "Rakoto" }]))).toBe("Indiquez votre fonction.");
    expect(lirePersonnes(personnesSaisies([{ nom: "Rakoto", fonction: "DG" }, { nom: "" }]))).toBe(
      "Indiquez le nom et le prénom de la personne 2.",
    );
    expect(lirePersonnes(personnesSaisies([{ nom: "Rakoto", fonction: "DG" }, { nom: "Rasoa", email: "rasoa@" }]))).toMatch(
      /adresse e-mail de Rasoa/,
    );
    expect(lirePersonnes(personnesSaisies([{ nom: "Rakoto", fonction: "DG" }, { nom: "Rasoa", telephone: "12" }]))).toMatch(
      /n’est pas un numéro de téléphone valide \(Rasoa\)/,
    );
    expect(lirePersonnes(personnesSaisies([{ nom: "Rakoto", fonction: "DG" }, { nom: "rakoto" }]))).toMatch(/deux fois/);
    expect(lirePersonnes(personnesSaisies(Array.from({ length: 21 }, (_, i) => ({ nom: `P${i}`, fonction: "x" }))))).toMatch(
      /20 personnes au plus/,
    );
  });

  it("envoie tous les QR codes à l’acheteur, et le sien à chaque personne qui a sa propre adresse", () => {
    const lignes = [
      { code: "CC-A-1", email: "achat@exemple.mg" },
      { code: "CC-A-1-2", email: "rasoa@exemple.mg" },
      { code: "CC-A-1-3", email: "achat@exemple.mg" },
      { code: "CC-A-1-4", email: "RASOA@exemple.mg" },
      { code: "CC-A-1-5", email: "—" },
    ];
    expect(destinatairesBillets(lignes, "Achat@exemple.mg")).toEqual([
      { email: "achat@exemple.mg", lignes },
      { email: "rasoa@exemple.mg", lignes: [lignes[1], lignes[3]] },
    ]);
  });

  it("range les personnes dans l’ordre 1, 2… 10 (et non « -10 » avant « -2 »)", () => {
    const codes = Array.from({ length: 10 }, (_, i) => codeRepresentant("CC-ABCD-XYZ234", i));
    const melanges = [...codes].sort();
    expect(melanges[1]).toBe("CC-ABCD-XYZ234-10");
    expect(melanges.sort((a, b) => rangCode(a) - rangCode(b))).toEqual(codes);
  });
});
