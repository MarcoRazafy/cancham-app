import "server-only";

import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  Activite,
  EtatCompta,
  Operation,
  Tiers,
  Tresorerie,
} from "@/lib/compta/types";

type Client = Prisma.TransactionClient | typeof prisma;

const nombre = (d: Prisma.Decimal | number | null | undefined) =>
  d == null ? 0 : Number(d);

/** Date SQL (sans heure) → AAAA-MM-JJ */
export const jourDe = (d: Date) => d.toISOString().slice(0, 10);

/** AAAA-MM-JJ → Date pour une colonne @db.Date */
export const dateDe = (j: string) => new Date(`${j}T00:00:00.000Z`);

export function ouverturesDe(json: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (json && typeof json === "object" && !Array.isArray(json))
    for (const [k, v] of Object.entries(json))
      if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
  return out;
}

export async function anneesDisponibles(): Promise<number[]> {
  const rows = await prisma.exerciceCompta.findMany({
    select: { annee: true },
    orderBy: { annee: "asc" },
  });
  return rows.map((r) => r.annee);
}

/** Exercice demandé dans l’adresse, sinon l’année en cours, sinon le dernier ouvert */
export async function anneeDemandee(param: unknown): Promise<number> {
  const annees = await anneesDisponibles();
  const voulu = Number(param);
  if (annees.includes(voulu)) return voulu;
  const courante = new Date().getFullYear();
  if (annees.includes(courante)) return courante;
  if (annees.length) return annees[annees.length - 1];
  await prisma.exerciceCompta.create({ data: { annee: courante } });
  return courante;
}

export const SELECT_OPERATION = {
  id: true,
  ref: true,
  refExterne: true,
  date: true,
  tresorerieId: true,
  sens: true,
  compte: true,
  categorie: true,
  montant: true,
  frais: true,
  compteFrais: true,
  taux: true,
  tiersId: true,
  activiteId: true,
  libelle: true,
  pieceNom: true,
  pieceFichier: true,
  question: true,
  reponse: true,
  questionTraitee: true,
  statut: true,
  virement: true,
  contrepartie: true,
  importee: true,
  origine: true,
} as const satisfies Prisma.OperationComptaSelect;

type LigneOperation = Prisma.OperationComptaGetPayload<{
  select: typeof SELECT_OPERATION;
}>;

export function versOperation(o: LigneOperation): Operation {
  return {
    id: o.id,
    ref: o.ref,
    refExterne: o.refExterne,
    date: jourDe(o.date),
    tresorerie: o.tresorerieId,
    sens: o.sens,
    compte: o.compte,
    categorie: o.categorie,
    montant: nombre(o.montant),
    frais: nombre(o.frais),
    compteFrais: o.compteFrais,
    taux: o.taux,
    tiersId: o.tiersId,
    activiteId: o.activiteId,
    libelle: o.libelle,
    piece: o.pieceNom
      ? { nom: o.pieceNom, fichier: o.pieceFichier ?? null }
      : null,
    question: o.question,
    reponse: o.reponse,
    questionTraitee: o.questionTraitee,
    statut: o.statut,
    virement: o.virement,
    contrepartie: o.contrepartie,
    importee: o.importee,
    origine: o.origine,
  };
}

/** Tout l’état d’un exercice, prêt pour les calculs de lib/compta/calculs */
export async function chargerEtat(annee: number): Promise<EtatCompta> {
  const du = dateDe(`${annee}-01-01`);
  const au = dateDe(`${annee}-12-31`);
  const [exercice, tresoreries, comptes, activites, tiers, ops, rappros, clos] =
    await Promise.all([
      prisma.exerciceCompta.findUnique({ where: { annee } }),
      prisma.tresorerieCompta.findMany({ orderBy: { ordre: "asc" } }),
      prisma.compteCompta.findMany({ orderBy: { numero: "asc" } }),
      prisma.activiteCompta.findMany({
        orderBy: [{ ordre: "asc" }, { createdAt: "asc" }],
      }),
      prisma.tiersCompta.findMany({ orderBy: { nom: "asc" } }),
      prisma.operationCompta.findMany({
        where: { date: { gte: du, lte: au } },
        orderBy: [{ date: "asc" }, { ref: "asc" }],
        select: SELECT_OPERATION,
      }),
      prisma.rapprochementCompta.findMany({
        where: { date: { gte: du, lte: au } },
        orderBy: { date: "asc" },
      }),
      prisma.clotureCompta.findMany(),
    ]);
  const ouvertures = ouverturesDe(exercice?.ouvertures);
  return {
    annee,
    tauxCad: exercice?.tauxCad ?? 3240,
    tresoreries: tresoreries.map(
      (t): Tresorerie => ({
        id: t.id,
        nom: t.nom,
        compte: t.compte,
        devise: t.devise,
        compteFrais: t.compteFrais,
        ouverture: ouvertures[t.id] ?? 0,
      }),
    ),
    comptes: comptes.map((c) => ({ numero: c.numero, libelle: c.libelle })),
    activites: activites.map(
      (a): Activite => ({
        id: a.id,
        nom: a.nom,
        groupe: a.groupe,
        budgetRecettes: nombre(a.budgetRecettes),
        budgetDepenses: nombre(a.budgetDepenses),
        eventId: a.eventId,
      }),
    ),
    tiers: tiers.map(
      (t): Tiers => ({
        id: t.id,
        nom: t.nom,
        type: t.type,
        nif: t.nif,
        stat: t.stat,
        rcs: t.rcs,
        cin: t.cin,
        adresse: t.adresse,
        memberId: t.memberId,
      }),
    ),
    operations: ops.map(versOperation),
    rapprochements: rappros.map((r) => ({
      id: r.id,
      tresorerie: r.tresorerieId,
      date: jourDe(r.date),
      soldeReel: nombre(r.soldeReel),
    })),
    clotures: Object.fromEntries(clos.map((c) => [c.mois, jourDe(c.remisLe)])),
  };
}

/** Numéro de pièce suivant : BQ-2026-0001, par trésorerie et par année */
export async function nouvelleRef(
  tx: Client,
  tresorerieId: string,
  annee: number,
): Promise<string> {
  const cle = `${tresorerieId}-${annee}`;
  const c = await tx.compteurCompta.upsert({
    where: { cle },
    create: { cle, valeur: 1 },
    update: { valeur: { increment: 1 } },
  });
  return `${cle}-${String(c.valeur).padStart(4, "0")}`;
}

/** Le mois de cette date a-t-il été remis au comptable ? */
export async function moisVerrouille(
  tx: Client,
  jour: string,
): Promise<boolean> {
  return Boolean(
    await tx.clotureCompta.findUnique({ where: { mois: jour.slice(0, 7) } }),
  );
}
