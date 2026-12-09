import { strFromU8, unzipSync } from "fflate";
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { ecritures, type Ecriture } from "@/lib/compta/calculs";
import {
  ENTETE_CSV,
  classeurComptable,
  csvEcritures,
  dossierComptable,
  ecrituresPeriode,
  jourCsv,
  nombreCsv,
  nomFeuille,
  periodeDossier,
  texteCsv,
} from "@/lib/compta/export";
import type { EtatCompta, Operation } from "@/lib/compta/types";

function op(p: Partial<Operation>): Operation {
  return {
    id: "o1",
    ref: "BQ-2026-0001",
    refExterne: "",
    date: "2026-03-10",
    tresorerie: "BQ",
    sens: "entree",
    compte: "756100",
    categorie: "cotis",
    montant: 150_000,
    frais: 0,
    compteFrais: "627000",
    taux: 1,
    tiersId: null,
    activiteId: null,
    libelle: "Cotisation 2026",
    piece: { nom: "Facture F-2026-001", fichier: null },
    question: "",
    reponse: "",
    questionTraitee: false,
    statut: "validee",
    virement: null,
    contrepartie: null,
    importee: false,
    origine: null,
    ...p,
  };
}

const etat: EtatCompta = {
  annee: 2026,
  tauxCad: 3000,
  tresoreries: [
    {
      id: "BQ",
      nom: "Banque BMOI principal",
      compte: "512100",
      devise: "MGA",
      compteFrais: "627000",
      ouverture: 500_000,
    },
  ],
  comptes: [
    { numero: "512100", libelle: "Banque BMOI" },
    { numero: "756100", libelle: "Cotisations" },
    { numero: "606100", libelle: "Fournitures" },
  ],
  activites: [],
  tiers: [],
  operations: [
    op({}),
    op({
      id: "o2",
      ref: "BQ-2026-0002",
      date: "2026-04-02",
      sens: "sortie",
      compte: "606100",
      montant: 40_000.5,
      frais: 1_000,
      libelle: "Papier; encre\nbureau",
      refExterne: "FAC-77",
      piece: null,
    }),
  ],
  rapprochements: [],
  clotures: {},
};

describe("CSV des écritures", () => {
  it("formate nombres, textes et dates", () => {
    expect(nombreCsv(1234.567)).toBe("1234,57");
    expect(nombreCsv(-0.001)).toBe("0");
    expect(nombreCsv(0)).toBe("0");
    expect(texteCsv("a;b\r\nc\td")).toBe("a b c d");
    expect(jourCsv("2026-03-09")).toBe("09/03/2026");
  });

  it("BOM, en-tête, point-virgule et CRLF", () => {
    const l: Ecriture = {
      date: "2026-03-10",
      journal: "BQ",
      ref: "BQ-2026-0001",
      compte: "512100",
      libelle: "Cotisation; mars",
      debit: 150000,
      credit: 0,
      activiteId: null,
      tiersId: null,
      operationId: "o1",
    };
    const csv = csvEcritures([l], () => "Banque");
    expect(csv.startsWith("﻿" + ENTETE_CSV + "\r\n")).toBe(true);
    expect(csv).toContain(
      "BQ;10/03/2026;BQ-2026-0001;512100;Banque;Cotisation mars;150000;0\r\n",
    );
  });
});

describe("période du dossier", () => {
  it("mois ou exercice", () => {
    expect(periodeDossier(2026, "2026-02")).toEqual({
      du: "2026-02-01",
      au: "2026-02-28",
      libelle: "février 2026",
      tag: "2026-02",
    });
    expect(periodeDossier(2026, "2026-13").tag).toBe("2026");
    expect(periodeDossier(2026)).toMatchObject({
      du: "2026-01-01",
      au: "2026-12-31",
      libelle: "exercice 2026",
    });
  });

  it("à-nouveaux seulement depuis le 1er janvier", () => {
    const toutes = ecritures(etat);
    const janvierMars = ecrituresPeriode(toutes, "2026-01-01", "2026-03-31");
    expect(janvierMars.some((l) => l.ref.startsWith("AN-"))).toBe(true);
    expect(janvierMars.every((l) => l.date <= "2026-03-31")).toBe(true);
    const avril = ecrituresPeriode(toutes, "2026-04-01", "2026-04-30");
    expect(avril.some((l) => l.ref.startsWith("AN-"))).toBe(false);
    expect(avril).toHaveLength(4);
  });

  it("noms de feuilles valides et uniques", () => {
    const pris = new Set<string>();
    expect(nomFeuille("Journal Banque/BMOI [principal]", pris)).toBe(
      "Journal Banque BMOI  principal",
    );
    expect(nomFeuille("Balance", pris)).toBe("Balance");
    expect(nomFeuille("balance", pris)).toBe("balance (2)");
    expect(nomFeuille("x".repeat(40), pris)).toHaveLength(31);
  });
});

describe("dossier comptable", () => {
  it("classeur : synthèse, écritures, journal, balance, résultat, grand livre", () => {
    const { classeur } = classeurComptable(etat, periodeDossier(2026));
    expect(classeur.SheetNames).toEqual([
      "Synthèse",
      "Écritures",
      "Journal Banque BMOI principal",
      "Balance",
      "Compte de résultat",
      "Grand livre",
      "Par activité",
      "Tiers",
    ]);
    const syn = XLSX.utils.sheet_to_json<unknown[]>(
      classeur.Sheets["Synthèse"],
      { header: 1 },
    );
    // Banque : 500 000 + 150 000 − 40 000,5 − 1 000
    expect(syn[6]).toEqual(
      expect.arrayContaining(["Banque BMOI principal", 500000, 608999.5]),
    );
  });

  it("archive ZIP : classeur, CSV, Lisez-moi, pièces manquantes signalées", async () => {
    const zip = await dossierComptable(etat, periodeDossier(2026, "2026-04"));
    const fichiers = unzipSync(zip);
    expect(Object.keys(fichiers).sort()).toEqual([
      "CanCham_Compta_2026-04.xlsx",
      "Ecritures_2026-04.csv",
      "Lisez-moi.txt",
    ]);
    const lisez = strFromU8(fichiers["Lisez-moi.txt"]);
    expect(lisez).toContain("avril 2026");
    expect(lisez).toContain("Pièces manquantes :");
    expect(lisez).toContain("BQ-2026-0002");
    const csv = strFromU8(fichiers["Ecritures_2026-04.csv"]);
    expect(csv).toContain("606100;Fournitures;Papier encre bureau;40000,5;0");
  });
});
