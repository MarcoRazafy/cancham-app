"use server";

// Saisie et suivi des opérations de trésorerie (page Comptabilité ›
// Opérations) : recettes, dépenses, virements internes, pièces, validation,
// questions au comptable, reclassements, contre-passations, rapprochements.

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { estComptable, peutValider } from "@/lib/compta/acces";
import {
  bloquantsValidation,
  CATEGORIE_VIREMENT,
  categorie,
  MESSAGE_PIECE_EXIGEE,
  categorieDuCompte,
  COMPTE_VIREMENT,
  concordant,
  problemes,
  soldeAu,
} from "@/lib/compta/calculs";
import {
  chargerEtat,
  dateDe,
  jourDe,
  moisVerrouille,
  nouvelleRef,
  SELECT_OPERATION,
  versOperation,
} from "@/lib/compta/donnees";
import { fmtCompta, fmtMois, lireNombre, normaliser } from "@/lib/compta/format";
import {
  exigerComptable,
  exigerSaisie,
  exigerValidation,
  type UserCompta,
} from "@/lib/compta/garde";
import { retourSur } from "@/lib/compta/liens";
import {
  PieceComptaRefusee,
  recevoirPieceCompta,
  supprimerPieceCompta,
  type PieceComptaRecue,
} from "@/lib/compta/pieces";
import type { Operation, SensOp, TypeTiers } from "@/lib/compta/types";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { aujourdhuiISO, jourSaisi } from "@/lib/format";

const CHEMIN = "/admin/comptabilite/operations";
const MONTANT_MAX = 1e12;

const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const arrondi = (n: number) => Math.round(n * 100) / 100;

function retours(fd: FormData): { ok: string; ko: string } {
  const ok = retourSur(fd.get("retour"), CHEMIN);
  const ko = retourSur(fd.get("retourErreur") || fd.get("retour"), CHEMIN);
  return { ok, ko };
}

function termine(retour: string, message: string): never {
  revalidatePath("/admin/comptabilite", "layout");
  redirectWithFlash(retour, message);
}

async function journal(
  action: string,
  entiteId: string,
  acteur: string,
  detail: string,
  entite = "OperationCompta",
) {
  await prisma.auditLog.create({
    data: { action, entite, entiteId, acteur, detail },
  });
}

const fichierRecu = (v: FormDataEntryValue | null) =>
  v instanceof File && v.size > 0;

async function recevoir(
  fd: FormData,
  ko: string,
): Promise<PieceComptaRecue | null> {
  try {
    return await recevoirPieceCompta(fd.get("piece"));
  } catch (e) {
    if (e instanceof PieceComptaRefusee) redirectWithErreur(ko, e.message);
    throw e;
  }
}

/** Supprime le fichier s’il n’est plus attaché à aucune opération */
async function oublierPiece(fichier: string | null | undefined) {
  if (!fichier) return;
  const n = await prisma.operationCompta.count({
    where: { pieceFichier: fichier },
  });
  if (n === 0) await supprimerPieceCompta(fichier);
}

const messageVerrou = (jour: string) =>
  `Le mois de ${fmtMois(jour.slice(0, 7))} a été remis au comptable et ne peut plus être modifié. Choisissez une autre date ou demandez au comptable de rouvrir le mois.`;

/** Date saisie, exercice ouvert, mois non verrouillé */
async function dateValide(
  brut: string,
  ko: string,
): Promise<{ jour: string; tauxCad: number }> {
  const jour = jourSaisi(brut);
  if (!jour) redirectWithErreur(ko, "Indiquez la date de l’opération.");
  const annee = Number(jour.slice(0, 4));
  const exercice = await prisma.exerciceCompta.findUnique({
    where: { annee },
    select: { tauxCad: true },
  });
  if (!exercice) {
    redirectWithErreur(
      ko,
      `L’exercice ${annee} n’est pas encore ouvert. Ouvrez-le dans Réglages ou choisissez une autre date.`,
    );
  }
  if (await moisVerrouille(prisma, jour)) redirectWithErreur(ko, messageVerrou(jour));
  return { jour, tauxCad: exercice.tauxCad };
}

