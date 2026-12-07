import "server-only";

import { redirectWithErreur } from "@/lib/flash";
import { getCurrentUser } from "@/lib/session";
import type { User } from "@/lib/types";
import type { ProfilCompta } from "@/lib/compta/types";
import {
  aAccesCompta,
  estComptable,
  peutSaisir,
  peutValider,
} from "@/lib/compta/acces";

export type UserCompta = User & { profilCompta: ProfilCompta };

const REFUS =
  "La comptabilité est réservée aux personnes qui ont un profil comptable (Équipe & accès).";

/** Toute page ou action du module : membre de l’équipe avec un profil comptable */
export async function exigerCompta(retour = "/admin"): Promise<UserCompta> {
  const user = await getCurrentUser("admin");
  if (!aAccesCompta(user)) redirectWithErreur(retour, REFUS);
  return user as UserCompta;
}

export async function exigerSaisie(retour: string): Promise<UserCompta> {
  const user = await exigerCompta();
  if (!peutSaisir(user))
    redirectWithErreur(retour, "Votre profil est en consultation seule.");
  return user;
}

export async function exigerValidation(retour: string): Promise<UserCompta> {
  const user = await exigerCompta();
  if (!peutValider(user))
    redirectWithErreur(
      retour,
      "Réservé aux profils Validation (direction) et Comptable.",
    );
  return user;
}

export async function exigerComptable(retour: string): Promise<UserCompta> {
  const user = await exigerCompta();
  if (!estComptable(user))
    redirectWithErreur(retour, "Réservé au profil Comptable.");
  return user;
}
