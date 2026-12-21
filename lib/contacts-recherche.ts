import "server-only";

import { prisma } from "@/lib/db";
import type { TextesContacts } from "@/lib/filtres-membres";

// Nom, e-mail, téléphone et fonction des contacts de chaque membre, pour que la recherche de la liste
// des membres retrouve une entreprise par l'adresse ou le numéro d'une personne.
export async function getTextesContacts(): Promise<TextesContacts> {
  const contacts = await prisma.user.findMany({
    where: { memberId: { not: null }, role: "membre" },
    select: {
      memberId: true,
      nom: true,
      email: true,
      tel: true,
      fonction: true,
    },
  });
  const textes: TextesContacts = {};
  for (const c of contacts) {
    if (!c.memberId) continue;
    textes[c.memberId] =
      `${textes[c.memberId] ?? ""} ${c.nom} ${c.email} ${c.tel ?? ""} ${c.fonction}`.trim();
  }
  return textes;
}
