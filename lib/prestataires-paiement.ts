import "server-only";
import type { ModeReglement } from "@/lib/modes-reglement";
import { papiEncaisse } from "@/lib/papi";

export type Prestataire = "vanillapay" | "papi";

export const NOMS_PRESTATAIRES: Record<Prestataire, string> = {
  vanillapay: "Vanilla Pay",
  papi: "Papi",
};

/** Les nouveaux paiements en ligne passent tous par Papi */
export const payableEnLigneAvec = (mode: ModeReglement) => papiEncaisse(mode);

/**
 * Prestataire par lequel un règlement a été ouvert. Vanilla Pay n’ouvre plus
 * de paiement, mais ceux qu’il a ouverts avant le passage à Papi se concluent encore chez lui.
 */
export function prestataireDu(detail: unknown): Prestataire {
  const d =
    detail && typeof detail === "object" && !Array.isArray(detail)
      ? (detail as Record<string, unknown>)
      : {};
  return d.prestataire === "papi" ? "papi" : "vanillapay";
}
