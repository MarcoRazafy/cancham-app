// Règles du module CanCham Compta, reprises du fichier d’origine.
// Tout se calcule à partir des opérations : soldes, écritures en partie
// double, balance, compte de résultat, réalisé par activité, contrôles.
// Fonctions pures, sans base de données : elles tournent côté serveur
// comme dans les tests.

import { CATEGORIES, type Categorie } from "@/lib/compta/reference";
import type {
  Activite,
  EtatCompta,
  Operation,
  Rapprochement,
  Tresorerie,
} from "@/lib/compta/types";

/** Comptes qui ne demandent pas d’activité (virements, frais bancaires et MVola) */
export const COMPTES_SANS_ACTIVITE = [
  "581000",
  "627000",
  "627500",
  "627510",
  "627520",
] as const;

/** Compte d’attente des opérations encore sans compte */
export const COMPTE_ATTENTE = "471000";
export const COMPTE_VIREMENT = "581000";
export const COMPTE_REPORT = "110000";
export const CATEGORIE_VIREMENT = "__virement";

const sansActivite = (compte: string) =>
  (COMPTES_SANS_ACTIVITE as readonly string[]).includes(compte);

// ───────────── Accès simples ─────────────

export function categorie(cle: string): Categorie | undefined {
  return CATEGORIES.find((c) => c.cle === cle);
}

export function tresorerie(
  etat: Pick<EtatCompta, "tresoreries">,
  id: string,
): Tresorerie | undefined {
  return etat.tresoreries.find((t) => t.id === id);
}

export function libelleCompte(
  etat: Pick<EtatCompta, "comptes">,
  numero: string,
): string {
  return etat.comptes.find((c) => c.numero === numero)?.libelle ?? "";
}

export function nomTiers(
  etat: Pick<EtatCompta, "tiers">,
  id: string | null,
): string {
  return (id && etat.tiers.find((t) => t.id === id)?.nom) || "";
}

export function nomActivite(
  etat: Pick<EtatCompta, "activites">,
  id: string | null,
): string {
  return (id && etat.activites.find((a) => a.id === id)?.nom) || "";
}

export const enAriary = (op: Pick<Operation, "montant" | "taux">) =>
  op.montant * (op.taux || 1);

export const fraisEnAriary = (op: Pick<Operation, "frais" | "taux">) =>
  (op.frais || 0) * (op.taux || 1);

export function estVerrouille(
  etat: Pick<EtatCompta, "clotures">,
  date: string | null | undefined,
): boolean {
  return Boolean(date) && (date as string).slice(0, 7) in etat.clotures;
}

// ───────────── Contrôles automatiques ─────────────

export type CleProbleme =
  | "date"
  | "compte"
  | "activite"
  | "piece"
  | "question"
  | "valider";

export interface Probleme {
  cle: CleProbleme;
  libelle: string;
}

/**
 * La pièce justificative est facultative, sauf quand une référence externe
 * est indiquée (les lignes reprises d’un classeur en sont dispensées).
 */
export const pieceExigee = (op: Pick<Operation, "refExterne" | "importee">) =>
  !op.importee && op.refExterne.trim() !== "";

export const MESSAGE_PIECE_EXIGEE =
  "Joignez la pièce justificative : elle est obligatoire quand une référence externe est indiquée.";

/** Ce qui manque sur une opération, dans l’ordre du module d’origine */
export function problemes(op: Operation): Probleme[] {
  const out: Probleme[] = [];
  if (!op.date) out.push({ cle: "date", libelle: "Date manquante" });
  if (!op.compte) out.push({ cle: "compte", libelle: "Compte à affecter" });
  if (op.compte && !op.virement && !sansActivite(op.compte) && !op.activiteId)
    out.push({ cle: "activite", libelle: "Activité à préciser" });
  if (pieceExigee(op) && !op.piece)
    out.push({ cle: "piece", libelle: "Pièce justificative" });
  if (
    op.compte &&
    !op.virement &&
    ((op.sens === "entree" &&
      op.compte[0] === "6" &&
      !op.compte.startsWith("627")) ||
      (op.sens === "sortie" && op.compte[0] === "7"))
  )
    out.push({
      cle: "compte",
      libelle:
        op.sens === "entree"
          ? "Recette sur un compte de charge"
          : "Dépense sur un compte de produit",
    });
  if (op.question && !op.questionTraitee)
    out.push({ cle: "question", libelle: "Question au comptable" });
  if (op.statut === "brouillon")
    out.push({ cle: "valider", libelle: "À valider" });
  return out;
}

