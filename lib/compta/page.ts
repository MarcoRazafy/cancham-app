import "server-only";

import {
  anneeDemandee,
  anneesDisponibles,
  chargerEtat,
} from "@/lib/compta/donnees";
import { exigerCompta, type UserCompta } from "@/lib/compta/garde";
import type { EtatCompta } from "@/lib/compta/types";

export type Params = Record<string, string | string[] | undefined>;

export interface ContexteCompta {
  user: UserCompta;
  annee: number;
  annees: number[];
  etat: EtatCompta;
}

/** Une valeur de l’adresse (premier élément si répété) */
export function param(sp: Params, cle: string): string {
  const v = sp[cle];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/** Garde + exercice demandé + tout l’état de l’exercice */
export async function contexteCompta(sp: Params): Promise<ContexteCompta> {
  const user = await exigerCompta();
  const annee = await anneeDemandee(param(sp, "annee"));
  const [etat, annees] = await Promise.all([
    chargerEtat(annee),
    anneesDisponibles(),
  ]);
  return { user, annee, annees, etat };
}

export { lienCompta } from "@/lib/compta/liens";
