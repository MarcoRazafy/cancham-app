import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  activiteHarmonisee,
  cleDoublon,
  enJour,
  groupeActivite,
  lireClasseur,
  natureFeuille,
} from "@/lib/compta/import";

const ENTETE = [
  "Date",
  "Réf",
  "Libellé",
  "Compte",
  "Intitulé",
  "Membre",
  "Prestataire",
  "Activité",
  "Entrée",
  "Sortie",
  "Solde",
  "Note",
];

function classeur(feuilles: Record<string, unknown[][]>): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [nom, aoa] of Object.entries(feuilles))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), nom);
  return new Uint8Array(
    XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
  );
}

const jour = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("onglets", () => {
  it("reconnaît les journaux, le plan et les répertoires", () => {
    expect(natureFeuille("Banque")).toBe("BQ");
    expect(natureFeuille("BANQUE TFO")).toBe("TF");
    expect(natureFeuille("MVola 2026")).toBe("MV");
    expect(natureFeuille("Caisse")).toBe("CA");
    expect(natureFeuille("Caisse Canada")).toBe("CD");
    expect(natureFeuille("PC")).toBe("PC");
    expect(natureFeuille("CLIENTS")).toBe("CL");
    expect(natureFeuille("Prestataires")).toBe("PR");
    expect(natureFeuille("DRAFT")).toBeNull();
    expect(natureFeuille("ETAT")).toBeNull();
  });
});

describe("outils", () => {
  it("dates Excel", () => {
    expect(enJour(jour("2026-03-05"))).toBe("2026-03-05");
    expect(enJour(46086)).toBe("2026-03-05");
    expect(enJour("5/3/2026")).toBe("2026-03-05");
    expect(enJour("")).toBe("");
  });

  it("activités harmonisées et leur groupe", () => {
    expect(activiteHarmonisee("  administration générale ")).toBe(
      "Administration",
    );
    expect(activiteHarmonisee("Loyers")).toBe("Loyer siège");
    expect(groupeActivite("Projet TFO : salaires")).toBe("Projet TFO");
    expect(groupeActivite("Loyer siège")).toBe("Fonctionnement");
    expect(groupeActivite("Gala")).toBe("Événements");
  });

  it("clé de doublon insensible aux accents et à la casse", () => {
    expect(
      cleDoublon({
        tresorerie: "BQ",
        date: "2026-01-02",
        montant: 1000,
        libelle: "Loyer Février",
      }),
    ).toBe(
      cleDoublon({
        tresorerie: "BQ",
        date: "2026-01-02",
        montant: 1000,
        libelle: "loyer fevrier",
      }),
    );
  });
});

describe("lireClasseur", () => {
  const octets = classeur({
    PC: [
      ["Compte", "Intitulé"],
      [626300, "Hébergement du site web"],
    ],
    CLIENTS: [
      ["Nom", "Adresse", "NIF", "STAT", "RCS", "CIN"],
      ["Société Vanille Est SARL", "Tamatave", "5001234567", "463111", "", ""],
    ],
    PRESTATAIRES: [
      ["Nom", "Adresse", "NIF", "STAT", "CIN"],
      ["Opérateur MVola", "Antananarivo", "2000", "", ""],
    ],
    MVola: [
      ENTETE,
      [null, null, null, null, null, null, null, null, null, null, 50000],
      [
        jour("2026-01-29"),
        "MV1",
        "Cotisation 2026",
        756100,
        "Cotisations",
        "Société Vanille Est SARL",
        null,
        "Cotisation",
        250000,
        null,
        null,
        300000,
      ],
      [
        jour("2026-02-20"),
        "MV2",
        "Déjeuner partenaire",
        625100,
        "Réceptions",
        null,
        null,
        "AGO",
        null,
        58500,
        null,
      ],
      [
        jour("2026-02-20"),
        "MV2",
        "Frais MVola",
        627510,
        "Frais MVola",
        null,
        "Opérateur MVola",
        null,
        null,
        1900,
        null,
      ],
      [
        null,
        "MV3",
        "Virement sans date",
        null,
        null,
        null,
        null,
        null,
        10000,
        null,
        null,
      ],
      [null, null, null, null, null, null, null, null, 260000, 60400, null],
    ],
    DRAFT: [["ignoré"], [1, 2, 3]],
  });
  const lu = lireClasseur(octets, 2026);

  it("lit les opérations du journal", () => {
    expect(lu.feuilles).toEqual([
      { nom: "MVola", tresorerie: "MV", operations: 3 },
    ]);
    const [cotis, dejeuner, sansDate] = lu.operations;
    expect(cotis).toMatchObject({
      date: "2026-01-29",
      sens: "entree",
      compte: "756100",
      categorie: "cotis",
      montant: 250000,
      activite: "Cotisations",
      statut: "validee",
      tiers: { nom: "Société Vanille Est SARL", type: "membre" },
    });
    expect(dejeuner).toMatchObject({
      sens: "sortie",
      montant: 58500,
      frais: 1900,
      compteFrais: "627510",
    });
    expect(sansDate).toMatchObject({
      date: "2026-02-20",
      dateAbsente: true,
      statut: "brouillon",
    });
    expect(sansDate.question).toMatch(/Date absente/);
  });

  it("rattache les frais, ignore les totaux, reprend l’ouverture et le solde MVola", () => {
    expect(lu.frais).toBe(1);
    expect(lu.totaux).toBe(1);
    expect(lu.ouvertures).toEqual({ MV: 50000 });
    expect(lu.rapprochements).toContainEqual({
      tresorerie: "MV",
      date: "2026-01-29",
      soldeReel: 300000,
    });
  });

  it("reprend le plan comptable et les répertoires", () => {
    expect(lu.comptes).toContainEqual({
      numero: "626300",
      libelle: "Hébergement du site web",
    });
    const vanille = lu.tiers.find((t) => t.nom.startsWith("Société Vanille"));
    expect(vanille).toMatchObject({
      type: "membre",
      nif: "5001234567",
      adresse: "Tamatave",
    });
    expect(lu.tiers.find((t) => t.nom === "Opérateur MVola")?.type).toBe(
      "prestataire",
    );
  });
});
