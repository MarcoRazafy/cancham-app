"use server";

// Remise mensuelle au comptable (verrouillage du mois) et réouverture.

import { revalidatePath } from "next/cache";
import { controleMois } from "@/lib/compta/calculs";
import { chargerEtat, dateDe } from "@/lib/compta/donnees";
import { fmtMois } from "@/lib/compta/format";
import {
  exigerComptable,
  exigerValidation,
} from "@/lib/compta/garde";
import { retourSur } from "@/lib/compta/liens";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { aujourdhuiISO } from "@/lib/format";

const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const RE_MOIS = /^\d{4}-(0[1-9]|1[0-2])$/;

async function journal(
  action: string,
  entiteId: string,
  acteur: string,
  detail: string,
) {
  await prisma.auditLog.create({
    data: { action, entite: "Comptabilite", entiteId, acteur, detail },
  });
}

function revalider() {
  revalidatePath("/admin/comptabilite", "layout");
}

/** Remise au comptable : le mois est complet et rapproché, on le verrouille */
export async function remettreMois(formData: FormData) {
  const retour = retourSur(formData.get("retour"));
  const user = await exigerValidation(retour);
  const mois = texte(formData, "mois");
  if (!RE_MOIS.test(mois)) redirectWithErreur(retour, "Mois invalide.");

  const deja = await prisma.clotureCompta.findUnique({ where: { mois } });
  if (deja) redirectWithFlash(retour, `${fmtMois(mois)} est déjà remis`);

  const etat = await chargerEtat(Number(mois.slice(0, 4)));
  const c = controleMois(etat, mois);
  if (!c.operations.length) {
    redirectWithErreur(retour, `Aucune opération en ${fmtMois(mois)}.`);
  }
  if (!c.pret) {
    redirectWithErreur(
      retour,
      `${fmtMois(mois)} n’est pas prêt : ${
        c.aCompleter.length
          ? `${c.aCompleter.length} opération${c.aCompleter.length > 1 ? "s" : ""} à compléter`
          : "un rapprochement reste à faire"
      }.`,
    );
  }

  const jour = aujourdhuiISO();
  await prisma.clotureCompta.create({
    data: { mois, remisLe: dateDe(jour), par: user.nom },
  });
  await journal(
    "compta_mois_remis",
    mois,
    user.nom,
    `${fmtMois(mois)} remis au comptable et verrouillé · ${c.operations.length} opération${c.operations.length > 1 ? "s" : ""}.`,
  );
  revalider();
  redirectWithFlash(retour, `${fmtMois(mois)} remis et verrouillé`);
}

/** Réouverture d’un mois remis (profil Comptable) */
export async function rouvrirMois(formData: FormData) {
  const retour = retourSur(formData.get("retour"));
  const user = await exigerComptable(retour);
  const mois = texte(formData, "mois");
  if (!RE_MOIS.test(mois)) redirectWithErreur(retour, "Mois invalide.");

  const { count } = await prisma.clotureCompta.deleteMany({ where: { mois } });
  if (!count) redirectWithFlash(retour, `${fmtMois(mois)} est déjà ouvert`);

  await journal(
    "compta_mois_rouvert",
    mois,
    user.nom,
    `${fmtMois(mois)} rouvert, ses opérations sont de nouveau modifiables.`,
  );
  revalider();
  redirectWithFlash(retour, `${fmtMois(mois)} rouvert`);
}
