import Link from "next/link";
import { ChevronLeft, ChevronRight, Mail, Search } from "lucide-react";
import { FiltresAuto } from "@/components/FiltresAuto";
import { EnTeteAdmin, Onglets, Vide } from "@/components/admin/ui";
import { Card, Pill, Saillant } from "@/components/ui";
import { prisma } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  ETATS_COURRIEL,
  PAR_PAGE_COURRIELS,
  etatCourriel,
  type EtatCourriel,
} from "@/lib/journal-courriels";

const SANS_ERREUR = { erreurLe: null };

// Chaque état, vu comme une condition sur la table (même logique que etatCourriel)
const CONDITIONS: Record<EtatCourriel, Prisma.CourrielEnvoyeWhereInput> = {
  rebond: { erreurLe: { not: null } },
  echec: { ...SANS_ERREUR, statut: "echec" },
  non_envoye: { ...SANS_ERREUR, statut: "non_envoye" },
  ouvert: { ...SANS_ERREUR, statut: "envoye", ouvertLe: { not: null } },
  livre: {
    ...SANS_ERREUR,
    statut: "envoye",
    ouvertLe: null,
    livreLe: { not: null },
  },
  envoye: {
    ...SANS_ERREUR,
    statut: "envoye",
    ouvertLe: null,
    livreLe: null,
  },
};

const quand = (d: Date) =>
  d.toLocaleString("fr-FR", {
    timeZone: "Indian/Antananarivo",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default async function JournalCourriels({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const etat = ETATS_COURRIEL.find((e) => e.cle === params.etat)?.cle;
  const recherche = params.q?.trim() || undefined;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.CourrielEnvoyeWhereInput = {
    ...(etat ? CONDITIONS[etat] : {}),
    ...(recherche
      ? {
          OR: [
            { destinataire: { contains: recherche, mode: "insensitive" } },
            { sujet: { contains: recherche, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [courriels, total, rebonds] = await Promise.all([
    prisma.courrielEnvoye.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAR_PAGE_COURRIELS,
      skip: (page - 1) * PAR_PAGE_COURRIELS,
    }),
    prisma.courrielEnvoye.count({ where }),
    prisma.courrielEnvoye.count({
      where: { OR: [CONDITIONS.rebond, CONDITIONS.echec] },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE_COURRIELS));

  // Le contact derrière chaque adresse, pour ouvrir sa fiche
  const contacts = await prisma.user.findMany({
    where: { email: { in: courriels.map((c) => c.destinataire) } },
    select: {
      email: true,
      nom: true,
      memberId: true,
      member: { select: { nom: true } },
    },
  });
  const parAdresse = new Map(contacts.map((u) => [u.email.toLowerCase(), u]));

  const lien = (changes: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const tout = { etat, q: recherche, page: String(page), ...changes };
    for (const [k, v] of Object.entries(tout))
      if (v && !(k === "page" && v === "1")) p.set(k, v);
    const qs = p.toString();
    return `/admin/courriels${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <EnTeteAdmin
        surtitre="Pilotage"
        titre={
          <>
            Journal des <Saillant>e-mails</Saillant>
          </>
        }
      >
        <p className="m-0 mt-2 text-[13.5px] text-muted max-w-[640px]">
          Les e-mails automatiques de la plateforme : accès, billets, rappels,
          demandes d’adhésion. Seuls le destinataire, l’objet et l’heure sont
          gardés, jamais le contenu. Les lettres d’information se suivent dans
          Newsletter.
        </p>
      </EnTeteAdmin>

      <Onglets
        actif={etat ?? "tout"}
        onglets={[
          {
            cle: "tout",
            libelle: "Tous",
            href: lien({ etat: undefined, page: "1" }),
          },
          ...ETATS_COURRIEL.map((e) => ({
            cle: e.cle,
            libelle: e.libelle,
            href: lien({ etat: e.cle, page: "1" }),
          })),
        ]}
      />

      <FiltresAuto
        action="/admin/courriels"
        className="mb-4 flex gap-2 max-w-[460px]"
      >
        {etat ? <input type="hidden" name="etat" value={etat} /> : null}
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            type="search"
            name="q"
            defaultValue={recherche ?? ""}
            placeholder="Adresse e-mail ou objet…"
            aria-label="Rechercher dans le journal des e-mails"
            className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink pl-9 pr-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
          />
        </div>
      </FiltresAuto>

      {rebonds > 0 && !etat ? (
        <p className="text-[13px] text-muted mb-3">
          {rebonds} e-mail{rebonds > 1 ? "s" : ""} en échec ou rebondi
          {rebonds > 1 ? "s" : ""} :{" "}
          <Link
            href={lien({ etat: "rebond", page: "1" })}
            className="font-semibold text-accent no-underline hover:underline"
          >
            voir les rebonds
          </Link>
          . Vérifiez l’adresse sur la fiche du membre, puis renvoyez l’accès.
        </p>
      ) : null}

      <Card className="p-0 overflow-hidden">
        {courriels.length ? (
          <table className="w-full border-collapse text-[13.4px]">
            <thead>
              <tr className="bg-surface-2">
                {["Date", "Destinataire", "Objet", "État"].map((t) => (
                  <th
                    key={t}
                    className="text-left surtitre text-faint font-semibold px-5 py-3 border-b border-line"
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {courriels.map((c) => {
                const u = parAdresse.get(c.destinataire);
                const e = ETATS_COURRIEL.find(
                  (x) => x.cle === etatCourriel(c),
                )!;
                return (
                  <tr
                    key={c.id}
                    className="border-b border-line last:border-b-0 hover:bg-surface-2"
                  >
                    <td className="px-5 py-3 text-muted tabular-nums whitespace-nowrap">
                      {quand(c.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <span className="block text-ink">{c.destinataire}</span>
                      {u ? (
                        <span className="block text-[12.5px] text-muted">
                          {u.memberId ? (
                            <Link
                              href={`/admin/membres/${u.memberId}`}
                              className="text-accent no-underline hover:underline"
                            >
                              {u.member?.nom ?? u.nom}
                            </Link>
                          ) : (
                            u.nom
                          )}
                          {u.memberId && u.member?.nom !== u.nom
                            ? ` · ${u.nom}`
                            : ""}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 text-ink">{c.sujet}</td>
                    <td className="px-5 py-3">
                      <Pill tone={e.ton}>{e.libelle}</Pill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Vide icone={<Mail size={26} />}>
            {recherche || etat
              ? "Aucun e-mail ne correspond à ces critères."
              : "Aucun e-mail enregistré pour l’instant : les envois à venir apparaîtront ici."}
          </Vide>
        )}
      </Card>

      <div className="flex items-center justify-between gap-4 mt-4 text-[13px] text-muted">
        <span>
          {total} e-mail{total > 1 ? "s" : ""}
          {pages > 1 ? ` · page ${page} sur ${pages}` : ""}
        </span>
        {pages > 1 ? (
          <span className="flex gap-2">
            {page > 1 ? (
              <Link
                href={lien({ page: String(page - 1) })}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                <ChevronLeft size={14} /> Précédents
              </Link>
            ) : null}
            {page < pages ? (
              <Link
                href={lien({ page: String(page + 1) })}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                Suivants <ChevronRight size={14} />
              </Link>
            ) : null}
          </span>
        ) : null}
      </div>
    </>
  );
}
