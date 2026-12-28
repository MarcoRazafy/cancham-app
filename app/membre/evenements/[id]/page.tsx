import { tauxCadAffiche } from "@/lib/taux-cad";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListeIntervenants } from "@/components/Intervenants";
import { ProgrammeEtapes } from "@/components/ProgrammeEtapes";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCheck,
  Clock,
  CreditCard,
  MapPin,
} from "lucide-react";
import { EventCard, Visuel } from "@/components/domain";
import { Agrandir } from "@/components/Agrandir";
import { Partage } from "@/components/Partage";
import { CodeAccueil } from "@/components/CodeAccueil";
import { TexteLie } from "@/components/TexteLie";
import { TexteEnrichi } from "@/components/TexteEnrichi";
import { Banner, BtnLink, Card, Kicker, Saillant } from "@/components/ui";
import {
  CancelRegistrationButton,
  RegisterButton,
} from "@/components/forms/EventForms";
import {
  getEvent,
  getEvents,
  getMember,
  getContacts,
  getRegistration,
} from "@/lib/queries";
import { matriceQr } from "@/lib/qr";
import { resumePrix, resumePrixCad } from "@/lib/billets-evenement";
import { modesBientot, modesProposes } from "@/lib/reglements";
import { FenetreMoyens } from "@/components/paiement/FenetreMoyens";
import { getCurrentUser } from "@/lib/session";
import { plageHoraire } from "@/lib/agenda";
import { fmtDate, fmtMoney, isPast } from "@/lib/format";
import { suffixeCad } from "@/lib/devises";