async function trouverOperation(id: string, ko: string) {
  const op = id
    ? await prisma.operationCompta.findUnique({
        where: { id },
        select: SELECT_OPERATION,
      })
    : null;
  if (!op) redirectWithErreur(ko, "Opération introuvable.");
  return op;
}

/** Les deux côtés d’un virement, ou l’opération seule */
async function groupeDe(op: { id: string; virement: string | null }) {
  return op.virement
    ? prisma.operationCompta.findMany({
        where: { virement: op.virement },
        select: SELECT_OPERATION,
      })
    : prisma.operationCompta.findMany({
        where: { id: op.id },
        select: SELECT_OPERATION,
      });
}

/** Tiers retrouvé par son nom (accents et casse ignorés), créé s’il est nouveau */
async function tiersPourNom(
  nom: string,
  type: TypeTiers,
): Promise<string | null> {
  if (!nom) return null;
  const cherche = normaliser(nom);
  const tous = await prisma.tiersCompta.findMany({
    select: { id: true, nom: true },
  });
  const t = tous.find((x) => normaliser(x.nom) === cherche);
  if (t) return t.id;
  const cree = await prisma.tiersCompta.create({
    data: { nom: nom.slice(0, 160), type },
    select: { id: true },
  });
  return cree.id;
}

const listeBloquants = (op: Operation) =>
  bloquantsValidation(op)
    .map((p) => p.libelle.toLowerCase())
    .join(", ");

// ───────────── Recette et dépense ─────────────

interface Saisie {
  sens: SensOp;
  jour: string;
  tauxCad: number;
  tresorerie: { id: string; devise: "MGA" | "CAD"; compteFrais: string };
  cle: string;
  compte: string;
  montant: number;
  frais: number;
  tiersNom: string;
  tiersType: TypeTiers;
  activiteId: string | null;
  libelle: string;
  refExterne: string;
  question: string;
}

async function lireSaisie(
  fd: FormData,
  user: UserCompta,
  ko: string,
): Promise<Saisie> {
  const sens: SensOp = texte(fd, "sens") === "entree" ? "entree" : "sortie";
  const { jour, tauxCad } = await dateValide(texte(fd, "date"), ko);

  const tresorerie = await prisma.tresorerieCompta.findUnique({
    where: { id: texte(fd, "tresorerie") },
    select: { id: true, devise: true, compteFrais: true },
  });
  if (!tresorerie) redirectWithErreur(ko, "Choisissez le compte de trésorerie.");

  const montant = arrondi(lireNombre(fd.get("montant")));
  if (!(montant > 0) || montant > MONTANT_MAX)
    redirectWithErreur(ko, "Indiquez un montant supérieur à zéro.");
  const frais = arrondi(lireNombre(fd.get("frais")));
  if (frais < 0 || frais > MONTANT_MAX)
    redirectWithErreur(ko, "Les frais ne peuvent pas être négatifs.");

  const compte = texte(fd, "compte");
  if (compte) {
    const existe = await prisma.compteCompta.findUnique({
      where: { numero: compte },
      select: { numero: true },
    });
    if (!existe)
      redirectWithErreur(ko, `Le compte ${compte} n’existe pas dans le plan comptable.`);
  }

  // Catégorie déduite du compte : type de fiche et libellé par défaut
  const cle = compte ? categorieDuCompte(compte, sens) : "";
  const cat = cle ? categorie(cle) : undefined;

  const activiteId = texte(fd, "activite") || null;
  if (activiteId) {
    const a = await prisma.activiteCompta.findUnique({
      where: { id: activiteId },
      select: { id: true },
    });
    if (!a) redirectWithErreur(ko, "Activité introuvable.");
  }

  const tiersNom = texte(fd, "tiers").slice(0, 160);
  return {
    sens,
    jour,
    tauxCad,
    tresorerie,
    cle: cat?.cle ?? "",
    compte,
    montant,
    frais,
    tiersNom,
    tiersType: sens === "entree" ? (cat?.tiers ?? "membre") : "prestataire",
    activiteId,
    libelle: (texte(fd, "libelle") || cat?.libelle || "Opération").slice(0, 200),
    refExterne: texte(fd, "refExterne").slice(0, 120),
    question: texte(fd, "question").slice(0, 2000),
  };
}

