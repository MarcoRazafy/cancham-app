import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";

// Taux Ar/$CA de l'exercice en cours (sinon du dernier exercice ouvert), saisi dans Comptabilité › Réglages.
// Sans exercice, aucun équivalent n'est affiché.
export const tauxCadAffiche = cache(async (): Promise<number | null> => {
  const annee = new Date().getFullYear();
  const e =
    (await prisma.exerciceCompta.findFirst({
      where: { annee: { lte: annee } },
      orderBy: { annee: "desc" },
      select: { tauxCad: true },
    })) ??
    (await prisma.exerciceCompta.findFirst({
      orderBy: { annee: "asc" },
      select: { tauxCad: true },
    }));
  return e && e.tauxCad > 0 ? e.tauxCad : null;
});