export default async function EvenementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ payer?: string }>;
}) {
  const { id } = await params;
  const { payer } = await searchParams;
  const e = await getEvent(id);
  if (!e) notFound();
  const horaire = plageHoraire(e.debut, e.fin);

  const user = await getCurrentUser("membre");
  const billets = e.billets?.membres ?? [];
  const tauxCad = await tauxCadAffiche();
  const prixCad = resumePrixCad(billets, e.payant ? e.prix : 0, tauxCad);
  // Au moins un billet payant : une facture peut être générée à l'inscription
  const aPayer = billets.length ? billets.some((b) => b.prix > 0) : e.payant;
  const [inscription, tous, membre, contacts, modesPaiement] =
    await Promise.all([
      getRegistration(e.id, user.memberId),
      getEvents(),
      user.memberId ? getMember(user.memberId) : null,
      user.memberId ? getContacts(user.memberId) : [],
      aPayer ? modesProposes() : [],
    ]);
  // Payé ou pas inscrit : une inscription non payée n'est pas une inscription.
  // Juste après « S'inscrire » (?payer=1), elle ouvre la fenêtre de paiement.
  const reg = inscription?.aValider ? null : inscription;
  const aPayerMaintenant =
    payer && inscription?.aValider && inscription.aRegler ? inscription : null;

  const entreprise = membre?.nom ?? null;

  const past = isPast(e.date);
  const restantes = e.cap - e.inscrits;
  const ouvert =
    restantes > 0 &&
    (!billets.length || billets.some((b) => b.restantes !== 0));

  const faits: {
    cle: string;
    icone: React.ReactNode;
    valeur: string;
    detail?: string;
  }[] = [
    { cle: "Date", icone: <CalendarDays size={13} />, valeur: fmtDate(e.date) },
    ...(horaire
      ? [{ cle: "Horaire", icone: <Clock size={13} />, valeur: horaire }]
      : []),
    { cle: "Lieu", icone: <MapPin size={13} />, valeur: e.lieu },
    {
      cle: "Participation",
      icone: <CreditCard size={13} />,
      valeur: resumePrix(billets, e.payant ? e.prix : 0),
      detail: prixCad ?? undefined,
    },
  ];
  const colonneDroite = Boolean(reg && !past);

  const autres = tous
    .filter((a) => a.id !== e.id && !isPast(a.date))
    .slice(0, 3);

  return (
    <>
      {aPayerMaintenant ? (
        <FenetreMoyens
          achat={{
            type: "inscription",
            id: e.id,
            titre: `${e.titre}${aPayerMaintenant.billetNom ? ` · billet ${aPayerMaintenant.billetNom}` : ""}`,
            somme: `${fmtMoney(aPayerMaintenant.aRegler ?? 0)}${suffixeCad(aPayerMaintenant.aRegler ?? 0, tauxCad)}`,
          }}
          modes={modesPaiement}
          bientot={modesBientot()}
          ouverteAuDepart
        />
      ) : null}
      <div className="mb-4">
        <BtnLink href="/membre/evenements" variant="ghost" sm>
          <ArrowLeft size={14} /> Retour aux événements
        </BtnLink>
      </div>

      <div className="relative rounded-[var(--radius-l)] overflow-hidden mb-4">
        <Agrandir
          src={e.photo}
          alt={e.titre}
          legende={e.titre}
          className="block"
        >
          <Partage nom={`evenement-${e.id}`}>
            <Visuel
              src={e.photo}
              alt={e.titre}
              seed={e.id}
              className="h-[300px] w-full"
              sizes="(max-width: 1024px) 100vw, 1000px"
              icon={<CalendarDays size={34} />}
            />
          </Partage>
        </Agrandir>
        <div className="absolute inset-0 bg-linear-to-t from-[#0f1d2c]/90 via-[#0f1d2c]/35 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col gap-2">
          <div className="flex gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-[0.09em] px-2.5 py-1 rounded-md bg-white/15 text-white backdrop-blur-sm">
              {e.format}
            </span>
            {past ? (
              <span className="text-[11px] font-bold uppercase tracking-[0.09em] px-2.5 py-1 rounded-md bg-white/15 text-white backdrop-blur-sm">
                Déjà passé
              </span>
            ) : null}
          </div>
          <h1 className="m-0 text-white text-[30px] leading-[1.15] drop-shadow-sm">
            {e.titre}
          </h1>
          <div className="flex gap-4 flex-wrap text-[13.4px] text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} /> {fmtDate(e.date)}
            </span>
            {horaire ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={15} /> {horaire}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={15} /> {e.lieu}
            </span>
          </div>
        </div>
      </div>

      <Card className="p-0 overflow-hidden mb-4">
        <div className="grid grid-cols-2 lg:flex gap-px bg-line">
          {faits.map((f, i) => (
            <div
              key={f.cle}
              className={`bg-surface px-5 py-3.5 min-w-0 lg:flex-1 ${
                faits.length % 2 === 1 && i === faits.length - 1
                  ? "col-span-2"
                  : ""
              }`}
            >
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                <span className="text-faint shrink-0">{f.icone}</span>
                {f.cle}
              </div>
              <div className="mt-0.5 text-[14.5px] font-semibold text-ink">
                {f.valeur}
              </div>
              {f.detail ? (
                <div className="text-[12.5px] font-semibold text-muted tabular-nums">
                  {f.detail}
                </div>
              ) : null}
            </div>
          ))}
          <div className="col-span-2 bg-surface px-5 py-3.5 flex items-center gap-x-3.5 gap-y-2 flex-wrap lg:shrink-0">
            {past ? (
              <span className="text-[13px] text-muted">Événement terminé</span>
            ) : reg ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success-strong">
                <CheckCheck size={15} /> Inscription confirmée
              </span>
            ) : ouvert ? (
              <>
                {e.placesPubliques ? (
                  <span className="text-[12.5px] text-muted whitespace-nowrap">
                    {restantes} place{restantes > 1 ? "s" : ""} restante
                    {restantes > 1 ? "s" : ""}
                  </span>
                ) : null}
                <RegisterButton
                  event={e}
                  libelle="S’inscrire"
                  entreprise={entreprise ?? ""}
                  contacts={contacts}
                  moi={user.id}
                  coordonnees={{ email: user.email, telephone: user.tel }}
                  modesPaiement={modesPaiement}
                  tauxCad={tauxCad}
                />
              </>
            ) : (
              <span className="text-[13px] font-semibold text-ink">
                Complet
              </span>
            )}
          </div>
        </div>
      </Card>

      <div
        className={`grid gap-4 items-start grid-cols-[minmax(0,1fr)] ${
          colonneDroite ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""
        }`}
      >
        <div className="flex flex-col gap-4 min-w-0">
          <Card className="carte-filet filet-fixe filet-degrade p-[22px]">
            <Kicker>À propos</Kicker>
            <TexteEnrichi
              texte={e.desc}
              className="mt-2.5 text-muted text-[14.3px] leading-[1.75]"
            />
          </Card>

          {e.programme && e.programme.length > 0 ? (
            <Card className="carte-filet filet-fixe filet-rouge p-[22px]">
              <Kicker>Au programme</Kicker>
              <h2 className="mt-1.5 mb-4 text-[19px]">
                Le déroulé de la {<Saillant>séance</Saillant>}
              </h2>
              <ProgrammeEtapes etapes={e.programme} />
            </Card>
          ) : null}

          {e.intervenants?.length ? (
            <Card className="carte-filet filet-fixe filet-bleu p-[22px]">
              <Kicker>
                {e.intervenants.length > 1
                  ? "Les intervenants"
                  : "L’intervenant"}
              </Kicker>
              <h2 className="mt-1.5 mb-4 text-[19px]">
                Qui {e.intervenants.length > 1 ? "interviennent" : "intervient"}{" "}
                <Saillant>pendant la séance</Saillant>
              </h2>
              <ListeIntervenants intervenants={e.intervenants} />
            </Card>
          ) : null}

          {e.pourQui ? (
            <Card className="carte-filet filet-fixe filet-vert p-[22px]">
              <Kicker>Public visé</Kicker>
              <h2 className="mt-1.5 mb-2 text-[19px]">
                À qui s’adresse ce {<Saillant ton="vert">rendez-vous</Saillant>}
              </h2>
              <p className="m-0 text-muted text-[14px] leading-relaxed whitespace-pre-line">
                <TexteLie texte={e.pourQui} />
              </p>
            </Card>
          ) : null}
        </div>

        {colonneDroite && reg ? (
          <Card className="p-[22px] min-w-0">
            <h2 className="m-0 mb-3 text-[17px]">Votre inscription</h2>
            <Banner
              tone="ok"
              icon={<CheckCheck size={18} />}
              title="Inscription confirmée"
            >
              {(reg.representants ?? []).length > 1
                ? `${reg.representants?.length} représentants : chacun présente son QR code à l’accueil.`
                : `Code ${reg.code}`}
            </Banner>
            <div className="mt-3.5">
              <CancelRegistrationButton eventId={e.id} />
            </div>
            {(reg.representants ?? [{ nom: "", code: reg.code }]).map((r) => (
              <div key={r.code}>
                {(reg.representants ?? []).length > 1 ? (
                  <div className="mt-4 -mb-1 text-[13px] font-semibold text-ink">
                    {r.nom}
                  </div>
                ) : null}
                <CodeAccueil
                  code={r.code}
                  {...matriceQr(r.code)}
                  billet={{
                    titre: e.titre,
                    quand: [fmtDate(e.date), horaire]
                      .filter(Boolean)
                      .join(" · "),
                    lieu: e.lieu,
                    participant: [r.nom || user.nom, entreprise]
                      .filter(Boolean)
                      .join(" · "),
                  }}
                />
              </div>
            ))}
          </Card>
        ) : null}
      </div>

      {autres.length > 0 ? (
        <section className="mt-7">
          <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
            <div>
              <Kicker>Et ensuite</Kicker>
              <h2 className="mt-1 mb-0 text-[20px]">
                Autres rendez-vous {<Saillant>à venir</Saillant>}
              </h2>
            </div>
            <Link
              href="/membre/agenda?vue=liste"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
            >
              Tout l’agenda <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {autres.map((a) => (
              <EventCard
                key={a.id}
                event={a}
                href={`/membre/evenements/${a.id}`}
              />
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-5">
        <Link
          href="/membre/messagerie"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
        >
          Une question ? Écrire à l’équipe <ArrowRight size={14} />
        </Link>
      </div>
    </>
  );
}