/** Opération telle qu’elle serait enregistrée, pour les contrôles de validation */
function apercu(
  s: Saisie,
  piece: { nom: string; fichier: string | null } | null,
): Operation {
  return {
    id: "",
    ref: "",
    refExterne: s.refExterne,
    date: s.jour,
    tresorerie: s.tresorerie.id,
    sens: s.sens,
    compte: s.compte,
    categorie: s.cle,
    montant: s.montant,
    frais: s.frais,
    compteFrais: s.tresorerie.compteFrais,
    taux: s.tresorerie.devise === "CAD" ? s.tauxCad : 1,
    tiersId: s.tiersNom ? "tiers" : null,
    activiteId: s.activiteId,
    libelle: s.libelle,
    piece,
    question: s.question,
    reponse: "",
    questionTraitee: false,
    statut: "brouillon",
    virement: null,
    contrepartie: null,
    importee: false,
    origine: null,
  };
}

export async function creerOperation(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  if (texte(formData, "sens") === "virement")
    return creerVirement(formData, user, ok, ko);

  const s = await lireSaisie(formData, user, ko);
  if (s.refExterne && !fichierRecu(formData.get("piece")))
    redirectWithErreur(ko, MESSAGE_PIECE_EXIGEE);
  const valider = texte(formData, "statut") === "validee" && peutValider(user);
  if (valider) {
    const manque = listeBloquants(
      apercu(
        s,
        fichierRecu(formData.get("piece")) ? { nom: "x", fichier: "x" } : null,
      ),
    );
    if (manque)
      redirectWithErreur(
        ko,
        `Pour valider, il manque : ${manque}. Vous pouvez aussi enregistrer en brouillon.`,
      );
  }

  const tiersId = await tiersPourNom(s.tiersNom, s.tiersType);
  const piece = await recevoir(formData, ko);
  const annee = Number(s.jour.slice(0, 4));

  let cree: { id: string; ref: string };
  try {
    cree = await prisma.$transaction(async (tx) => {
      const ref = await nouvelleRef(tx, s.tresorerie.id, annee);
      return tx.operationCompta.create({
        data: {
          ref,
          refExterne: s.refExterne,
          date: dateDe(s.jour),
          tresorerieId: s.tresorerie.id,
          sens: s.sens,
          compte: s.compte,
          categorie: s.cle,
          montant: s.montant,
          frais: s.frais,
          compteFrais: s.tresorerie.compteFrais,
          taux: s.tresorerie.devise === "CAD" ? s.tauxCad : 1,
          tiersId,
          activiteId: s.activiteId,
          libelle: s.libelle,
          pieceNom: piece?.nom ?? null,
          pieceFichier: piece?.fichier ?? null,
          question: s.question,
          statut: valider ? "validee" : "brouillon",
          creePar: user.nom,
        },
        select: { id: true, ref: true },
      });
    });
  } catch (e) {
    await supprimerPieceCompta(piece?.fichier);
    throw e;
  }

  await journal(
    valider ? "operation_validee" : "operation_saisie",
    cree.ref,
    user.nom,
    `${s.sens === "entree" ? "Recette" : "Dépense"} ${fmtCompta(s.montant, s.tresorerie.devise)} · ${s.libelle}${valider ? " · validée à la saisie" : ""}.`,
  );
  termine(
    ok,
    `${cree.ref} ${valider ? "enregistrée et validée" : "enregistrée en brouillon"}`,
  );
}

// ───────────── Virement interne ─────────────