/** Filtres d’état de la liste des opérations */
export const ETATS_FILTRE: readonly { cle: string; libelle: string }[] = [
  { cle: "", libelle: "Toutes les opérations" },
  { cle: "todo", libelle: "À compléter (tout)" },
  { cle: "valider", libelle: "À valider" },
  { cle: "piece", libelle: "Pièce manquante" },
  { cle: "compte", libelle: "Compte à revoir" },
  { cle: "activite", libelle: "Activité à préciser" },
  { cle: "question", libelle: "Question au comptable" },
  { cle: "date", libelle: "Date manquante" },
];

export function correspondEtat(op: Operation, filtre: string): boolean {
  if (!filtre) return true;
  const p = problemes(op);
  return filtre === "todo" ? p.length > 0 : p.some((x) => x.cle === filtre);
}

/** Brouillon dont la validation est le seul point restant (« Valider les opérations complètes ») */
export function pretAValider(
  etat: Pick<EtatCompta, "clotures">,
  op: Operation,
): boolean {
  return (
    op.statut === "brouillon" &&
    problemes(op).length === 1 &&
    !estVerrouille(etat, op.date)
  );
}

/** Points bloquants avant de valider une opération (la question n’empêche pas la validation) */
export function bloquantsValidation(op: Operation): Probleme[] {
  return problemes(op).filter(
    (p) => p.cle !== "valider" && p.cle !== "question",
  );
}

// ───────────── Soldes ─────────────

const mouvement = (op: Operation) =>
  (op.sens === "entree" ? op.montant : -op.montant) - (op.frais || 0);

/** Solde d’une trésorerie, dans sa devise, à une date (incluse) ou à ce jour */
export function soldeAu(
  etat: Pick<EtatCompta, "tresoreries" | "operations">,
  trId: string,
  date?: string,
): number {
  let b = tresorerie(etat, trId)?.ouverture ?? 0;
  for (const op of etat.operations)
    if (op.tresorerie === trId && (!date || (op.date || "") <= date))
      b += mouvement(op);
  return b;
}

/** Trésorerie totale en ariary (Caisse Canada convertie au taux de l’exercice) */
export function tresorerieTotale(etat: EtatCompta): number {
  return etat.tresoreries.reduce(
    (s, t) =>
      s + soldeAu(etat, t.id) * (t.devise === "CAD" ? etat.tauxCad : 1),
    0,
  );
}

/** Solde ligne par ligne d’un journal, dans l’ordre chronologique */
export function soldesCourants(
  etat: EtatCompta,
  trId: string,
): Map<string, number> {
  const ops = etat.operations
    .filter((o) => o.tresorerie === trId)
    .sort(
      (a, b) =>
        (a.date || "").localeCompare(b.date || "") || a.ref.localeCompare(b.ref),
    );
  const out = new Map<string, number>();
  let b = tresorerie(etat, trId)?.ouverture ?? 0;
  for (const o of ops) {
    b += mouvement(o);
    out.set(o.id, b);
  }
  return out;
}

// ───────────── Écritures en partie double ─────────────

export interface Ecriture {
  date: string;
  journal: string;
  ref: string;
  compte: string;
  libelle: string;
  debit: number;
  credit: number;
  activiteId: string | null;
  tiersId: string | null;
  operationId: string | null;
}

