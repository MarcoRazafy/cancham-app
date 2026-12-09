"use server";

import { revalidatePath } from "next/cache";
import { normaliser } from "@/lib/compta/format";
import { exigerSaisie } from "@/lib/compta/garde";
import { retourSur } from "@/lib/compta/liens";
import type { TypeTiers } from "@/lib/compta/types";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";

const texte = (fd: FormData, k: string, max = 120) =>
  String(fd.get(k) ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const TIERS = "/admin/comptabilite/tiers";
const TYPES: readonly TypeTiers[] = ["membre", "client", "prestataire", "bailleur"];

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

/** Crée ou modifie une fiche membre, client, prestataire ou bailleur */
export async function enregistrerTiers(formData: FormData) {
  const retour = retourSur(formData.get("retour"), TIERS);
  const user = await exigerSaisie(retour);
  const id = texte(formData, "id");
  const nom = texte(formData, "nom");
  const type = texte(formData, "type") as TypeTiers;
  const memberId = texte(formData, "memberId") || null;

  if (!nom) redirectWithErreur(retour, "Indiquez le nom de la fiche.");
  if (!TYPES.includes(type)) redirectWithErreur(retour, "Type de fiche inconnu.");

  if (memberId) {
    const membre = await prisma.member.findUnique({
      where: { id: memberId },
      select: { id: true },
    });
    if (!membre) redirectWithErreur(retour, "Membre de la plateforme introuvable.");
    const lie = await prisma.tiersCompta.findUnique({
      where: { memberId },
      select: { id: true, nom: true },
    });
    if (lie && lie.id !== id) {
      redirectWithErreur(
        retour,
        `Ce membre est déjà rattaché à la fiche « ${lie.nom} ».`,
      );
    }
  }
  const homonyme = await prisma.tiersCompta.findFirst({
    where: { nom: { equals: nom, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (homonyme) {
    redirectWithErreur(retour, `Une fiche « ${nom} » existe déjà.`);
  }

  const data = {
    nom,
    type,
    nif: texte(formData, "nif", 40),
    stat: texte(formData, "stat", 40),
    rcs: texte(formData, "rcs", 40),
    cin: texte(formData, "cin", 40),
    adresse: texte(formData, "adresse", 200),
    memberId,
  };
  if (id) {
    const avant = await prisma.tiersCompta.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!avant) redirectWithErreur(retour, "Fiche introuvable.");
    await prisma.tiersCompta.update({ where: { id }, data });
  } else {
    await prisma.tiersCompta.create({ data });
  }
  await journal(
    id ? "compta_tiers_modifie" : "compta_tiers_cree",
    id || nom,
    user.nom,
    `${nom} (${type})${memberId ? " · rattaché à un membre de la plateforme" : ""}.`,
  );
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(retour, id ? `Fiche « ${nom} » enregistrée` : `Fiche « ${nom} » créée`);
}

/** Supprime une fiche qui n’a aucune opération */
export async function supprimerTiers(formData: FormData) {
  const retour = retourSur(formData.get("retour"), TIERS);
  const user = await exigerSaisie(retour);
  const id = texte(formData, "id");
  const t = await prisma.tiersCompta.findUnique({
    where: { id },
    select: { nom: true, _count: { select: { operations: true } } },
  });
  if (!t) redirectWithErreur(retour, "Fiche introuvable.");
  if (t._count.operations > 0) {
    redirectWithErreur(
      retour,
      `« ${t.nom} » a ${t._count.operations} opération${t._count.operations > 1 ? "s" : ""}, la fiche ne peut pas être supprimée.`,
    );
  }
  await prisma.tiersCompta.delete({ where: { id } });
  await journal("compta_tiers_supprime", id, user.nom, `${t.nom}.`);
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(retour, `Fiche « ${t.nom} » supprimée`);
}

/**
 * Une fiche « membre » pour chaque adhérent de la plateforme qui n’en a pas.
 * Une fiche du même nom encore libre est rattachée plutôt que dupliquée.
 */
export async function ajouterMembresPlateforme(formData: FormData) {
  const retour = retourSur(formData.get("retour"), TIERS);
  const user = await exigerSaisie(retour);
  const [membres, fiches] = await Promise.all([
    prisma.member.findMany({
      where: {
        statut: { notIn: ["candidature", "refusee"] },
        tiersCompta: null,
      },
      select: { id: true, nom: true },
      orderBy: { nom: "asc" },
    }),
    prisma.tiersCompta.findMany({
      where: { memberId: null },
      select: { id: true, nom: true },
    }),
  ]);
  if (!membres.length) {
    redirectWithFlash(retour, "Tous les membres de la plateforme ont déjà leur fiche");
  }
  const libres = new Map(fiches.map((f) => [normaliser(f.nom), f.id]));
  let crees = 0;
  let rattaches = 0;
  for (const m of membres) {
    const libre = libres.get(normaliser(m.nom));
    if (libre) {
      await prisma.tiersCompta.update({
        where: { id: libre },
        data: { memberId: m.id, type: "membre" },
      });
      libres.delete(normaliser(m.nom));
      rattaches++;
    } else {
      await prisma.tiersCompta.create({
        data: { nom: m.nom, type: "membre", memberId: m.id },
      });
      crees++;
    }
  }
  await journal(
    "compta_tiers_membres",
    "membres",
    user.nom,
    `${crees} fiche(s) créée(s), ${rattaches} rattachée(s) à leur membre.`,
  );
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(
    retour,
    `${crees} fiche${crees > 1 ? "s" : ""} créée${crees > 1 ? "s" : ""}${rattaches ? `, ${rattaches} rattachée${rattaches > 1 ? "s" : ""} à leur membre` : ""}`,
  );
}

export type ResultatFicheRapide =
  | { ok: true; nom: string; type: TypeTiers; existait: boolean }
  | { ok: false; erreur: string };

/**
 * Fiche créée depuis la saisie d’une opération, sans quitter le formulaire :
 * elle apparaît aussitôt dans Membres & prestataires.
 */
export async function creerFicheRapide(entree: {
  nom: string;
  type: string;
  nif?: string;
  stat?: string;
}): Promise<ResultatFicheRapide> {
  const user = await exigerSaisie(TIERS);
  const propre = (v: unknown, max: number) =>
    String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const nom = propre(entree.nom, 160);
  const type = entree.type as TypeTiers;
  if (!nom) return { ok: false, erreur: "Indiquez le nom de la fiche." };
  if (!TYPES.includes(type)) return { ok: false, erreur: "Type de fiche inconnu." };

  const cherche = normaliser(nom);
  const tous = await prisma.tiersCompta.findMany({
    select: { nom: true, type: true },
  });
  const existe = tous.find((t) => normaliser(t.nom) === cherche);
  if (existe) return { ok: true, nom: existe.nom, type: existe.type, existait: true };

  await prisma.tiersCompta.create({
    data: {
      nom,
      type,
      nif: propre(entree.nif, 40),
      stat: propre(entree.stat, 40),
    },
  });
  await journal("compta_tiers_cree", nom, user.nom, `${nom} (${type}), créée pendant une saisie.`);
  revalidatePath("/admin/comptabilite", "layout");
  return { ok: true, nom, type, existait: false };
}