async function creerVirement(
  fd: FormData,
  user: UserCompta,
  ok: string,
  ko: string,
) {
  const { jour, tauxCad } = await dateValide(texte(fd, "date"), ko);
  const [depuis, vers] = await Promise.all([
    prisma.tresorerieCompta.findUnique({ where: { id: texte(fd, "tresorerie") } }),
    prisma.tresorerieCompta.findUnique({ where: { id: texte(fd, "vers") } }),
  ]);
  if (!depuis || !vers)
    redirectWithErreur(ko, "Choisissez les deux comptes du virement.");
  if (depuis.id === vers.id)
    redirectWithErreur(ko, "Choisissez deux comptes différents.");

  const montant = arrondi(lireNombre(fd.get("montant")));
  if (!(montant > 0) || montant > MONTANT_MAX)
    redirectWithErreur(ko, "Indiquez un montant supérieur à zéro.");
  const frais = arrondi(lireNombre(fd.get("frais")));
  if (frais < 0 || frais > MONTANT_MAX)
    redirectWithErreur(ko, "Les frais ne peuvent pas être négatifs.");

  const tauxDe = (devise: string) => (devise === "CAD" ? tauxCad : 1);
  let recu = montant;
  if (depuis.devise !== vers.devise) {
    const saisi = arrondi(lireNombre(fd.get("montantRecu")));
    recu =
      saisi > 0
        ? saisi
        : arrondi(
            depuis.devise === "CAD" ? montant * tauxCad : montant / tauxCad,
          );
  }

  const valider = texte(fd, "statut") === "validee" && peutValider(user);
  const refExterne = texte(fd, "refExterne").slice(0, 120);
  if (refExterne && !fichierRecu(fd.get("piece")))
    redirectWithErreur(ko, MESSAGE_PIECE_EXIGEE);

  const piece = await recevoir(fd, ko);
  const libelle = (texte(fd, "libelle") || "Virement interne").slice(0, 200);
  const annee = Number(jour.slice(0, 4));
  const groupe = randomUUID();
  const commun = {
    date: dateDe(jour),
    compte: COMPTE_VIREMENT,
    categorie: CATEGORIE_VIREMENT,
    libelle,
    refExterne,
    pieceNom: piece?.nom ?? null,
    pieceFichier: piece?.fichier ?? null,
    statut: valider ? ("validee" as const) : ("brouillon" as const),
    virement: groupe,
    creePar: user.nom,
  };

  let refs: [string, string];
  try {
    refs = await prisma.$transaction(async (tx) => {
      const refA = await nouvelleRef(tx, depuis.id, annee);
      const refB = await nouvelleRef(tx, vers.id, annee);
      await tx.operationCompta.create({
        data: {
          ...commun,
          ref: refA,
          tresorerieId: depuis.id,
          sens: "sortie",
          montant,
          frais,
          compteFrais: depuis.compteFrais,
          taux: tauxDe(depuis.devise),
          contrepartie: vers.id,
        },
      });
      await tx.operationCompta.create({
        data: {
          ...commun,
          ref: refB,
          tresorerieId: vers.id,
          sens: "entree",
          montant: recu,
          compteFrais: vers.compteFrais,
          taux: tauxDe(vers.devise),
          contrepartie: depuis.id,
        },
      });
      return [refA, refB] as [string, string];
    });
  } catch (e) {
    await supprimerPieceCompta(piece?.fichier);
    throw e;
  }

  await journal(
    "virement_saisi",
    refs[0],
    user.nom,
    `Virement ${depuis.nom} → ${vers.nom} · ${fmtCompta(montant, depuis.devise)}${valider ? " · validé à la saisie" : ""}.`,
  );
  termine(ok, `Virement enregistré : ${refs[0]} et ${refs[1]}`);
}

// ───────────── Modification et suppression ─────────────

