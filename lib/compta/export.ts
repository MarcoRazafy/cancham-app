import "server-only";

// Dossier remis au comptable (ZIP) : un classeur Excel (synthèse, écritures,
// un journal par trésorerie, balance, compte de résultat, grand livre,
// activités, tiers), les écritures en CSV pour le logiciel du cabinet,
// les pièces justificatives renommées par numéro de pièce et un Lisez-moi.

import { strToU8, zipSync, type Zippable } from "fflate";
import * as XLSX from "xlsx";
import {
  chiffresResultat,
  dernierRapprochement,
  ecartRapprochement,
  ecritures,
  libelleCompte,
  lignesBalance,
  nomActivite,
  nomTiers,
  pieceExigee,
  problemes,
  realiseActivite,
  soldeAu,
  veille,
  type Ecriture,
} from "@/lib/compta/calculs";
import { fmtJour, fmtMois } from "@/lib/compta/format";
import { lirePieceCompta, nomPieceDossier } from "@/lib/compta/pieces";
import type { EtatCompta } from "@/lib/compta/types";

export interface PeriodeDossier {
  du: string;
  au: string;
  /** « mars 2026 » ou « exercice 2026 » */
  libelle: string;
  /** « 2026-03 » ou « 2026 » */
  tag: string;
}

const RE_MOIS = /^\d{4}-(0[1-9]|1[0-2])$/;

export function periodeDossier(annee: number, mois?: string | null): PeriodeDossier {
  if (mois && RE_MOIS.test(mois)) {
    const [a, m] = mois.split("-").map(Number);
    const fin = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
    return { du: `${mois}-01`, au: fin, libelle: fmtMois(mois), tag: mois };
  }
  return {
    du: `${annee}-01-01`,
    au: `${annee}-12-31`,
    libelle: `exercice ${annee}`,
    tag: String(annee),
  };
}

// ───────────── CSV (fonctions pures, testées) ─────────────

/** 1234.567 → « 1234,57 » (virgule décimale, sans séparateur de milliers) */
export function nombreCsv(n: number): string {
  const r = Math.round((n || 0) * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r).replace(".", ",");
}

