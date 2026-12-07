import "server-only";

// Chaque règlement confirmé sur la plateforme (paiement en ligne, règlement
// annoncé puis constaté, facture marquée payée) crée une opération comptable
// en brouillon. L’équipe la complète puis la valide dans Comptabilité.
// Une seule opération par facture (ou par paiement sans facture) : la
// colonne `origine` est unique. Un échec ici ne bloque jamais le paiement.

import { achatDe } from "@/lib/achat";
import { categorie } from "@/lib/compta/calculs";
import { dateDe, moisVerrouille, nouvelleRef } from "@/lib/compta/donnees";
import { prisma } from "@/lib/db";
import { aujourdhuiISO } from "@/lib/format";
import type { Devise, ModeReglement } from "@/lib/generated/prisma/client";

type IdTresorerie = "BQ" | "MV" | "CA" | "CD";

/** Trésorerie probable d’un règlement de la plateforme (corrigeable dans le brouillon) */
export function tresoreriePourMode(
  mode: ModeReglement,
  devise: Devise,
): IdTresorerie {
  if (devise === "CAD") return "CD";
  if (mode === "mvola") return "MV";
  if (mode === "especes") return "CA";
  return "BQ";
}

/** Modes libres de la saisie manuelle d’une facture payée */
export function tresoreriePourModeManuel(
  mode: string,
  devise: Devise,
): IdTresorerie {
  if (devise === "CAD") return "CD";
  if (mode === "Mobile Money") return "MV";
  if (mode === "Espèces") return "CA";
  return "BQ";
}

const estCotisation = (objet: string) => /^cotisation/i.test(objet);

async function tiersMembre(memberId: string, nom: string): Promise<string> {
  const t = await prisma.tiersCompta.upsert({
    where: { memberId },
    create: { memberId, nom, type: "membre" },
    update: {},
    select: { id: true },
  });
  return t.id;
}

async function tiersClient(nom: string): Promise<string> {
  const deja = await prisma.tiersCompta.findFirst({
    where: { nom, type: { in: ["client", "membre"] } },
    select: { id: true },
  });
  if (deja) return deja.id;
  const t = await prisma.tiersCompta.create({
    data: { nom, type: "client" },
    select: { id: true },
  });
  return t.id;
}

/** Activité liée à l’événement, créée au premier règlement */
async function activiteEvenement(eventId: string): Promise<string | null> {
  const deja = await prisma.activiteCompta.findUnique({
    where: { eventId },
    select: { id: true },
  });
  if (deja) return deja.id;
  const ev = await prisma.event.findUnique({
    where: { id: eventId },
    select: { titre: true },
  });
  if (!ev) return null;
  const a = await prisma.activiteCompta.upsert({
    where: { eventId },
    create: { nom: ev.titre, groupe: "Événements", eventId, ordre: 100 },
    update: {},
    select: { id: true },
  });
  return a.id;
}

async function activiteExistante(id: string): Promise<string | null> {
  const a = await prisma.activiteCompta.findUnique({
    where: { id },
    select: { id: true },
  });
  return a?.id ?? null;
}

interface Brouillon {
  origine: string;
  tresorerie: IdTresorerie;
  date: string;
  montant: number;
  devise: Devise;
  cleCategorie: string;
  tiersId: string | null;
  activiteId: string | null;
  libelle: string;
  pieceNom: string;
  refExterne: string;
  acteur: string;
}

async function creerBrouillon(b: Brouillon): Promise<void> {
  if (await prisma.operationCompta.findUnique({ where: { origine: b.origine } }))
    return;
  // Un mois remis au comptable ne bouge plus : l’équipe saisira à la main.
  if (await moisVerrouille(prisma, b.date)) return;

  const cat = categorie(b.cleCategorie);
  const annee = Number(b.date.slice(0, 4));
  const tresorerie = await prisma.tresorerieCompta.findUnique({
    where: { id: b.tresorerie },
  });
  if (!tresorerie) return;
  const exercice = await prisma.exerciceCompta.findUnique({
    where: { annee },
    select: { tauxCad: true },
  });
  const taux = tresorerie.devise === "CAD" ? (exercice?.tauxCad ?? 3240) : 1;
  // Montant dans la devise de la trésorerie choisie
  const montant =
    b.devise === tresorerie.devise
      ? b.montant
      : b.devise === "CAD"
        ? b.montant * taux
        : b.montant / taux;

  try {
    await prisma.$transaction(async (tx) => {
      const ref = await nouvelleRef(tx, tresorerie.id, annee);
      await tx.operationCompta.create({
        data: {
          ref,
          refExterne: b.refExterne,
          date: dateDe(b.date),
          tresorerieId: tresorerie.id,
          sens: "entree",
          compte: cat?.compte ?? "",
          categorie: cat?.cle ?? "",
          montant,
          compteFrais: tresorerie.compteFrais,
          taux,
          tiersId: b.tiersId,
          activiteId: b.activiteId,
          libelle: b.libelle.slice(0, 200),
          pieceNom: b.pieceNom,
          statut: "brouillon",
          origine: b.origine,
          creePar: b.acteur,
        },
      });
    });
  } catch (e) {
    // Deux confirmations simultanées : la contrainte unique a joué, rien à faire.
    if ((e as { code?: string }).code === "P2002") return;
    throw e;
  }
}

