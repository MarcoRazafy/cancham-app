import "server-only";

import { prisma } from "@/lib/db";
import { aujourdhuiISO, jourBase, jourMadagascar } from "@/lib/format";
import { moisGlissants, sommeParMois, type Mois } from "@/lib/tendances";

export type Tendances = {
  /** Les six derniers mois : montants encaissés, en Ariary. */
  encaissements: { mois: Mois[]; valeurs: number[] };
  /** Les douze derniers mois : nombres par mois. */
  annee: {
    mois: Mois[];
    inscriptions: number[];
    demandes: number[];
    membres: number[];
  };
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export async function getTendances(): Promise<Tendances> {
  const douze = moisGlissants(12, aujourdhuiISO());
  const six = douze.slice(-6);
  const debut = jourBase(`${douze[0].cle}-01`);
  const debutSix = jourBase(`${six[0].cle}-01`);
  // Un jour de marge : un horodatage se range dans son mois à l’heure de Madagascar.
  const marge = new Date(debut.getTime() - 86_400_000);

  const [payees, inscriptions, demandes, membres] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        statut: "payee",
        devise: "MGA",
        OR: [
          { payeeLe: { gte: debutSix } },
          { payeeLe: null, date: { gte: debutSix } },
        ],
      },
      select: { montant: true, payeeLe: true, date: true },
    }),
    prisma.attendee.findMany({
      where: { createdAt: { gte: marge } },
      select: { createdAt: true },
    }),
    prisma.auditLog.findMany({
      where: { action: "candidature_deposee", createdAt: { gte: marge } },
      select: { createdAt: true },
    }),
    prisma.member.findMany({
      where: {
        adhesion: { gte: debut },
        statut: { in: ["a_jour", "en_attente", "en_retard"] },
      },
      select: { adhesion: true },
    }),
  ]);

  return {
    encaissements: {
      mois: six,
      valeurs: sommeParMois(
        six,
        payees.map((f) => iso(f.payeeLe ?? f.date)),
        payees.map((f) => f.montant),
      ),
    },
    annee: {
      mois: douze,
      inscriptions: sommeParMois(
        douze,
        inscriptions.map((x) => jourMadagascar(x.createdAt)),
      ),
      demandes: sommeParMois(
        douze,
        demandes.map((x) => jourMadagascar(x.createdAt)),
      ),
      membres: sommeParMois(
        douze,
        membres.map((x) => iso(x.adhesion)),
      ),
    },
  };
}