/** Texte sans point-virgule ni retour à la ligne */
export function texteCsv(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/[;\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** AAAA-MM-JJ → JJ/MM/AAAA */
export function jourCsv(d: string): string {
  const [a, m, j] = d.split("-");
  return a && m && j ? `${j}/${m}/${a}` : "";
}

export const ENTETE_CSV =
  "JournalCode;EcritureDate;PieceRef;CompteNum;CompteLib;EcritureLib;Debit;Credit";

/** Fichier d’écritures pour le logiciel du cabinet : UTF-8 avec BOM, « ; », CRLF */
export function csvEcritures(
  lignes: readonly Ecriture[],
  libelle: (compte: string) => string,
): string {
  const corps = lignes.map((l) =>
    [
      l.journal,
      jourCsv(l.date),
      texteCsv(l.ref),
      l.compte,
      texteCsv(libelle(l.compte)),
      texteCsv(l.libelle),
      nombreCsv(l.debit),
      nombreCsv(l.credit),
    ].join(";"),
  );
  return `﻿${[ENTETE_CSV, ...corps].join("\r\n")}\r\n`;
}

/** Écritures de la période ; les à-nouveaux seulement quand elle part du 1er janvier */
export function ecrituresPeriode(
  toutes: readonly Ecriture[],
  du: string,
  au: string,
): Ecriture[] {
  const depuisOuverture = du.endsWith("-01-01");
  return toutes
    .filter((l) =>
      l.ref.startsWith("AN-")
        ? depuisOuverture && l.date >= du && l.date <= au
        : l.date >= du && l.date <= au,
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.ref.localeCompare(b.ref) ||
        b.debit - a.debit,
    );
}

/** Nom de feuille Excel : 31 caractères, sans []:*?/\, unique dans le classeur */
export function nomFeuille(nom: string, pris: Set<string>): string {
  const base = nom.replace(/[[\]:*?/\\]/g, " ").slice(0, 31).trim();
  let n = base;
  for (let i = 2; pris.has(n.toLowerCase()); i++) {
    const s = ` (${i})`;
    n = base.slice(0, 31 - s.length) + s;
  }
  pris.add(n.toLowerCase());
  return n;
}

// ───────────── Classeur ─────────────

const arrondi = (n: number) => Math.round((n || 0) * 100) / 100;
const jour = (d: string) => (d ? new Date(`${d}T00:00:00Z`) : "");

type Cellule = string | number | Date | null;

export function classeurComptable(
  etat: EtatCompta,
  p: PeriodeDossier,
): { classeur: XLSX.WorkBook; lignes: Ecriture[] } {
  const wb = XLSX.utils.book_new();
  const pris = new Set<string>();
  const ajouter = (nom: string, aoa: Cellule[][], largeurs: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(aoa, {
      dateNF: "dd/mm/yyyy",
      UTC: true,
    });
    ws["!cols"] = largeurs.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, nomFeuille(nom, pris));
  };
  const lib = (c: string) =>
    libelleCompte(etat, c) ||
    (c === "471000" ? "Compte d’attente (à affecter)" : "");

  const ops = etat.operations
    .filter((o) => o.date >= p.du && o.date <= p.au)
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref),
    );
  const toutes = ecritures(etat);
  const lignes = ecrituresPeriode(toutes, p.du, p.au);
  const avant = veille(p.du);
  const balancePeriode = lignesBalance(etat, p.du, p.au);
  const cr = chiffresResultat(balancePeriode);
  const refOp = new Map(etat.operations.map((o) => [o.id, o]));

  // Synthèse
  const syn: Cellule[][] = [
    ["CanCham Madagascar · Dossier comptable"],
    ["Période", p.libelle, `du ${fmtJour(p.du)} au ${fmtJour(p.au)}`],
    ["Exercice", etat.annee, `Taux $CA → ariary : ${etat.tauxCad}`],
    ["Généré le", jour(new Date().toISOString().slice(0, 10))],
    [],
    [
      "Compte de trésorerie",
      "Compte PCG",
      "Devise",
      "Solde début",
      "Entrées",
      "Sorties et frais",
      "Solde fin",
      "Dernier rapprochement",
      "Écart",
    ],
  ];
  for (const t of etat.tresoreries) {
    const o = ops.filter((x) => x.tresorerie === t.id);
    const r = dernierRapprochement(
      {
        rapprochements: etat.rapprochements.filter((x) => x.date <= p.au),
      },
      t.id,
    );
    syn.push([
      t.nom,
      t.compte,
      t.devise,
      arrondi(soldeAu(etat, t.id, avant)),
      arrondi(o.reduce((s, x) => s + (x.sens === "entree" ? x.montant : 0), 0)),
      arrondi(
        o.reduce(
          (s, x) => s + (x.sens === "sortie" ? x.montant : 0) + (x.frais || 0),
          0,
        ),
      ),
      arrondi(soldeAu(etat, t.id, p.au)),
      r ? jour(r.date) : "aucun",
      r ? arrondi(ecartRapprochement(etat, r)) : "",
    ]);
  }
  syn.push(
    [],
    ["Opérations de la période", ops.length],
    [
      "Opérations incomplètes",
      ops.filter((o) => problemes(o).length > 0).length,
    ],
    ["Produits des activités (Ar)", Math.round(cr.totalProduits)],
    ["Charges des activités (Ar)", Math.round(cr.totalCharges)],
    ["Résultat net de la période (Ar)", Math.round(cr.resultatNet)],
  );
  ajouter("Synthèse", syn, [32, 14, 10, 16, 16, 16, 16, 20, 14]);

  // Écritures
  ajouter(
    "Écritures",
    [
      [
        "Journal",
        "Date",
        "Pièce",
        "Réf. externe",
        "Compte",
        "Intitulé du compte",
        "Libellé",
        "Tiers",
        "Activité",
        "Débit",
        "Crédit",
      ],
      ...lignes.map((l) => [
        l.journal,
        jour(l.date),
        l.ref,
        (l.operationId && refOp.get(l.operationId)?.refExterne) || "",
        l.compte,
        lib(l.compte),
        l.libelle,
        nomTiers(etat, l.tiersId),
        nomActivite(etat, l.activiteId),
        arrondi(l.debit),
        arrondi(l.credit),
      ]),
    ],
    [7, 11, 15, 14, 9, 32, 48, 26, 24, 14, 14],
  );

  // Un journal par trésorerie, avec solde courant dans sa devise
  for (const t of etat.tresoreries) {
    const o = ops.filter((x) => x.tresorerie === t.id);
    if (!o.length) continue;
    let b = soldeAu(etat, t.id, avant);
    ajouter(
      `Journal ${t.nom}`,
      [
        [
          "Date",
          "Pièce",
          "Réf. externe",
          "Libellé",
          "Tiers",
          "Compte",
          "Intitulé",
          "Activité",
          `Entrée (${t.devise})`,
          `Sortie (${t.devise})`,
          "Frais",
          "Solde",
          "Pièce jointe",
          "Statut",
        ],
        [
          "",
          "",
          "",
          `Solde au ${fmtJour(avant)}`,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          arrondi(b),
          "",
          "",
        ],
        ...o.map((x) => {
          b += (x.sens === "entree" ? x.montant : -x.montant) - (x.frais || 0);
          return [
            jour(x.date),
            x.ref,
            x.refExterne,
            x.libelle,
            nomTiers(etat, x.tiersId),
            x.compte,
            lib(x.compte),
            nomActivite(etat, x.activiteId),
            x.sens === "entree" ? arrondi(x.montant) : "",
            x.sens === "sortie" ? arrondi(x.montant) : "",
            x.frais ? arrondi(x.frais) : "",
            arrondi(b),
            x.piece?.nom ?? "",
            x.statut === "validee" ? "Validée" : "Brouillon",
          ];
        }),
      ],
      [11, 15, 14, 46, 26, 9, 28, 24, 13, 13, 9, 14, 24, 10],
    );
  }

  // Balance cumulée depuis le 1er janvier
  const balance = lignesBalance(etat, `${etat.annee}-01-01`, p.au);
  ajouter(
    "Balance",
    [
      [`Balance cumulée au ${fmtJour(p.au)}`],
      [
        "Compte",
        "Intitulé",
        "Débit",
        "Crédit",
        "Solde débiteur",
        "Solde créditeur",
      ],
      ...balance.map((r) => {
        const s = r.debit - r.credit;
        return [
          r.compte,
          lib(r.compte),
          arrondi(r.debit),
          arrondi(r.credit),
          s > 0 ? arrondi(s) : "",
          s < 0 ? arrondi(-s) : "",
        ];
      }),
      [
        "Totaux",
        "",
        arrondi(balance.reduce((s, r) => s + r.debit, 0)),
        arrondi(balance.reduce((s, r) => s + r.credit, 0)),
        "",
        "",
      ],
    ],
    [9, 44, 15, 15, 15, 15],
  );

  // Compte de résultat de la période
  ajouter(
    "Compte de résultat",
    [
      [`Compte de résultat · ${p.libelle}`, "Montant (Ar)"],
      ["PRODUITS", ""],
      ...cr.produits.map((x) => [`${x.code} ${x.libelle}`, Math.round(x.montant)]),
      ["Total produits des activités", Math.round(cr.totalProduits)],
      ["CHARGES", ""],
      ...cr.charges.map((x) => [`${x.code} ${x.libelle}`, Math.round(x.montant)]),
      ["Total charges des activités", Math.round(cr.totalCharges)],
      ["Excédent brut d’exploitation", Math.round(cr.ebe)],
      ["Résultat opérationnel", Math.round(cr.resultatOperationnel)],
      ["Résultat financier", Math.round(cr.resultatFinancier)],
      ["RÉSULTAT NET", Math.round(cr.resultatNet)],
    ],
    [60, 16],
  );

  // Grand livre de la période, compte par compte
  const gl: Cellule[][] = [
    [
      "Compte",
      "Date",
      "Journal",
      "Pièce",
      "Libellé",
      "Activité",
      "Débit",
      "Crédit",
      "Solde",
    ],
  ];
  for (const compte of [...new Set(lignes.map((l) => l.compte))].sort()) {
    gl.push([`${compte} · ${lib(compte)}`]);
    let s = 0;
    let d = 0;
    let c = 0;
    for (const l of lignes.filter((x) => x.compte === compte)) {
      s += l.debit - l.credit;
      d += l.debit;
      c += l.credit;
      gl.push([
        compte,
        jour(l.date),
        l.journal,
        l.ref,
        l.libelle,
        nomActivite(etat, l.activiteId),
        arrondi(l.debit),
        arrondi(l.credit),
        arrondi(s),
      ]);
    }
    gl.push([`Total ${compte}`, "", "", "", "", "", arrondi(d), arrondi(c), arrondi(s)]);
    gl.push([]);
  }
  ajouter("Grand livre", gl, [26, 11, 8, 15, 46, 24, 14, 14, 14]);

  // Par activité
  ajouter(
    "Par activité",
    [
      [
        "Groupe",
        "Activité",
        "Recettes",
        "Dépenses",
        "Solde",
        "Budget recettes",
        "Budget dépenses",
      ],
      ...etat.activites.flatMap((a) => {
        const r = realiseActivite(etat, a.id, p.du, p.au);
        return r.n
          ? [
              [
                a.groupe,
                a.nom,
                Math.round(r.recettes),
                Math.round(r.depenses),
                Math.round(r.recettes - r.depenses),
                a.budgetRecettes || "",
                a.budgetDepenses || "",
              ],
            ]
          : [];
      }),
    ],
    [18, 40, 16, 16, 16, 16, 16],
  );

  // Tiers de la période
  const tiersVus = new Set(ops.map((o) => o.tiersId).filter(Boolean));
  ajouter(
    "Tiers",
    [
      ["Nom", "Catégorie", "NIF", "STAT", "RCS", "CIN", "Adresse"],
      ...etat.tiers
        .filter((t) => tiersVus.has(t.id))
        .map((t) => [
          t.nom,
          {
            membre: "Membre",
            client: "Client",
            prestataire: "Prestataire",
            bailleur: "Bailleur",
          }[t.type],
          t.nif,
          t.stat,
          t.rcs,
          t.cin,
          t.adresse,
        ]),
    ],
    [36, 14, 14, 20, 14, 14, 30],
  );

  return { classeur: wb, lignes };
}

