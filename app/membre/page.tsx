import { tauxCadAffiche } from "@/lib/taux-cad";
import type { ReactNode } from "react";
import type { CanchamEvent } from "@/lib/types";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Ticket,
  Lock,
  Mail,
  MapPin,
} from "lucide-react";
import { AvatarRond, OfferCard } from "@/components/domain";
import { RegisterButton } from "@/components/forms/EventForms";
import { Card, Saillant } from "@/components/ui";
import { CetteSemaine } from "@/components/agenda/CetteSemaine";
import { DefilementEvenements } from "@/components/membre/DefilementEvenements";
import { ajouterJours, plageHoraire } from "@/lib/agenda";
import { aujourdhuiISO, fmtMoney, isPast, parseISO } from "@/lib/format";
import {
  ADHESION_PENDING,
  isOverdueWarning,
  joursDeRetard,
  retardBloque,
  RETARD_BLOCAGE_JOURS,
} from "@/lib/membership";
import {
  getAgenda,
  getContacts,
  getEvents,
  getMember,
  getMembresAnnuaire,
  getDernieresOffres,
  getRegistrations,
  getUnreadTotal,
} from "@/lib/queries";
import { modesProposes } from "@/lib/reglements";
import { getCurrentUser } from "@/lib/session";
import { initialesDe, teinteDe } from "@/lib/avatars";