/** Écritures générées à partir des opérations, montants en ariary */
export function ecritures(etat: EtatCompta): Ecriture[] {
  const L: Ecriture[] = [];
  const debut = `${etat.annee}-01-01`;
  for (const t of etat.tresoreries) {
    const o = t.ouverture * (t.devise === "CAD" ? etat.tauxCad : 1);
    if (!o) continue;
    const base = {
      date: debut,
      journal: t.id,
      ref: `AN-${t.id}`,
      libelle: "À-nouveau au 01/01",
      activiteId: null,
      tiersId: null,
      operationId: null,
    };
    L.push({
      ...base,
      compte: t.compte,
      debit: o > 0 ? o : 0,
      credit: o < 0 ? -o : 0,
    });
    L.push({
      ...base,
      compte: COMPTE_REPORT,
      debit: o < 0 ? -o : 0,
      credit: o > 0 ? o : 0,
    });
  }
  for (const op of etat.operations) {
    const t = tresorerie(etat, op.tresorerie);
    if (!t) continue;
    const v = enAriary(op);
    const compte = op.compte || COMPTE_ATTENTE;
    const base = {
      date: op.date,
      journal: op.tresorerie,
      ref: op.ref,
      libelle: op.libelle,
      activiteId: op.activiteId,
      tiersId: op.tiersId,
      operationId: op.id,
    };
    if (op.sens === "entree") {
      L.push({ ...base, compte: t.compte, debit: v, credit: 0 });
      L.push({ ...base, compte, debit: 0, credit: v });
    } else {
      L.push({ ...base, compte, debit: v, credit: 0 });
      L.push({ ...base, compte: t.compte, debit: 0, credit: v });
    }
    if (op.frais) {
      const f = fraisEnAriary(op);
      const frais = {
        ...base,
        libelle: `Frais : ${op.libelle}`,
        activiteId: null,
      };
      L.push({
        ...frais,
        compte: op.compteFrais || t.compteFrais,
        debit: f,
        credit: 0,
      });
      L.push({ ...frais, compte: t.compte, debit: 0, credit: f });
    }
  }
  return L;
}

export interface LigneBalance {
  compte: string;
  debit: number;
  credit: number;
}

export function lignesBalance(
  etat: EtatCompta,
  du: string,
  au: string,
): LigneBalance[] {
  const B = new Map<string, { debit: number; credit: number }>();
  for (const l of ecritures(etat)) {
    if (l.date < du || l.date > au) continue;
    const b = B.get(l.compte) ?? { debit: 0, credit: 0 };
    b.debit += l.debit;
    b.credit += l.credit;
    B.set(l.compte, b);
  }
  return [...B.keys()].sort().map((compte) => ({ compte, ...B.get(compte)! }));
}

// ───────────── Compte de résultat (PCG 2005, par nature) ─────────────

export const RUBRIQUES_RESULTAT = {
  produits: [
    ["70", "Chiffre d’affaires (prestations, participations)", ["70"]],
    ["74", "Subventions d’exploitation", ["74"]],
    ["75", "Autres produits opérationnels (cotisations, collectes)", ["75"]],
    ["76", "Produits financiers", ["76"]],
  ],
  charges: [
    ["60", "Achats consommés", ["60"]],
    ["61/62", "Services extérieurs et autres consommations", ["61", "62"]],
    ["63", "Impôts, taxes et versements assimilés", ["63"]],
    ["64", "Charges de personnel", ["64"]],
    ["65", "Autres charges opérationnelles", ["65"]],
    ["66", "Charges financières", ["66"]],
    ["68", "Dotations aux amortissements", ["68"]],
  ],
} as const satisfies Record<
  string,
  readonly (readonly [string, string, readonly string[]])[]
>;

export interface Rubrique {
  code: string;
  libelle: string;
  montant: number;
}

export interface ChiffresResultat {
  produits: Rubrique[];
  charges: Rubrique[];
  /** Total des produits des activités (hors financiers) */
  totalProduits: number;
  /** Total des charges des activités (hors financières et dotations) */
  totalCharges: number;
  ebe: number;
  dotations: number;
  resultatOperationnel: number;
  produitsFinanciers: number;
  chargesFinancieres: number;
  resultatFinancier: number;
  resultatNet: number;
}