// ───────────── Archive ─────────────

export async function dossierComptable(
  etat: EtatCompta,
  p: PeriodeDossier,
): Promise<Uint8Array> {
  const { classeur, lignes } = classeurComptable(etat, p);
  const xlsx = XLSX.write(classeur, {
    bookType: "xlsx",
    type: "buffer",
    compression: true,
  }) as Buffer;
  const lib = (c: string) =>
    libelleCompte(etat, c) ||
    (c === "471000" ? "Compte d’attente (à affecter)" : "");

  const ops = etat.operations
    .filter((o) => o.date >= p.du && o.date <= p.au)
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref),
    );
  const pieces: Zippable = {};
  const manquantes: string[] = [];
  const plateforme: string[] = [];
  for (const o of ops) {
    if (!o.piece) {
      if (pieceExigee(o)) manquantes.push(o.ref);
      continue;
    }
    if (!o.piece.fichier) {
      plateforme.push(`${o.ref} (${o.piece.nom})`);
      continue;
    }
    const octets = await lirePieceCompta(o.piece.fichier);
    if (!octets) {
      manquantes.push(`${o.ref} (fichier introuvable)`);
      continue;
    }
    pieces[nomPieceDossier(o.ref, o.piece.fichier)] = [
      new Uint8Array(octets),
      { level: 0 },
    ];
  }
  const n = Object.keys(pieces).length;

  const lisezMoi = [
    `Dossier comptable CanCham Madagascar · ${p.libelle}`,
    `Période du ${fmtJour(p.du)} au ${fmtJour(p.au)} · ${ops.length} opération${ops.length > 1 ? "s" : ""}`,
    "",
    `- CanCham_Compta_${p.tag}.xlsx : synthèse, écritures, un journal par compte de trésorerie, balance cumulée, compte de résultat, grand livre, réalisé par activité, tiers.`,
    `- Ecritures_${p.tag}.csv : écritures en partie double (UTF-8, séparateur point-virgule, virgule décimale), pour l’import dans le logiciel comptable.`,
    `- Pieces/ : ${n} pièce${n > 1 ? "s" : ""} justificative${n > 1 ? "s" : ""}, nommée${n > 1 ? "s" : ""} par numéro de pièce (ex. BQ-${etat.annee}-0001.pdf).`,
    "",
    "Les écritures sont en ariary. La Caisse Canada est convertie au taux de l’exercice.",
    "Le compte 471000 reçoit les opérations qui n’ont pas encore de compte. Il doit être soldé.",
    ...(plateforme.length
      ? [
          "",
          "Pièces de la plateforme CanCham (factures consultables dans le back-office) :",
          ...plateforme.map((x) => `  ${x}`),
        ]
      : []),
    ...(manquantes.length
      ? ["", "Pièces manquantes :", ...manquantes.map((x) => `  ${x}`)]
      : []),
    "",
  ].join("\r\n");

  return zipSync(
    {
      [`CanCham_Compta_${p.tag}.xlsx`]: [new Uint8Array(xlsx), { level: 0 }],
      [`Ecritures_${p.tag}.csv`]: strToU8(csvEcritures(lignes, lib)),
      "Lisez-moi.txt": strToU8(`﻿${lisezMoi}`),
      ...(n ? { Pieces: pieces } : {}),
    },
    { level: 6 },
  );
}