export async function modifierOperation(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);

  if (op.virement)
    redirectWithErreur(
      ko,
      "Un virement ne peut pas être modifié. Supprimez le brouillon et saisissez-le à nouveau.",
    );
  if (op.statut === "validee" && !estComptable(user))
    redirectWithErreur(
      ko,
      "Cette opération est validée. Seul le profil Comptable peut la modifier.",
    );
  if (await moisVerrouille(prisma, jourDe(op.date)))
    redirectWithErreur(ko, messageVerrou(jourDe(op.date)));

  const s = await lireSaisie(formData, user, ko);
  const retirer = texte(formData, "retirerPiece") === "1";
  const nouvelle = fichierRecu(formData.get("piece"));
  const pieceApres =
    nouvelle
      ? { nom: "x", fichier: "x" }
      : retirer || !op.pieceNom
        ? null
        : { nom: op.pieceNom, fichier: op.pieceFichier };
  if (s.refExterne && !pieceApres && !op.importee)
    redirectWithErreur(ko, MESSAGE_PIECE_EXIGEE);

  const demande = texte(formData, "statut");
  const statut =
    demande === "validee" && peutValider(user)
      ? "validee"
      : demande === "garder"
        ? op.statut
        : "brouillon";
  if (statut === "validee") {
    const manque = listeBloquants({
      ...apercu(s, pieceApres),
      importee: op.importee,
    });
    if (manque)
      redirectWithErreur(
        ko,
        `Pour valider, il manque : ${manque}. Vous pouvez aussi enregistrer en brouillon.`,
      );
  }

  const tiersId = await tiersPourNom(s.tiersNom, s.tiersType);
  const piece = await recevoir(formData, ko);
  const annee = Number(s.jour.slice(0, 4));
  const ancienneAnnee = op.date.getUTCFullYear();
  const changeNumero =
    s.tresorerie.id !== op.tresorerieId || annee !== ancienneAnnee;

  let ref: string;
  try {
    ref = await prisma.$transaction(async (tx) => {
      const nouvelleReference = changeNumero
        ? await nouvelleRef(tx, s.tresorerie.id, annee)
        : op.ref;
      await tx.operationCompta.update({
        where: { id: op.id },
        data: {
          ref: nouvelleReference,
          refExterne: s.refExterne,
          date: dateDe(s.jour),
          tresorerieId: s.tresorerie.id,
          sens: s.sens,
          compte: s.compte,
          // Même compte : la catégorie d’origine est gardée
          categorie: s.compte === op.compte && op.categorie ? op.categorie : s.cle,
          montant: s.montant,
          frais: s.frais,
          compteFrais: s.tresorerie.compteFrais,
          taux: s.tresorerie.devise === "CAD" ? s.tauxCad : 1,
          tiersId,
          activiteId: s.activiteId,
          libelle: s.libelle,
          ...(piece
            ? { pieceNom: piece.nom, pieceFichier: piece.fichier }
            : retirer
              ? { pieceNom: null, pieceFichier: null }
              : {}),
          question: s.question,
          ...(s.question !== op.question
            ? { questionTraitee: false, reponse: "" }
            : {}),
          statut,
        },
      });
      return nouvelleReference;
    });
  } catch (e) {
    await supprimerPieceCompta(piece?.fichier);
    throw e;
  }
  if (piece || retirer) await oublierPiece(op.pieceFichier);

  await journal(
    "operation_modifiee",
    ref,
    user.nom,
    `${s.libelle} · ${fmtCompta(s.montant, s.tresorerie.devise)}${ref !== op.ref ? ` · ancien numéro ${op.ref}` : ""}${statut === "validee" && op.statut !== "validee" ? " · validée" : ""}.`,
  );
  termine(
    ok,
    `${ref} ${statut === "validee" && op.statut !== "validee" ? "enregistrée et validée" : "enregistrée"}`,
  );
}

export async function supprimerOperation(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  const groupe = await groupeDe(op);

  for (const o of groupe) {
    if (o.statut !== "brouillon")
      redirectWithErreur(
        ko,
        "Seuls les brouillons peuvent être supprimés. Pour annuler une opération validée, le profil Comptable la contre-passe.",
      );
    if (await moisVerrouille(prisma, jourDe(o.date)))
      redirectWithErreur(ko, messageVerrou(jourDe(o.date)));
  }

  await prisma.operationCompta.deleteMany({
    where: { id: { in: groupe.map((o) => o.id) } },
  });
  for (const f of new Set(groupe.map((o) => o.pieceFichier))) await oublierPiece(f);

  const refs = groupe.map((o) => o.ref).join(" et ");
  await journal(
    "operation_supprimee",
    op.ref,
    user.nom,
    `${refs} · ${op.libelle} · brouillon supprimé.`,
  );
  termine(
    ok,
    groupe.length > 1 ? `Virement ${refs} supprimé` : `Brouillon ${op.ref} supprimé`,
  );
}

// ───────────── Validation ─────────────