/** Facture réglée → recette en brouillon (idempotent par facture) */
export async function brancherFacture(
  factureId: string,
  r: {
    tresorerie: IdTresorerie;
    acteur: string;
    date?: string;
    refExterne?: string | null;
    achat?: boolean;
  },
): Promise<void> {
  const f = await prisma.invoice.findUnique({
    where: { id: factureId },
    select: {
      id: true,
      numero: true,
      objet: true,
      montant: true,
      devise: true,
      payeeLe: true,
      memberId: true,
      eventId: true,
      destinataireNom: true,
      member: { select: { nom: true } },
    },
  });
  if (!f) return;
  const nom = f.member?.nom ?? f.destinataireNom ?? "";
  const cle = estCotisation(f.objet)
    ? "cotis"
    : f.eventId
      ? "particip"
      : r.achat
        ? "presta"
        : "autreprod";
  const activiteId =
    cle === "cotis"
      ? await activiteExistante("act-cotisations")
      : f.eventId
        ? await activiteEvenement(f.eventId)
        : cle === "presta"
          ? await activiteExistante("act-prestations-de-services")
          : null;
  const tiersId = f.memberId
    ? await tiersMembre(f.memberId, nom || "Membre")
    : nom
      ? await tiersClient(nom)
      : null;

  await creerBrouillon({
    origine: `facture:${f.id}`,
    tresorerie: r.tresorerie,
    date: r.date ?? f.payeeLe?.toISOString().slice(0, 10) ?? aujourdhuiISO(),
    montant: f.montant,
    devise: f.devise,
    cleCategorie: cle,
    tiersId,
    activiteId,
    libelle: [f.objet, nom].filter(Boolean).join(" · "),
    pieceNom: `Facture ${f.numero}`,
    refExterne: r.refExterne ?? f.numero,
    acteur: r.acteur,
  });
}

/** Paiement confirmé (en ligne ou constaté par l’équipe) → recette en brouillon */
export async function brancherPaiement(
  paiementId: string,
  acteur: string,
): Promise<void> {
  const p = await prisma.paiement.findUnique({
    where: { id: paiementId },
    select: {
      id: true,
      reference: true,
      statut: true,
      montant: true,
      devise: true,
      mode: true,
      transaction: true,
      detail: true,
      invoiceId: true,
    },
  });
  if (!p || p.statut !== "reussie") return;
  const tresorerie = tresoreriePourMode(p.mode, p.devise);
  const date = aujourdhuiISO();

  if (p.invoiceId) {
    await brancherFacture(p.invoiceId, {
      tresorerie,
      acteur,
      date,
      refExterne: p.transaction ?? p.reference,
      achat: achatDe(p.detail) !== null,
    });
    return;
  }

  // Inscription publique à un événement, sans facture
  const d =
    p.detail && typeof p.detail === "object" && !Array.isArray(p.detail)
      ? (p.detail as Record<string, unknown>)
      : {};
  const payeur = typeof d.titulaire === "string" ? d.titulaire.trim() : "";
  const activiteId =
    typeof d.eventId === "string" ? await activiteEvenement(d.eventId) : null;
  await creerBrouillon({
    origine: `paiement:${p.id}`,
    tresorerie,
    date,
    montant: p.montant,
    devise: p.devise,
    cleCategorie: "particip",
    tiersId: payeur ? await tiersClient(payeur) : null,
    activiteId,
    libelle: ["Inscription à un événement", payeur].filter(Boolean).join(" · "),
    pieceNom: `Paiement ${p.reference}`,
    refExterne: p.transaction ?? p.reference,
    acteur,
  });
}

/** À appeler après un règlement : n’interrompt jamais le parcours de paiement */
export async function enBrouillon(tache: () => Promise<void>): Promise<void> {
  try {
    await tache();
  } catch (e) {
    console.error("Comptabilité : brouillon non créé", e);
  }
}
