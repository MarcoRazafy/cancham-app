import "server-only";

import { courrielBillet } from "@/lib/billet-courriel";
import { destinatairesBillets, PLACES_PRISES } from "@/lib/billets-evenement";
import { estCodeInscription, rangCode } from "@/lib/codes-accueil";
import { after } from "next/server";
import { plageHoraire } from "@/lib/agenda";
import { envoyerCourriel, urlPublique } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { toISODate } from "@/lib/enums";
import { fmtDate } from "@/lib/format";
import { poserTags } from "@/lib/poser-tags";
import { notifierEquipe, notifierMembre } from "@/lib/push";

export type EvenementCourriel = {
  id: string;
  titre: string;
  date: Date;
  debut: string | null;
  fin: string | null;
  lieu: string;
};

export function quandEvenement(e: EvenementCourriel): string {
  return [fmtDate(toISODate(e.date)), plageHoraire(e.debut, e.fin)]
    .filter(Boolean)
    .join(" · ");
}

export const lignesDe = (code: string) => ({
  OR: [{ code }, { code: { startsWith: `${code}-` } }],
});

export function envoyerBillets(
  e: EvenementCourriel,
  participants: { nom: string; code: string }[],
  email: string,
  lien?: string,
): void {
  after(async () =>
    envoyerCourriel(
      await courrielBillet(email, {
        evenementId: e.id,
        evenement: e.titre,
        quand: quandEvenement(e),
        lieu: e.lieu,
        participants,
        lien,
      }),
    ),
  );
}

// Billets d'une inscription publique : tous les QR codes à l'acheteur (avec le lien de la page
// des billets), et à chaque personne qui a donné sa propre adresse, le sien seulement.
export function envoyerBilletsInscription(
  e: EvenementCourriel,
  lignes: { nom: string; code: string; email: string }[],
  acheteur: string,
  lien: string,
): void {
  if (!acheteur.includes("@")) return;
  const tries = [...lignes].sort((a, b) => rangCode(a.code) - rangCode(b.code));
  for (const envoi of destinatairesBillets(tries, acheteur)) {
    envoyerBillets(
      e,
      envoi.lignes.map(({ nom, code }) => ({ nom, code })),
      envoi.email,
      envoi.email === acheteur.toLowerCase() ? lien : undefined,
    );
  }
}

export async function delivrerBillets(
  factureId: string,
  acteur: string,
): Promise<boolean> {
  const f = await prisma.invoice.findUnique({
    where: { id: factureId },
    select: { numero: true, eventId: true, memberId: true, event: true },
  });
  if (!f?.eventId || !f.memberId || !f.event) return false;
  const { eventId, memberId, event } = f;

  const inscription = await prisma.registration.findUnique({
    where: { eventId_memberId: { eventId, memberId } },
    select: { code: true },
  });
  if (!inscription) return false;

  const lignes = await prisma.attendee.findMany({
    where: { eventId, statut: "a_valider", ...lignesDe(inscription.code) },
    orderBy: { createdAt: "asc" },
    select: { id: true, nom: true, code: true, email: true, entreprise: true },
  });
  if (!lignes.length) return false;
  const n = lignes.length;

  await prisma.$transaction([
    prisma.attendee.updateMany({
      where: { id: { in: lignes.map((l) => l.id) } },
      data: { statut: "confirme" },
    }),
    prisma.auditLog.create({
      data: {
        action: "inscription_validee",
        entite: "Event",
        entiteId: eventId,
        acteur,
        detail: `« ${event.titre} » · ${lignes[0].entreprise} · ${n} personne${n > 1 ? "s" : ""} · facture ${f.numero} réglée · billets envoyés.`,
      },
    }),
  ]);

  const email = lignes[0].email;
  const participants = lignes.flatMap((l) =>
    l.code ? [{ nom: l.nom, code: l.code }] : [],
  );
  const page = `/membre/evenements/${eventId}`;
  // L'entreprise, désormais inscrite, reçoit les tags de l'événement
  await poserTags([memberId], event.etiquettes);
  if (participants.length && email.includes("@")) {
    envoyerBillets(event, participants, email, await urlPublique(page));
  }
  after(() =>
    notifierMembre(memberId, {
      titre: `Vos billets : ${event.titre}`,
      corps: `Règlement reçu · ${n} participant${n > 1 ? "s" : ""} · billets envoyés à ${email}`,
      url: page,
    }),
  );
  // L'équipe n'apprend une inscription payante qu'une fois réglée
  after(() =>
    notifierEquipe({
      titre: `Inscription réglée : ${event.titre}`,
      corps: `${lignes[0].entreprise} · ${n} participant${n > 1 ? "s" : ""} · facture ${f.numero}`,
      url: `/admin/evenements/${eventId}`,
    }),
  );
  return true;
}

