import "server-only";

import { prisma } from "@/lib/db";

export type EtatAcces = "actif" | "invite" | "a_envoyer" | "sans_contact";

export interface AccesMembre {
  etat: EtatAcces;
  contact: { id: string; nom: string; email: string } | null;
  /** Date du dernier lien envoyé et non utilisé (valide, ou périmé : voir lienExpire) */
  inviteLe: string | null;
  /** Le dernier lien envoyé n'a pas été utilisé à temps : il faut en renvoyer un */
  lienExpire: boolean;
}

// Dernière invitation d'un contact sans mot de passe : envoyée le, et toujours valide ou non
export function etatInvitation(
  jeton: { createdAt: Date; expire: Date } | undefined,
  maintenant = new Date(),
): { inviteLe: string | null; lienExpire: boolean } {
  if (!jeton) return { inviteLe: null, lienExpire: false };
  return {
    inviteLe: jeton.createdAt.toISOString().slice(0, 10),
    lienExpire: jeton.expire <= maintenant,
  };
}

export async function getAccesMembres(
  memberIds: string[],
): Promise<Record<string, AccesMembre>> {
  const contacts = await prisma.user.findMany({
    where: { memberId: { in: memberIds }, role: "membre" },
    orderBy: [{ contactPrincipal: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      nom: true,
      email: true,
      memberId: true,
      motDePasse: true,
      jetons: {
        where: { usage: "invitation", utiliseLe: null },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true, expire: true },
      },
    },
  });

  const acces: Record<string, AccesMembre> = {};
  for (const id of memberIds) {
    acces[id] = {
      etat: "sans_contact",
      contact: null,
      inviteLe: null,
      lienExpire: false,
    };
  }
  for (const c of contacts) {
    if (!c.memberId || acces[c.memberId].contact) continue;
    const invitation = etatInvitation(c.jetons[0]);
    acces[c.memberId] = {
      // Un lien périmé n'est plus « envoyé » : à renvoyer, mais la date reste visible
      etat: c.motDePasse
        ? "actif"
        : invitation.inviteLe && !invitation.lienExpire
          ? "invite"
          : "a_envoyer",
      contact: { id: c.id, nom: c.nom, email: c.email },
      inviteLe: c.motDePasse ? null : invitation.inviteLe,
      lienExpire: !c.motDePasse && invitation.lienExpire,
    };
  }
  return acces;
}

export async function getAccesMembre(memberId: string): Promise<AccesMembre> {
  return (await getAccesMembres([memberId]))[memberId];
}