export async function validerOperation(formData: FormData) {
  const user = await exigerValidation(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  const groupe = (await groupeDe(op)).filter((o) => o.statut === "brouillon");
  if (!groupe.length) redirectWithFlash(ok, `${op.ref} est déjà validée`);

  for (const o of groupe) {
    if (await moisVerrouille(prisma, jourDe(o.date)))
      redirectWithErreur(ko, messageVerrou(jourDe(o.date)));
    const manque = listeBloquants(versOperation(o));
    if (manque)
      redirectWithErreur(ko, `${o.ref} : il manque ${manque}.`);
  }

  await prisma.operationCompta.updateMany({
    where: { id: { in: groupe.map((o) => o.id) } },
    data: { statut: "validee" },
  });
  const refs = groupe.map((o) => o.ref).join(" et ");
  await journal("operation_validee", op.ref, user.nom, `${refs} validée(s).`);
  termine(ok, `${refs} validée${groupe.length > 1 ? "s" : ""}`);
}

/** « Valider les opérations complètes » : brouillons dont seule la validation manque */
export async function validerCompletes(formData: FormData) {
  const user = await exigerValidation(CHEMIN);
  const { ok } = retours(formData);
  const ids = texte(formData, "ids")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 5000);
  if (!ids.length) redirectWithFlash(ok, "Aucune opération à valider");

  const [ops, clos] = await Promise.all([
    prisma.operationCompta.findMany({
      where: { id: { in: ids }, statut: "brouillon" },
      select: SELECT_OPERATION,
    }),
    prisma.clotureCompta.findMany({ select: { mois: true } }),
  ]);
  const verrous = new Set(clos.map((c) => c.mois));
  const prets = ops
    .map(versOperation)
    .filter(
      (o) => problemes(o).length === 1 && !verrous.has(o.date.slice(0, 7)),
    );
  if (!prets.length) redirectWithFlash(ok, "Aucune opération complète à valider");

  await prisma.operationCompta.updateMany({
    where: { id: { in: prets.map((o) => o.id) }, statut: "brouillon" },
    data: { statut: "validee" },
  });
  await journal(
    "operations_validees",
    prets[0].ref,
    user.nom,
    `${prets.length} opération(s) complète(s) validée(s) : ${prets
      .slice(0, 30)
      .map((o) => o.ref)
      .join(", ")}${prets.length > 30 ? "…" : ""}.`,
  );
  termine(
    ok,
    `${prets.length} opération${prets.length > 1 ? "s" : ""} validée${prets.length > 1 ? "s" : ""}`,
  );
}

// ───────────── Questions au comptable ─────────────

export async function poserQuestion(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  const question = texte(formData, "question").slice(0, 2000);
  if (!question) redirectWithErreur(ko, "Écrivez la question au comptable.");

  await prisma.operationCompta.update({
    where: { id: op.id },
    data: { question, questionTraitee: false, reponse: "" },
  });
  await journal("question_posee", op.ref, user.nom, question);
  termine(ok, `Question posée sur ${op.ref}`);
}

