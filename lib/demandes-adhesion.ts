import "server-only";

import { prisma } from "@/lib/db";
import { jourMadagascar } from "@/lib/format";

// Jour de réception de chaque demande d'adhésion, lu dans le journal : `adhesion` est remplacée au premier
// paiement. Sans entrée, le membre a été ajouté par l'équipe. La plus ancienne compte : une demande refusée
// puis remise à l'examen en écrit une seconde.
export async function getDatesDemande(
  memberIds: string[],
): Promise<Record<string, string>> {
  const depots = await prisma.auditLog.groupBy({
    by: ["entiteId"],
    where: {
      entite: "Member",
      entiteId: { in: memberIds },
      action: "candidature_deposee",
    },
    _min: { createdAt: true },
  });

  const dates: Record<string, string> = {};
  for (const d of depots) {
    if (d._min.createdAt) dates[d.entiteId] = jourMadagascar(d._min.createdAt);
  }
  return dates;
}
