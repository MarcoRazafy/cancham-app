import { describe, expect, it } from "vitest";
import {
  abrege,
  chiffresResultat,
  controleMois,
  correspondEtat,
  ecritures,
  finDeMois,
  grandeurRonde,
  lignesBalance,
  moisOuverts,
  parMois,
  pretAValider,
  problemes,
  realiseActivite,
  soldeAu,
  totaux,
  tresorerieTotale,
  veille,
} from "@/lib/compta/calculs";
import { CATEGORIES, PLAN_COMPTABLE } from "@/lib/compta/reference";
import type { EtatCompta, Operation } from "@/lib/compta/types";

let n = 0;
function op(p: Partial<Operation>): Operation {
  n++;
  return {
    id: `op${n}`,
    ref: `BQ-2026-${String(n).padStart(4, "0")}`,
    refExterne: "",
    date: "2026-03-10",
    tresorerie: "BQ",
    sens: "entree",
    compte: "756000",
    categorie: "cotisation",
    montant: 100_000,
    frais: 0,
    compteFrais: "627000",
    taux: 1,
    tiersId: null,
    activiteId: "act-1",
    libelle: "Cotisation",
    piece: { nom: "recu.pdf", fichier: "x.pdf" },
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

function etat(
  operations: Operation[],
  p: Partial<EtatCompta> = {},
): EtatCompta {
  return {
    annee: 2026,
    tauxCad: 3000,
    tresoreries: [
      {
        id: "BQ",
        nom: "Banque",
        compte: "512100",
        devise: "MGA",
        compteFrais: "627000",
        ouverture: 1_000_000,
      },
      {
        id: "CD",
        nom: "Caisse Canada",
        compte: "531000",
        devise: "CAD",
        compteFrais: "627000",
        ouverture: 100,
      },
    ],
    comptes: [],
    activites: [
      {
        id: "act-1",
        nom: "Cotisations",
        groupe: "Vie associative",
        budgetRecettes: 0,
        budgetDepenses: 0,
        eventId: null,
      },
    ],
    tiers: [],
    operations,
    rapprochements: [],
    clotures: {},
    ...p,
  };
}

describe("référentiel", () => {
  it("chaque catégorie pointe vers un compte du plan", () => {
    const numeros = new Set(PLAN_COMPTABLE.map(([numero]) => numero));
    for (const c of CATEGORIES) expect(numeros.has(c.compte)).toBe(true);
  });
});

describe("problemes", () => {
  it("une opération complète et validée n’a aucun point ouvert", () => {
    expect(problemes(op({}))).toEqual([]);
  });

  it("repère activité, pièce, question et validation", () => {
    const p = problemes(
      op({
        piece: null,
        refExterne: "FAC-12",
        activiteId: null,
        question: "Quel compte ?",
        statut: "brouillon",
      }),
    ).map((x) => x.cle);
    expect(p).toEqual(["activite", "piece", "question", "valider"]);
  });

  it("sans référence externe, la pièce est facultative", () => {
    expect(problemes(op({ piece: null }))).toEqual([]);
    expect(problemes(op({ piece: null, refExterne: "  " }))).toEqual([]);
  });

  it("une ligne reprise d’un classeur n’exige pas de pièce", () => {
    expect(
      problemes(op({ piece: null, refExterne: "FAC-12", importee: true })),
    ).toEqual([]);
  });

  it("signale une recette sur un compte de charge, sauf les frais 627", () => {
    expect(problemes(op({ compte: "606400" })).map((x) => x.cle)).toContain(
      "compte",
    );
    expect(problemes(op({ compte: "627000", activiteId: null }))).toEqual([]);
  });

  it("les virements n’ont pas besoin d’activité", () => {
    expect(
      problemes(op({ compte: "581000", activiteId: null, virement: "v1" })),
    ).toEqual([]);
  });

  it("filtre par état", () => {
    const o = op({ piece: null, refExterne: "FAC-12" });
    expect(correspondEtat(o, "")).toBe(true);
    expect(correspondEtat(o, "todo")).toBe(true);
    expect(correspondEtat(o, "piece")).toBe(true);
    expect(correspondEtat(o, "valider")).toBe(false);
  });

  it("prête à valider quand seule la validation manque et le mois est ouvert", () => {
    const o = op({ statut: "brouillon" });
    expect(pretAValider(etat([o]), o)).toBe(true);
    expect(
      pretAValider(etat([o], { clotures: { "2026-03": "2026-04-02" } }), o),
    ).toBe(false);
  });
});

describe("soldes", () => {
  const ops = [
    op({ montant: 200_000, date: "2026-01-15" }),
    op({
      sens: "sortie",
      compte: "606400",
      montant: 50_000,
      frais: 2_000,
      date: "2026-02-01",
    }),
    op({ tresorerie: "CD", montant: 20, taux: 3000, date: "2026-02-03" }),
  ];
  const e = etat(ops);

  it("ouverture + entrées − sorties − frais", () => {
    expect(soldeAu(e, "BQ")).toBe(1_000_000 + 200_000 - 50_000 - 2_000);
    expect(soldeAu(e, "BQ", "2026-01-31")).toBe(1_200_000);
  });

  it("la trésorerie totale convertit les $CA au taux de l’exercice", () => {
    expect(tresorerieTotale(e)).toBe(1_148_000 + 120 * 3000);
  });
});

describe("écritures et états", () => {
  const ops = [
    op({ montant: 300_000 }),
    op({
      sens: "sortie",
      compte: "606400",
      categorie: "fournitures",
      montant: 80_000,
      frais: 1_000,
    }),
    op({ tresorerie: "CD", montant: 10, taux: 3000, compte: "756000" }),
  ];
  const e = etat(ops);
  const L = ecritures(e);

  it("les écritures sont équilibrées", () => {
    const d = L.reduce((s, l) => s + l.debit, 0);
    const c = L.reduce((s, l) => s + l.credit, 0);
    expect(d).toBeCloseTo(c);
  });

  it("à-nouveau contre 110000 et frais sur le compte de la trésorerie", () => {
    expect(
      L.filter((l) => l.compte === "110000").map((l) => l.credit),
    ).toEqual([1_000_000, 300_000]);
    expect(L.find((l) => l.compte === "627000")?.debit).toBe(1_000);
  });

  it("une opération sans compte passe en attente 471000", () => {
    const x = ecritures(etat([op({ compte: "" })]));
    expect(x.some((l) => l.compte === "471000")).toBe(true);
  });

  it("balance et compte de résultat", () => {
    const B = lignesBalance(e, "2026-01-01", "2026-12-31");
    const r = chiffresResultat(B);
    expect(r.totalProduits).toBe(330_000);
    expect(r.totalCharges).toBe(81_000);
    expect(r.resultatNet).toBe(249_000);
  });

  it("totaux du tableau de bord, virements exclus", () => {
    const t = totaux(
      etat([
        ...ops,
        op({ compte: "581000", virement: "v", montant: 999, activiteId: null }),
      ]),
    );
    expect(t).toEqual({ recettes: 330_000, depenses: 81_000 });
  });

  it("par mois : au moins six mois", () => {
    const m = parMois(e);
    expect(m).toHaveLength(6);
    expect(m[2].encaissements).toBe(330_000);
    expect(m[2].decaissements).toBe(81_000);
  });

  it("réalisé par activité", () => {
    expect(realiseActivite(e, "act-1")).toEqual({
      recettes: 330_000,
      depenses: 81_000,
      n: 3,
    });
  });
});

describe("remise mensuelle", () => {
  it("un mois est prêt quand tout est complet et rapproché", () => {
    const o = op({ montant: 100_000 });
    const sans = controleMois(etat([o]), "2026-03");
    expect(sans.pret).toBe(false);
    expect(sans.finDeMois).toBe("2026-03-31");
    const avec = controleMois(
      etat([o], {
        rapprochements: [
          {
            id: "r",
            tresorerie: "BQ",
            date: "2026-03-31",
            soldeReel: 1_100_000,
          },
        ],
      }),
      "2026-03",
    );
    expect(avec.pret).toBe(true);
  });

  it("mois ouverts = mois avec opérations, pas encore remis", () => {
    const e = etat([op({ date: "2026-01-05" }), op({ date: "2026-02-05" })], {
      clotures: { "2026-01": "2026-02-03" },
    });
    expect(moisOuverts(e)).toEqual(["2026-02"]);
  });
});

describe("outils", () => {
  it("dates", () => {
    expect(finDeMois("2026-02")).toBe("2026-02-28");
    expect(finDeMois("2028-02")).toBe("2028-02-29");
    expect(veille("2026-03-01")).toBe("2026-02-28");
  });

  it("graduation ronde et abréviations", () => {
    expect(grandeurRonde(1_730_000)).toBe(2_000_000);
    expect(grandeurRonde(2_300_000)).toBe(2_500_000);
    expect(abrege(1_250_000)).toBe("1,3 M");
    expect(abrege(850_000)).toBe("850 k");
  });
});