export async function repondreQuestion(formData: FormData) {
  const user = await exigerComptable(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  if (!op.question) redirectWithErreur(ko, "Aucune question sur cette opération.");
  const reponse = texte(formData, "reponse").slice(0, 2000);
  if (!reponse) redirectWithErreur(ko, "Écrivez la réponse.");

  await prisma.operationCompta.update({
    where: { id: op.id },
    data: { reponse, questionTraitee: true },
  });
  await journal("question_repondue", op.ref, user.nom, reponse);
  termine(ok, `Réponse enregistrée sur ${op.ref}`);
}

// ───────────── Corrections du comptable ─────────────

/** Change l’activité et, hors virement, le compte PCG, même sur une opération validée */
export async function reclasserOperation(formData: FormData) {
  const user = await exigerComptable(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  if (await moisVerrouille(prisma, jourDe(op.date)))
    redirectWithErreur(ko, messageVerrou(jourDe(op.date)));

  const activiteId = texte(formData, "activite") || null;
  if (activiteId) {
    const a = await prisma.activiteCompta.findUnique({
      where: { id: activiteId },
      select: { id: true },
    });
    if (!a) redirectWithErreur(ko, "Activité introuvable.");
  }
  let compte = op.compte;
  let cat = op.categorie;
  const demande = texte(formData, "compte");
  if (!op.virement && demande && demande !== op.compte) {
    const existe = await prisma.compteCompta.findUnique({
      where: { numero: demande },
      select: { numero: true },
    });
    if (!existe)
      redirectWithErreur(ko, `Le compte ${demande} n’existe pas dans le plan comptable.`);
    compte = demande;
    cat = categorieDuCompte(demande, op.sens);
  }
  if (compte === op.compte && activiteId === op.activiteId)
    redirectWithFlash(ok, `${op.ref} : rien à corriger`);

  await prisma.operationCompta.update({
    where: { id: op.id },
    data: { compte, categorie: cat, activiteId },
  });
  await journal(
    "operation_reclassee",
    op.ref,
    user.nom,
    `${compte !== op.compte ? `Compte ${op.compte || "à affecter"} → ${compte}. ` : ""}${activiteId !== op.activiteId ? "Activité corrigée." : ""}`.trim(),
  );
  termine(ok, `Correction enregistrée sur ${op.ref}`);
}

/** Annule une opération validée par une écriture inverse, elle-même validée */
export async function contrePasserOperation(formData: FormData) {
  const user = await exigerComptable(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  if (op.statut !== "validee")
    redirectWithErreur(ko, "La contre-passation sert aux opérations validées. Un brouillon se supprime simplement.");
  if (op.virement)
    redirectWithErreur(ko, "Pour annuler un virement validé, saisissez un virement en sens inverse.");
  const origine = `contrepassation:${op.id}`;
  const deja = await prisma.operationCompta.findUnique({
    where: { origine },
    select: { ref: true },
  });
  if (deja) redirectWithErreur(ko, `${op.ref} est déjà contre-passée par ${deja.ref}.`);

  const jourOp = jourDe(op.date);
  const aujourdhui = aujourdhuiISO();
  const { jour } = await dateValide(aujourdhui > jourOp ? aujourdhui : jourOp, ko);
  const annee = Number(jour.slice(0, 4));

  const ref = await prisma.$transaction(async (tx) => {
    const r = await nouvelleRef(tx, op.tresorerieId, annee);
    await tx.operationCompta.create({
      data: {
        ref: r,
        refExterne: op.ref,
        date: dateDe(jour),
        tresorerieId: op.tresorerieId,
        sens: op.sens === "entree" ? "sortie" : "entree",
        compte: op.compte,
        categorie: op.categorie,
        montant: op.montant,
        frais: 0,
        compteFrais: op.compteFrais,
        taux: op.taux,
        tiersId: op.tiersId,
        activiteId: op.activiteId,
        libelle: `Contre-passation de ${op.ref} : ${op.libelle}`.slice(0, 200),
        pieceNom: `Contre-passation de ${op.ref}`,
        statut: "validee",
        origine,
        creePar: user.nom,
      },
    });
    return r;
  });
  await journal(
    "operation_contre_passee",
    op.ref,
    user.nom,
    `Écriture inverse ${ref} du ${jour}.`,
  );
  termine(ok, `Écriture inverse ${ref} créée`);
}

// ───────────── Pièces justificatives ─────────────

export async function joindrePiece(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  if (await moisVerrouille(prisma, jourDe(op.date)))
    redirectWithErreur(ko, messageVerrou(jourDe(op.date)));
  if (op.pieceFichier && op.statut === "validee" && !estComptable(user))
    redirectWithErreur(
      ko,
      "Cette opération est validée. Seul le profil Comptable peut remplacer sa pièce.",
    );
  if (!fichierRecu(formData.get("piece")))
    redirectWithErreur(ko, "Choisissez la photo ou le PDF de la pièce.");

  const piece = await recevoir(formData, ko);
  if (!piece) redirectWithErreur(ko, "Choisissez la photo ou le PDF de la pièce.");
  const groupe = await groupeDe(op);
  const cibles = groupe.filter(
    (o) => o.id === op.id || !o.pieceFichier || o.pieceFichier === op.pieceFichier,
  );
  await prisma.operationCompta.updateMany({
    where: { id: { in: cibles.map((o) => o.id) } },
    data: { pieceNom: piece.nom, pieceFichier: piece.fichier },
  });
  for (const f of new Set(cibles.map((o) => o.pieceFichier))) await oublierPiece(f);

  await journal("piece_jointe", op.ref, user.nom, piece.nom);
  termine(ok, `Pièce jointe à ${op.ref}`);
}

export async function retirerPiece(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const op = await trouverOperation(texte(formData, "id"), ko);
  if (!op.pieceNom) redirectWithFlash(ok, `${op.ref} n’a pas de pièce`);
  if (await moisVerrouille(prisma, jourDe(op.date)))
    redirectWithErreur(ko, messageVerrou(jourDe(op.date)));
  if (op.statut === "validee" && !estComptable(user))
    redirectWithErreur(
      ko,
      "Cette opération est validée. Seul le profil Comptable peut retirer sa pièce.",
    );
  if (op.refExterne.trim() && !op.importee)
    redirectWithErreur(
      ko,
      "Cette opération a une référence externe : sa pièce peut être remplacée, mais pas retirée.",
    );

  const groupe = await groupeDe(op);
  const cibles = groupe.filter(
    (o) => o.id === op.id || (op.pieceFichier && o.pieceFichier === op.pieceFichier),
  );
  await prisma.operationCompta.updateMany({
    where: { id: { in: cibles.map((o) => o.id) } },
    data: { pieceNom: null, pieceFichier: null },
  });
  await oublierPiece(op.pieceFichier);

  await journal("piece_retiree", op.ref, user.nom, op.pieceNom ?? "");
  termine(ok, `Pièce retirée de ${op.ref}`);
}

// ───────────── Rapprochements ─────────────

/** Solde réel constaté (relevé, MVola, comptage de caisse) à une date */
export async function enregistrerRapprochement(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const t = await prisma.tresorerieCompta.findUnique({
    where: { id: texte(formData, "tresorerie") },
  });
  if (!t) redirectWithErreur(ko, "Choisissez le compte de trésorerie.");
  const jour = jourSaisi(texte(formData, "date"));
  if (!jour) redirectWithErreur(ko, "Indiquez la date du solde réel.");
  const annee = Number(jour.slice(0, 4));
  const exercice = await prisma.exerciceCompta.findUnique({
    where: { annee },
    select: { annee: true },
  });
  if (!exercice)
    redirectWithErreur(ko, `L’exercice ${annee} n’est pas encore ouvert (voir Réglages).`);
  if (await moisVerrouille(prisma, jour)) redirectWithErreur(ko, messageVerrou(jour));
  if (!texte(formData, "soldeReel"))
    redirectWithErreur(ko, "Indiquez le solde réel constaté.");
  const soldeReel = arrondi(lireNombre(formData.get("soldeReel")));
  if (Math.abs(soldeReel) > MONTANT_MAX)
    redirectWithErreur(ko, "Solde réel invalide.");

  await prisma.rapprochementCompta.create({
    data: {
      tresorerieId: t.id,
      date: dateDe(jour),
      soldeReel,
      creePar: user.nom,
    },
  });
  const etat = await chargerEtat(annee);
  const ecart = soldeReel - soldeAu(etat, t.id, jour);
  await journal(
    "rapprochement_saisi",
    t.id,
    user.nom,
    `${t.nom} au ${jour} : solde réel ${fmtCompta(soldeReel, t.devise)}, écart ${fmtCompta(ecart, t.devise)}.`,
    "RapprochementCompta",
  );
  termine(
    ok,
    concordant(ecart)
      ? `${t.nom} : solde concordant`
      : `${t.nom} : écart de ${fmtCompta(ecart, t.devise)} à expliquer`,
  );
}

export async function supprimerRapprochement(formData: FormData) {
  const user = await exigerSaisie(CHEMIN);
  const { ok, ko } = retours(formData);
  const r = await prisma.rapprochementCompta.findUnique({
    where: { id: texte(formData, "id") },
    include: { tresorerie: { select: { nom: true } } },
  });
  if (!r) redirectWithErreur(ko, "Rapprochement introuvable.");
  if (await moisVerrouille(prisma, jourDe(r.date)))
    redirectWithErreur(ko, messageVerrou(jourDe(r.date)));
  await prisma.rapprochementCompta.delete({ where: { id: r.id } });
  await journal(
    "rapprochement_supprime",
    r.tresorerieId,
    user.nom,
    `${r.tresorerie.nom} au ${jourDe(r.date)}.`,
    "RapprochementCompta",
  );
  termine(ok, "Rapprochement supprimé");
}