export function chiffresResultat(balance: LigneBalance[]): ChiffresResultat {
  const somme = (prefixes: readonly string[], sens: "debit" | "credit") =>
    balance
      .filter((r) => prefixes.some((p) => r.compte.startsWith(p)))
      .reduce(
        (s, r) =>
          s + (sens === "credit" ? r.credit - r.debit : r.debit - r.credit),
        0,
      );
  const produits = RUBRIQUES_RESULTAT.produits.map(([code, libelle, p]) => ({
    code,
    libelle,
    montant: somme(p, "credit"),
  }));
  const charges = RUBRIQUES_RESULTAT.charges.map(([code, libelle, p]) => ({
    code,
    libelle,
    montant: somme(p, "debit"),
  }));
  const val = (liste: Rubrique[], code: string) =>
    liste.find((x) => x.code === code)?.montant ?? 0;
  const totalProduits = produits
    .filter((x) => x.code !== "76")
    .reduce((s, x) => s + x.montant, 0);
  const totalCharges = charges
    .filter((x) => x.code !== "66" && x.code !== "68")
    .reduce((s, x) => s + x.montant, 0);
  const ebe = totalProduits - totalCharges;
  const dotations = val(charges, "68");
  const resultatOperationnel = ebe - dotations;
  const produitsFinanciers = val(produits, "76");
  const chargesFinancieres = val(charges, "66");
  const resultatFinancier = produitsFinanciers - chargesFinancieres;
  return {
    produits,
    charges,
    totalProduits,
    totalCharges,
    ebe,
    dotations,
    resultatOperationnel,
    produitsFinanciers,
    chargesFinancieres,
    resultatFinancier,
    resultatNet: resultatOperationnel + resultatFinancier,
  };
}

// ───────────── Tableau de bord ─────────────

/** Recettes (classe 7) et dépenses (classe 6, frais compris), virements exclus */
export function totaux(
  etat: EtatCompta,
  du?: string,
  au?: string,
): { recettes: number; depenses: number } {
  let recettes = 0;
  let depenses = 0;
  for (const op of etat.operations) {
    if (op.virement || !op.compte) continue;
    if (du && op.date < du) continue;
    if (au && op.date > au) continue;
    const classe = op.compte[0];
    const v = enAriary(op);
    if (classe === "7") recettes += op.sens === "entree" ? v : -v;
    if (classe === "6") depenses += op.sens === "sortie" ? v : -v;
    if (op.frais) depenses += fraisEnAriary(op);
  }
  return { recettes, depenses };
}

export interface Mois {
  /** 0 = janvier */
  mois: number;
  encaissements: number;
  decaissements: number;
}

/** Encaissements et décaissements par mois (au moins six mois), virements exclus */
export function parMois(etat: EtatCompta): Mois[] {
  const r: Mois[] = Array.from({ length: 12 }, (_, i) => ({
    mois: i,
    encaissements: 0,
    decaissements: 0,
  }));
  const an = String(etat.annee);
  let dernier = 1;
  for (const op of etat.operations) {
    if (!op.date || !op.date.startsWith(an)) continue;
    const i = Number(op.date.slice(5, 7)) - 1;
    dernier = Math.max(dernier, i + 1);
    if (op.virement) continue;
    if (op.sens === "entree") r[i].encaissements += enAriary(op);
    else r[i].decaissements += enAriary(op);
    r[i].decaissements += fraisEnAriary(op);
  }
  return r.slice(0, Math.max(dernier, 6));
}