// Juste avant d'ouvrir un paiement : une inscription non réglée n'occupe pas de place,
// on vérifie donc qu'il en reste pour elle dans l'événement et dans son billet.
export async function placesManquantes(
  eventId: string,
  lignes: { billetId: string | null }[],
): Promise<string | null> {
  const e = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      cap: true,
      _count: PLACES_PRISES,
      billets: {
        select: { id: true, nom: true, places: true, _count: PLACES_PRISES },
      },
    },
  });
  if (!e) return "Événement introuvable.";
  const reste = e.cap - e._count.participants;
  if (lignes.length > reste) {
    return reste > 0
      ? `Il ne reste que ${reste} place${reste > 1 ? "s" : ""} pour cet événement : le paiement n’a pas été ouvert.`
      : "L’événement est complet : le paiement n’a pas été ouvert.";
  }
  for (const b of e.billets) {
    const n = lignes.filter((l) => l.billetId === b.id).length;
    if (n && b.places !== null && b._count.participants + n > b.places) {
      return `Le billet « ${b.nom} » est complet : le paiement n’a pas été ouvert.`;
    }
  }
  return null;
}

export async function delivrerBilletsPublics(
  eventId: string,
  code: string,
  acteur: string,
  moyen = "en ligne",
): Promise<boolean> {
  if (!estCodeInscription(code)) return false;
  const [event, lignes] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId } }),
    prisma.attendee.findMany({
      where: { eventId, statut: "a_valider", ...lignesDe(code) },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        nom: true,
        code: true,
        email: true,
        entreprise: true,
      },
    }),
  ]);
  if (!event || !lignes.length) return false;
  const n = lignes.length;

  await prisma.$transaction([
    prisma.attendee.updateMany({
      where: { id: { in: lignes.map((l) => l.id) } },
      data: { statut: "confirme" },
    }),
    prisma.auditLog.create({
      data: {
        action: "inscription_validee",
        entite: "Event",
        entiteId: eventId,
        acteur,
        detail: `« ${event.titre} » · ${lignes[0].entreprise} · ${n} personne${n > 1 ? "s" : ""} · inscription publique réglée ${moyen} · billets envoyés.`,
      },
    }),
  ]);

  // L'acheteur porte le code de base ; les autres personnes du billet, -2, -3…
  const email = (lignes.find((l) => l.code === code) ?? lignes[0]).email;
  const participants = lignes.flatMap((l) =>
    l.code ? [{ nom: l.nom, code: l.code, email: l.email }] : [],
  );
  if (participants.length) {
    envoyerBilletsInscription(
      event,
      participants,
      email,
      await urlPublique(
        `/evenements/${eventId}/billet?${new URLSearchParams({ code })}`,
      ),
    );
  }
  after(() =>
    notifierEquipe({
      titre: `Inscription publique réglée : ${event.titre}`,
      corps: `${lignes[0].entreprise} · ${n} personne${n > 1 ? "s" : ""} · réglé ${moyen}`,
      url: `/admin/evenements/${eventId}`,
    }),
  );
  return true;
}