export default async function VueDEnsemble() {
  const user = await getCurrentUser("membre");
  const membreOuNull = await getMember(user.memberId!);
  const tauxCad = await tauxCadAffiche();
  if (!membreOuNull) notFound();
  const me = membreOuNull;

  const aujourdhui = aujourdhuiISO();
  const [
    events,
    annuaire,
    inscriptions,
    nonLus,
    offres,
    semaine,
    contacts,
    modesPaiement,
  ] = await Promise.all([
    getEvents(),
    getMembresAnnuaire(),
    getRegistrations(me.id),
    getUnreadTotal(user.id),
    getDernieresOffres(3),
    getAgenda(
      { userId: user.id, memberId: me.id },
      aujourdhui,
      ajouterJours(aujourdhui, 6),
    ),
    getContacts(me.id),
    modesProposes(),
  ]);

  const aVenir = events.filter((e) => !isPast(e.date));

  const aDecouvrir = annuaire.filter((m) => m.id !== me.id).slice(0, 3);

  const enAttente = ADHESION_PENDING.includes(me.statut);
  const bloque = retardBloque(me);
  const enRetard = isOverdueWarning(me);

  const passes = events
    .filter((e) => isPast(e.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  const futurs = aVenir.length > 0;
  const affiches = (futurs ? aVenir : passes).slice(0, 5);
  const aFaire = semaine.filter((e) => !e.fait);

  const diapos = affiches.map((e) => {
    const inscrit = inscriptions.some((r) => r.eventId === e.id);
    return (
      <DiapoEvenement
        key={e.id}
        e={e}
        passe={!futurs}
        action={
          !futurs ? (
            <Link
              href={`/membre/evenements/${e.id}`}
              className="btn-contour btn-contour-sm text-ink hover:bg-surface-2"
            >
              Voir l’événement
            </Link>
          ) : inscrit ? (
            <Link
              href={`/membre/evenements/${e.id}`}
              className="btn-contour btn-contour-sm text-success hover:bg-success-soft"
            >
              <CheckCircle2 size={15} /> Inscrit
            </Link>
          ) : (
            <RegisterButton
              event={e}
              entreprise={me.nom}
              contacts={contacts}
              moi={user.id}
              coordonnees={{ email: user.email, telephone: user.tel }}
              modesPaiement={modesPaiement}
              libelle="M’inscrire"
              tauxCad={tauxCad}
            />
          )
        }
      />
    );
  });

  return (
    <>
      <section className="relative overflow-hidden rounded-[var(--radius-l)] bg-[linear-gradient(120deg,var(--marque-rouge)_0%,#5a0c16_50%,var(--marque-vert)_100%)] px-5 py-6 sm:px-8 sm:py-7 mb-5 text-white shadow-[0_14px_34px_-18px_rgba(90,12,22,0.7)]">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-end gap-5">
          <div className="min-w-0 flex-1 basis-full md:basis-0">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/70">
              Votre réseau Canada–Madagascar
            </div>
            <h1 className="m-0 mt-1 text-[clamp(28px,3.4vw,36px)] leading-tight text-white">
              Bonjour {user.nom.split(" ")[0]},
            </h1>
            <p className="m-0 mt-2 flex flex-wrap items-center gap-2 text-[14px] text-white/85">
              {me.nom}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-semibold text-white backdrop-blur-sm">
                {me.statut === "a_jour" ? (
                  <CheckCircle2 size={13} aria-hidden />
                ) : null}
                {STATUT_ADHESION[me.statut] ?? "Adhésion"}
              </span>
            </p>
          </div>
          <dl className="m-0 flex flex-wrap gap-2.5">
            <Chiffre
              valeur={nonLus}
              libelle={`Message${nonLus > 1 ? "s" : ""} non lu${nonLus > 1 ? "s" : ""}`}
            />
            <Chiffre
              valeur={aVenir.length}
              libelle={`Événement${aVenir.length > 1 ? "s" : ""} à venir`}
            />
            <Chiffre valeur={aFaire.length} libelle="Cette semaine" />
          </dl>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2.5">
          <Link
            href="/membre/annuaire"
            className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-s)] bg-white px-5 text-[13.5px] font-bold text-accent no-underline shadow-sm hover:bg-white/90"
          >
            Explorer l’annuaire <ArrowRight size={16} aria-hidden />
          </Link>
          <Link
            href="/membre/messagerie"
            className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-s)] border border-white/25 bg-white/10 px-5 text-[13.5px] font-semibold text-white no-underline backdrop-blur-sm hover:bg-white/20"
          >
            <Mail size={16} aria-hidden /> Messagerie
          </Link>
        </div>
      </section>

      <BandeauAdhesion
        enAttente={enAttente}
        bloque={bloque}
        enRetard={enRetard}
        jours={joursDeRetard(me)}
      />

      <div className="grid gap-4 mb-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] items-stretch">
        <Card className="carte-filet filet-fixe filet-degrade p-6">
          <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
            <div>
              <h2 className="text-[19px] m-0">
                Offres &amp; promotions{" "}
                {<Saillant ton="vert">membres</Saillant>}
              </h2>
              <p className="text-[13.5px] text-muted m-0 mt-1">
                Les avantages que les adhérents se réservent entre eux
              </p>
            </div>
            <Link
              href="/membre/actualites"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
            >
              Toutes les offres <ArrowRight size={14} />
            </Link>
          </div>

          {offres.length ? (
            <div className="cascade grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {offres.map((o) => (
                <OfferCard key={o.id} offer={o} />
              ))}
            </div>
          ) : (
            <p className="m-0 text-[13.5px] text-muted">
              Aucune offre mise en avant pour le moment.
            </p>
          )}
        </Card>

        <Card className="carte-filet filet-fixe filet-vert p-6">
          <h2 className="text-[19px] m-0">
            Développez votre {<Saillant>réseau</Saillant>}
          </h2>
          <p className="text-[13.5px] text-muted m-0 mt-1 mb-2">
            Des entreprises à découvrir
          </p>

          <div className="flex flex-col">
            {aDecouvrir.map((m, i) => (
              <Link
                key={m.id}
                href={`/membre/annuaire/${m.id}`}
                className={`flex items-center gap-3.5 py-3.5 no-underline group ${
                  i < aDecouvrir.length - 1 ? "border-b border-line" : ""
                }`}
              >
                <AvatarRond
                  src={m.photo}
                  alt={m.nom}
                  initiales={initialesDe(m.nom)}
                  taille={44}
                  className="text-[13px]"
                  style={teinteDe(m.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold text-ink truncate">
                    {m.nom}
                  </span>
                  <span className="block text-[12.5px] text-muted truncate">
                    {m.secteur}
                  </span>
                </span>
                <ChevronRight
                  size={17}
                  className="text-faint shrink-0 group-hover:text-accent"
                />
              </Link>
            ))}
          </div>
          <Link
            href="/membre/annuaire"
            className="btn-contour btn-contour-sm w-full mt-3 text-accent hover:bg-accent-soft"
          >
            Ouvrir l’annuaire
          </Link>
        </Card>
      </div>

      <div className="grid gap-4 mb-5 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] items-stretch">
        <Card className="p-0 overflow-hidden flex flex-col">
          {diapos.length ? (
            <DefilementEvenements
              diapos={diapos}
              titres={affiches.map((e) => e.titre)}
            />
          ) : (
            <div className="m-5 flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface-2 px-6 py-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent">
                <CalendarDays size={24} aria-hidden />
              </span>
              <h3 className="m-0 mt-3 text-[17px]">Aucun événement</h3>
              <p className="m-0 mx-auto mt-1.5 max-w-[420px] text-[13.5px] text-muted">
                Le prochain sera annoncé ici et dans vos notifications. En
                attendant, rencontrez un membre du réseau.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <Link href="/membre/rendez-vous" className="btn-action">
                  Demander un rendez-vous B2B
                </Link>
                <Link
                  href="/membre/annuaire"
                  className="btn-contour btn-contour-sm text-accent hover:bg-accent-soft"
                >
                  Explorer l’annuaire
                </Link>
              </div>
            </div>
          )}
        </Card>

        <CetteSemaine elements={aFaire.slice(0, 5)} aujourdhui={aujourdhui} />
      </div>
    </>
  );
}