/** Graduation « ronde » au-dessus d’une valeur (1, 2, 2,5, 5, 10 × 10ⁿ) */
export function grandeurRonde(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/** 1,2 M, 850 k, 3 Md */
export function abrege(v: number): string {
  const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  if (v >= 1e9) return `${nf.format(v / 1e9)} Md`;
  if (v >= 1e6)
    return `${(v / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (v >= 1e3) return `${nf.format(v / 1e3)} k`;
  return nf.format(v);
}

// ───────────── Rapprochements ─────────────

export function dernierRapprochement(
  etat: Pick<EtatCompta, "rapprochements">,
  trId: string,
): Rapprochement | undefined {
  return etat.rapprochements
    .filter((r) => r.tresorerie === trId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

/** Écart entre le solde réel constaté et le solde calculé à la même date */
export function ecartRapprochement(
  etat: EtatCompta,
  r: Rapprochement,
): number {
  return r.soldeReel - soldeAu(etat, r.tresorerie, r.date);
}

export const concordant = (ecart: number) => Math.abs(ecart) < 1;

// ───────────── Activités ─────────────

export function realiseActivite(
  etat: EtatCompta,
  id: string,
  du?: string,
  au?: string,
): { recettes: number; depenses: number; n: number } {
  let recettes = 0;
  let depenses = 0;
  let n = 0;
  for (const o of etat.operations) {
    if (o.activiteId !== id || o.virement) continue;
    if (du && o.date < du) continue;
    if (au && o.date > au) continue;
    n++;
    const v = enAriary(o);
    if (o.sens === "entree") recettes += v;
    else depenses += v;
    depenses += fraisEnAriary(o);
  }
  return { recettes, depenses, n };
}

/** Groupes d’activités dans leur ordre d’apparition */
export function groupesActivites(activites: Activite[]): string[] {
  return [...new Set(activites.map((a) => a.groupe))];
}

/** Opérations qui devraient avoir une activité et n’en ont pas */
export function sansActiviteAPreciser(etat: EtatCompta): Operation[] {
  return etat.operations.filter(
    (o) => !o.activiteId && !o.virement && o.compte && !sansActivite(o.compte),
  );
}

// ───────────── Remise mensuelle au comptable ─────────────

export function moisAvecOperations(etat: EtatCompta): string[] {
  const an = String(etat.annee);
  return [
    ...new Set(
      etat.operations
        .map((o) => (o.date || "").slice(0, 7))
        .filter((m) => m.startsWith(an)),
    ),
  ].sort();
}

/** Mois avec des opérations, pas encore remis */
export function moisOuverts(etat: EtatCompta): string[] {
  return moisAvecOperations(etat).filter((m) => !etat.clotures[m]);
}

/** AAAA-MM → dernier jour du mois AAAA-MM-JJ */
export function finDeMois(m: string): string {
  const [a, mo] = m.split("-").map(Number);
  return new Date(Date.UTC(a, mo, 0)).toISOString().slice(0, 10);
}

/** Veille d’une date AAAA-MM-JJ */
export function veille(d: string): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
}

export interface ControleTresorerie {
  tresorerie: Tresorerie;
  rapprochement: Rapprochement | undefined;
  ok: boolean;
  ecart: number | null;
}

export interface ControleMois {
  operations: Operation[];
  aCompleter: Operation[];
  finDeMois: string;
  tresoreries: ControleTresorerie[];
  pret: boolean;
}

/** Ce qui reste à faire avant de remettre un mois au comptable */
export function controleMois(etat: EtatCompta, m: string): ControleMois {
  const operations = etat.operations.filter((o) =>
    (o.date || "").startsWith(m),
  );
  const aCompleter = operations.filter((o) => problemes(o).length > 0);
  const tresoreries = etat.tresoreries
    .filter((t) => operations.some((o) => o.tresorerie === t.id))
    .map((t) => {
      const rapprochement = etat.rapprochements
        .filter((x) => x.tresorerie === t.id && x.date.slice(0, 7) === m)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const ecart = rapprochement
        ? ecartRapprochement(etat, rapprochement)
        : null;
      return {
        tresorerie: t,
        rapprochement,
        ok: ecart !== null && concordant(ecart),
        ecart,
      };
    });
  return {
    operations,
    aCompleter,
    finDeMois: finDeMois(m),
    tresoreries,
    pret: aCompleter.length === 0 && tresoreries.every((t) => t.ok),
  };
}

// ───────────── Saisie ─────────────

/** Catégories d’un sens, regroupées comme dans le formulaire d’origine */
export function categoriesPour(
  sens: "entree" | "sortie",
): { groupe: string | null; categories: Categorie[] }[] {
  const liste = CATEGORIES.filter((c) => c.sens === sens);
  if (sens === "entree") return [{ groupe: null, categories: liste }];
  return [...new Set(liste.map((c) => c.groupe ?? ""))].map((g) => ({
    groupe: g,
    categories: liste.filter((c) => (c.groupe ?? "") === g),
  }));
}

/** Catégorie qui correspond à un compte et un sens (reprise d’un classeur) */
export function categorieDuCompte(
  compte: string,
  sens: "entree" | "sortie",
): string {
  return (
    CATEGORIES.find((c) => c.compte === compte && c.sens === sens)?.cle ?? ""
  );
}
