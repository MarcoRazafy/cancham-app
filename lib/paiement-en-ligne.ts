import "server-only";

import { networkInterfaces } from "node:os";
import { headers } from "next/headers";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/db";
import { referenceReglement } from "@/lib/reglements";
import { marqueLocale, versRelais } from "@/lib/retour-paiement";
import { baseSite } from "@/lib/site";
import type { ModeReglement } from "@/lib/modes-reglement";
import { canalPapi, ouvrirLienPapi } from "@/lib/papi";
import type { ModePaiement } from "@/lib/vanillapay";

function objetJson(v: unknown): Prisma.InputJsonObject {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Prisma.InputJsonObject)
    : {};
}

function basePrestataire(): string {
  const domaine = process.env.DOMAINE_PRINCIPAL?.trim().toLowerCase();
  return domaine ? `https://${domaine}` : baseSite();
}

async function baseRetour(): Promise<string> {
  if (process.env.NODE_ENV === "production") return basePrestataire();
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host");
  if (!hote) return basePrestataire();
  const protocole =
    h.get("x-forwarded-proto") ??
    (/^(localhost|127\.0\.0\.1)(:|$)/.test(hote) ? "http" : "https");
  return `${protocole}://${hote}`;
}

function adresseReseau(): string | null {
  for (const cartes of Object.values(networkInterfaces())) {
    for (const carte of cartes ?? []) {
      if (carte.family === "IPv4" && !carte.internal) return carte.address;
    }
  }
  return null;
}

async function adresseRetour(
  chemin: string,
  portefeuille?: ModeReglement,
): Promise<string> {
  const base = await baseRetour();
  if (
    process.env.NODE_ENV !== "production" &&
    portefeuille === "orange_money"
  ) {
    const { hostname, port } = new URL(base);
    const marque = marqueLocale(hostname);
    const ip = marque ? adresseReseau() : null;
    if (marque && ip) {
      return `http://${ip}${port ? `:${port}` : ""}${versRelais(chemin, marque)}`;
    }
  }
  return `${base}${versRelais(chemin)}`;
}

/** Ouvre le paiement chez Papi, qui a remplacé Vanilla Pay pour les nouveaux règlements */
export async function ouvrirChezLePrestataire(
  p: {
    id: string;
    montant: number;
    numeroFacture: string | null;
    portefeuille?: ModeReglement;
    /** Nom transmis à Papi ; à défaut, le titulaire noté dans le détail */
    payeur?: string;
  },
  mode: ModePaiement,
  detail?: Prisma.InputJsonValue,
  cheminRetour: (reference: string) => string = (reference) =>
    `/membre/cotisations/retour?ref=${encodeURIComponent(reference)}`,
): Promise<{ url: string } | { raison: string }> {
  const reference = referenceReglement();
  const avant =
    detail === undefined
      ? (
          await prisma.paiement.findUnique({
            where: { id: p.id },
            select: { detail: true },
          })
        )?.detail
      : detail;
  // Le jeton Papi d’une ouverture précédente ne vaut plus pour la nouvelle référence
  const base: Prisma.InputJsonObject = Object.fromEntries(
    Object.entries(objetJson(avant)).filter(([cle]) => cle !== "jetonPapi"),
  );
  await prisma.paiement.update({
    where: { id: p.id },
    data: {
      reference,
      statut: "en_cours",
      transaction: null,
      detail: { ...base, prestataire: "papi" },
    },
  });

  const notification = `${basePrestataire()}/api/paiements/papi`;
  const titulaire = typeof base.titulaire === "string" ? base.titulaire : "";
  const ouverture = await ouvrirLienPapi({
    montant: p.montant,
    reference,
    client: p.payeur?.trim() || titulaire.trim() || "Membre CanCham",
    description: `CanCham Madagascar · ${p.numeroFacture ? `facture ${p.numeroFacture}` : `règlement ${reference}`}`,
    retour: await adresseRetour(cheminRetour(reference), p.portefeuille),
    // Papi n’accepte qu’une adresse https publique ; en local, le retour du payeur suffit
    notification: /^https:\/\/(?!localhost|127\.)/.test(notification)
      ? notification
      : null,
    canal: p.portefeuille
      ? canalPapi(p.portefeuille)
      : mode === "international"
        ? canalPapi("carte")
        : null,
  });
  if ("raison" in ouverture) return ouverture;
  if (ouverture.jeton) {
    await prisma.paiement.update({
      where: { id: p.id },
      data: {
        detail: { ...base, prestataire: "papi", jetonPapi: ouverture.jeton },
      },
    });
  }
  return { url: ouverture.url };
}
