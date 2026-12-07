import "server-only";

// Pièces justificatives des opérations : factures, reçus, relevés.
// Stockage privé (jamais servi en statique), lu par /api/compta/pieces/[id]
// pour les seules personnes qui ont un profil comptable.

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PLAFOND_FICHIER } from "@/lib/plafonds";
import { dossierStockage } from "@/lib/stockage";

export const RACINE_PIECES_COMPTA = dossierStockage("compta");

export class PieceComptaRefusee extends Error {}

export interface PieceComptaRecue {
  nom: string;
  fichier: string;
}

const NOM_VALIDE = /^[0-9a-f-]{36}\.(jpg|png|pdf)$/;

/** Image (compressée, lisible à l’écran) ou PDF (gardé tel quel) */
export async function recevoirPieceCompta(
  entree: FormDataEntryValue | null,
): Promise<PieceComptaRecue | null> {
  if (!(entree instanceof File) || entree.size === 0) return null;
  const image = entree.type.startsWith("image/");
  const pdf = entree.type === "application/pdf";
  if (!image && !pdf) {
    throw new PieceComptaRefusee(
      `« ${entree.name} » : seules les images (photo, scan) et les PDF sont acceptés.`,
    );
  }
  if (entree.size > PLAFOND_FICHIER) {
    const mo = Math.round(PLAFOND_FICHIER / 1024 / 1024);
    throw new PieceComptaRefusee(`« ${entree.name} » dépasse ${mo} Mo.`);
  }
  const octets = Buffer.from(await entree.arrayBuffer());
  await mkdir(RACINE_PIECES_COMPTA, { recursive: true });
  const id = randomUUID();

  if (pdf) {
    if (octets.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw new PieceComptaRefusee(
        `« ${entree.name} » n’est pas un PDF valide.`,
      );
    }
    const fichier = `${id}.pdf`;
    await writeFile(
      path.join(/*turbopackIgnore: true*/ RACINE_PIECES_COMPTA, fichier),
      octets,
    );
    return { nom: entree.name, fichier };
  }

  let sortie: Buffer;
  try {
    sortie = await sharp(octets)
      .rotate()
      .resize(2200, 2200, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new PieceComptaRefusee(
      `« ${entree.name} » n’est pas une image lisible.`,
    );
  }
  const fichier = `${id}.jpg`;
  await writeFile(
    path.join(/*turbopackIgnore: true*/ RACINE_PIECES_COMPTA, fichier),
    sortie,
  );
  return { nom: entree.name.replace(/\.[^.]+$/, "") + ".jpg", fichier };
}

export function cheminPieceCompta(fichier: string): string {
  if (!NOM_VALIDE.test(fichier)) throw new Error("Nom de pièce invalide.");
  return path.join(/*turbopackIgnore: true*/ RACINE_PIECES_COMPTA, fichier);
}

export function mimePieceCompta(fichier: string): string {
  return fichier.endsWith(".pdf")
    ? "application/pdf"
    : fichier.endsWith(".png")
      ? "image/png"
      : "image/jpeg";
}

export async function lirePieceCompta(fichier: string): Promise<Buffer | null> {
  try {
    return await readFile(cheminPieceCompta(fichier));
  } catch {
    return null;
  }
}

export async function supprimerPieceCompta(
  fichier: string | null | undefined,
): Promise<void> {
  if (!fichier || !NOM_VALIDE.test(fichier)) return;
  await rm(cheminPieceCompta(fichier), { force: true });
}

/** Nom de la pièce dans un dossier remis au comptable : BQ-2026-0012.pdf */
export function nomPieceDossier(ref: string, fichier: string): string {
  return `${ref}.${fichier.split(".").pop()}`;
}