function BandeauAdhesion({
  enAttente,
  bloque,
  enRetard,
  jours,
}: {
  enAttente: boolean;
  bloque: boolean;
  enRetard: boolean;
  jours: number;
}) {
  if (!enAttente && !bloque && !enRetard) return null;

  const contenu = enAttente
    ? {
        icone: <Clock size={22} />,
        titre: "Cotisation à régler",
        texte:
          "L’accès complet à votre espace est activé dès le règlement de la cotisation.",
        pastille: "En attente",
      }
    : bloque
      ? {
          icone: <Lock size={22} />,
          titre: `Accès restreint — ${jours} jours de retard`,
          texte:
            "Régularisez votre cotisation pour retrouver l’ensemble de vos services.",
          pastille: "Restreint",
        }
      : enRetard
        ? {
            icone: <Clock size={22} />,
            titre: "Cotisation en retard",
            texte: `Régularisez avant ${RETARD_BLOCAGE_JOURS} jours de retard (${jours}/${RETARD_BLOCAGE_JOURS} écoulés).`,
            pastille: "À régulariser",
          }
        : {
            icone: <Clock size={22} />,
            titre: "Cotisation en retard",
            texte: "Régularisez votre cotisation pour conserver votre accès.",
            pastille: "À régulariser",
          };

  return (
    <div className="flex items-center gap-4 flex-wrap rounded-xl border-l-4 px-5 py-4 mb-5 bg-bad-soft border-l-bad border border-bad/25">
      <span className="text-bad">{contenu.icone}</span>

      <div className="min-w-0 flex-1">
        <div className="text-[15.5px] font-semibold text-ink">
          {contenu.titre}
        </div>
        <div className="text-[13.5px] text-muted mt-0.5">{contenu.texte}</div>
      </div>

      <span className="text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full bg-bad/20 text-bad">
        {contenu.pastille}
      </span>

      <Link
        href="/membre/cotisations"
        className="btn-contour btn-contour-sm border-line text-muted hover:bg-surface-2"
      >
        Voir ma cotisation
      </Link>
    </div>
  );
}

const STATUT_ADHESION: Record<string, string> = {
  a_jour: "Adhésion à jour",
  en_attente: "Adhésion en attente de paiement",
  en_retard: "Cotisation en retard",
  candidature: "Candidature en cours",
};

function Chiffre({ valeur, libelle }: { valeur: number; libelle: string }) {
  return (
    <div className="min-w-[108px] rounded-[12px] border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-sm">
      <dd className="m-0 text-[24px] font-extrabold leading-none tabular-nums">
        {valeur}
      </dd>
      <dt className="mt-1 text-[12px] text-white/75">{libelle}</dt>
    </div>
  );
}

function DiapoEvenement({
  e,
  passe,
  action,
}: {
  e: CanchamEvent;
  passe: boolean;
  action: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 min-h-[250px]">
      <Link
        href={`/membre/evenements/${e.id}`}
        className="relative min-h-[200px] overflow-hidden bg-surface-2 flex items-center justify-center group"
      >
        {e.photo ? (
          <Image
            src={e.photo}
            alt={e.titre}
            fill
            sizes="(max-width: 640px) 100vw, 400px"
            className={`object-cover transition-transform duration-500 group-hover:scale-[1.04] ${passe ? "grayscale-[35%]" : ""}`}
          />
        ) : (
          <CalendarDays size={34} className="text-faint" aria-hidden />
        )}
      </Link>
      <div className="flex flex-col p-5 sm:p-6 min-w-0">
        <span className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-faint">
          {passe ? "Événement passé" : "Votre prochain rendez-vous"}
        </span>
        <h3 className="m-0 mt-1.5 text-[19px] leading-snug line-clamp-2">
          {e.titre}
        </h3>
        <ul className="m-0 mt-2.5 p-0 list-none flex flex-col gap-1.5 text-[13px] text-muted">
          <li className="flex items-center gap-2">
            <CalendarDays size={14} aria-hidden className="shrink-0" />
            {parseISO(e.date).toLocaleDateString("fr-FR", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
            {e.debut ? ` · ${plageHoraire(e.debut, e.fin) ?? ""}` : ""}
          </li>
          <li className="flex items-center gap-2 min-w-0">
            <MapPin size={14} aria-hidden className="shrink-0" />
            <span className="truncate">{e.lieu}</span>
          </li>
          {passe ? null : (
            <li className="flex items-center gap-2">
              <Ticket size={14} aria-hidden className="shrink-0" />
              {e.payant ? fmtMoney(e.prix) : "Inclus pour les membres"}
            </li>
          )}
        </ul>
        <div className="mt-auto pt-4 flex flex-wrap items-center gap-3">
          {action}
          <Link
            href="/membre/evenements"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
          >
            Tous les événements <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
