import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { ModeReglement } from "@/lib/modes-reglement";
import type { EtatPaiement, OuvertureRefusee } from "@/lib/vanillapay";

// Documentation : https://docs.papi.mg (liens de paiement, statut, webhooks)
const BASE = "https://app.papi.mg/engine/api";

/** Écart maximal accepté entre l’horodatage signé d’une notification et l’horloge du serveur */
const TOLERANCE_SECONDES = 300;

interface Config {
  base: string;
  cle: string;
  /** Secret des webhooks (pwhsec_…) ; sans lui, une notification n’est jamais crue sur parole */
  secret: string | null;
}

function config(): Config | null {
  const cle = process.env.PAPI_CLE_API?.trim();
  if (!cle) return null;
  return {
    base: process.env.PAPI_BASE?.trim().replace(/\/+$/, "") || BASE,
    cle,
    secret: process.env.PAPI_SECRET_SIGNATURE?.trim() || null,
  };
}

export function papiActif(): boolean {
  return config() !== null;
}

export function secretPapiConfigure(): boolean {
  return Boolean(config()?.secret);
}

/** Papi sait encaisser ce moyen (carte ou portefeuille mobile) et la clé est posée */
export function papiEncaisse(mode: ModeReglement): boolean {
  return papiActif() && canalPapi(mode) !== null;
}

export type CanalPapi = "BRED" | "MVOLA" | "ORANGE_MONEY" | "AIRTEL_MONEY";

const CANAUX: Partial<Record<ModeReglement, CanalPapi>> = {
  carte: "BRED",
  mvola: "MVOLA",
  orange_money: "ORANGE_MONEY",
  airtel_money: "AIRTEL_MONEY",
};

export function canalPapi(mode: ModeReglement): CanalPapi | null {
  return CANAUX[mode] ?? null;
}

const objet = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

const texte = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

async function appeler(
  c: Config,
  chemin: string,
  quoi: string,
  corps?: Record<string, unknown>,
): Promise<{ statut: number; data: Record<string, unknown> | null }> {
  const r = await fetch(`${c.base}${chemin}`, {
    method: corps ? "POST" : "GET",
    headers: {
      Token: c.cle,
      Accept: "application/json",
      ...(corps ? { "Content-Type": "application/json" } : {}),
    },
    body: corps ? JSON.stringify(corps) : undefined,
    cache: "no-store",
  });
  const brut = await r.text();
  let lu: unknown = null;
  try {
    lu = JSON.parse(brut);
  } catch {
    // réponse non JSON : traitée comme un refus ci-dessous
  }
  const o = objet(lu);
  if (!r.ok || lu === null) {
    const e = objet(o.error);
    const motif = [texte(e.code), texte(e.message)].filter(Boolean).join(" · ");
    console.error(
      `[papi] ${quoi} refusé (${r.status}) : ${motif || brut.slice(0, 300)}`,
    );
    return { statut: r.status, data: null };
  }
  return { statut: r.status, data: objet(o.data ?? o) };
}

export async function ouvrirLienPapi(v: {
  montant: number;
  reference: string;
  client: string;
  description: string;
  retour: string;
  notification: string | null;
  canal: CanalPapi | null;
}): Promise<{ url: string; jeton: string | null } | OuvertureRefusee> {
  const c = config();
  if (!c) return { raison: "Le paiement par Papi n’est pas configuré." };

  try {
    const { statut, data } = await appeler(c, "/payment-links", "ouverture", {
      amount: v.montant,
      reference: v.reference,
      clientName: v.client.slice(0, 100),
      description: v.description.slice(0, 255),
      successUrl: v.retour,
      failureUrl: v.retour,
      ...(v.notification ? { notificationUrl: v.notification } : {}),
      validDuration: 1,
      currency: "MGA",
      lang: "fr",
      ...(v.canal ? { provider: v.canal } : {}),
    });
    const url = texte(data?.paymentLink);
    if (!url) {
      return {
        raison:
          statut === 401 || statut === 403
            ? "Le paiement par Papi n’est pas disponible pour le moment. Choisissez un autre moyen de paiement."
            : "Le paiement n’a pas pu être ouvert.",
      };
    }
    return { url, jeton: texte(data?.notificationToken) };
  } catch (e) {
    console.error("[papi] ouverture injoignable :", e);
    return { raison: "Le prestataire de paiement ne répond pas." };
  }
}

const LIEN_CLOS = ["EXPIRED", "DISABLED"];

/**
 * Lit une notification Papi ou la réponse de la consultation de statut.
 * Le montant n’est pas relu : Papi le fixe à la création du lien et refuse
 * de le changer pour une même référence.
 */
export function lireEtatPapi(charge: unknown): EtatPaiement | null {
  const d = objet(charge);
  const reference = texte(d.merchantPaymentReference);
  if (!reference) return null;

  const paiement = String(d.paymentStatus ?? "").toUpperCase();
  const lien = String(d.linkStatus ?? "").toUpperCase();
  const reussi = paiement === "SUCCESS";
  const transaction =
    texte(d.papiPaymentReference) ?? texte(d.paymentReference);

  return {
    reference,
    reussi,
    echoue: !reussi && (paiement === "FAILED" || LIEN_CLOS.includes(lien)),
    montant: null,
    transaction,
  };
}

export async function statutPapi(
  reference: string,
): Promise<EtatPaiement | null> {
  const c = config();
  if (!c) return null;
  try {
    const { data } = await appeler(
      c,
      `/payment-links/${encodeURIComponent(reference)}`,
      "statut",
    );
    return data
      ? lireEtatPapi({ merchantPaymentReference: reference, ...data })
      : null;
  } catch (e) {
    console.error("[papi] statut injoignable :", e);
    return null;
  }
}

/**
 * En-tête X-Papi-Signature : « t=<secondes>,v1=<hex> », avec parfois deux v1
 * pendant un changement de secret. La signature couvre « t.corps brut ».
 */
export function signaturePapiValide(
  corps: string,
  entete: string | null,
  maintenant = Date.now(),
): boolean {
  const c = config();
  if (!c?.secret || !entete) return false;

  let t: string | null = null;
  const signatures: string[] = [];
  for (const morceau of entete.split(",")) {
    const egal = morceau.indexOf("=");
    if (egal < 0) continue;
    const cle = morceau.slice(0, egal).trim();
    const valeur = morceau.slice(egal + 1).trim();
    if (cle === "t") t = valeur;
    else if (cle === "v1" && valeur) signatures.push(valeur.toLowerCase());
  }
  if (!t || !/^\d+$/.test(t) || !signatures.length) return false;
  if (Math.abs(maintenant / 1000 - Number(t)) > TOLERANCE_SECONDES) {
    return false;
  }

  const attendue = Buffer.from(
    createHmac("sha256", c.secret).update(`${t}.${corps}`, "utf8").digest("hex"),
    "utf8",
  );
  return signatures.some((s) => {
    const recue = Buffer.from(s, "utf8");
    return recue.length === attendue.length && timingSafeEqual(recue, attendue);
  });
}
