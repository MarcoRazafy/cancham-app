import Image from "next/image";
import { Partage } from "@/components/Partage";
import Link from "next/link";
import { ListeIntervenants } from "@/components/Intervenants";
import { ProgrammeEtapes } from "@/components/ProgrammeEtapes";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  Search,
  Ticket,
  UserPlus,
  UserRound,
  Users,
  X,
  Globe,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { LienFleche, Onglets, Panneau, Vide } from "@/components/admin/ui";
import { ScannerQr } from "@/components/admin/ScannerQr";
import { CourrielEvenement } from "@/components/admin/CourrielEvenement";
import { CourrielsInscrits } from "@/components/admin/CourrielsInscrits";
import { BoutonPartage } from "@/components/evenements/PartageEvenement";
import { MenuParticipant } from "@/components/admin/MenuParticipant";
import { matriceQr } from "@/lib/qr";
import {
  AddAttendeeButton,
  AttendanceButton,
  DeleteEventButton,
} from "@/components/forms/EventForms";
import { TexteLie } from "@/components/TexteLie";
import { TexteEnrichi } from "@/components/TexteEnrichi";
import { Card, Pill } from "@/components/ui";
import { plageHoraire } from "@/lib/agenda";
import { fmtDate, fmtMoney } from "@/lib/format";
import { getEvent, getMembers } from "@/lib/queries";
import { getInscriptionsEnAttente, getParticipants } from "@/lib/queries-admin";
import { urlPublique } from "@/lib/courriel";
import {
  quandInscrit,
  type InscriptionEnAttente,
} from "@/lib/inscriptions-en-attente";
import { prixBillet } from "@/lib/billets-evenement";
import { messageCourt, messagePartage, tarifPartage, type InfosPartage } from "@/lib/partage-evenement";
import { estTermine, maintenant, marquerAbsentsPasses } from "@/lib/presences";
import { plat } from "@/lib/texte";

const ONGLETS = [
  { cle: "tous", libelle: "Tous" },
  { cle: "attendus", libelle: "À accueillir" },
  { cle: "presents", libelle: "Présents" },
  { cle: "absents", libelle: "Absents" },
  { cle: "attente", libelle: "Paiement en attente" },
] as const;

const STATUT_ONGLET = {
  attendus: "confirme",
  presents: "present",
  absents: "absent",
} as const;

const TAILLES = [
  { cle: "10", libelle: "10" },
  { cle: "50", libelle: "50" },
  { cle: "tout", libelle: "Tout" },
] as const;

const ORIGINES = {
  membre: { ton: "info", libelle: "Espace membre", Icone: UserRound },
  public: { ton: "muted", libelle: "Page publique", Icone: Globe },
  equipe: { ton: "muted", libelle: "Ajouté par l’équipe", Icone: UserPlus },
} as const;

const PASTILLES = {
  a_valider: { ton: "muted", libelle: "À valider" },
  confirme: { ton: "warn", libelle: "Inscrit" },
  present: { ton: "ok", libelle: "Présent" },
  absent: { ton: "bad", libelle: "Absent" },
} as const;

export default async function EvenementAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    onglet?: string;
    q?: string;
    vue?: string;
    rappel?: string;
    confirmation?: string;
    ecrire?: string;
    lettre?: string;
    par?: string;
    page?: string;
  }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const e = await getEvent(id);
  if (!e) notFound();

  await marquerAbsentsPasses(id);
  const [participants, membres, enAttente, racine] = await Promise.all([
    getParticipants(id),
    getMembers(),
    getInscriptionsEnAttente(id),
    urlPublique(""),
  ]);

  const onglet = ONGLETS.some((o) => o.cle === sp.onglet)
    ? (sp.onglet as (typeof ONGLETS)[number]["cle"])
    : "tous";
  const recherche = sp.q?.trim() ?? "";
  const passe = estTermine({ date: e.date, fin: e.fin ?? null });
  const billetsMembres = e.billets?.membres ?? [];
  const billetsPublic = e.billets?.public ?? [];
  const infosPartage: InfosPartage = {
    titre: e.titre,
    date: e.date,
    debut: e.debut ?? null,
    fin: e.fin ?? null,
    lieu: e.lieu,
    heure: "",
    tarif: tarifPartage(billetsPublic, billetsMembres),
  };
  const urlPartage = `${racine}/evenements/${e.id}`;
  const membresPayant = billetsMembres.length
    ? billetsMembres.some((b) => b.prix > 0)
    : e.payant;
  const publicPayant = billetsPublic.length
    ? billetsPublic.some((b) => b.prix > 0)
    : e.prixPublic > 0;

  const trouves = recherche
    ? participants.filter((p) =>
        plat(
          `${p.nom} ${p.entreprise} ${p.email} ${p.telephone ?? ""}`,
        ).includes(plat(recherche)),
      )
    : participants;
  const liste =
    onglet === "tous" || onglet === "attente"
      ? trouves
      : trouves.filter((p) => p.statut === STATUT_ONGLET[onglet]);
  const attentes = recherche
    ? enAttente.filter((a) =>
        plat(
          `${a.noms.join(" ")} ${a.entreprise} ${a.email} ${a.telephone ?? ""}`,
        ).includes(plat(recherche)),
      )
    : enAttente;

  const compte = (s: "a_valider" | "confirme" | "present" | "absent") =>
    participants.filter((p) => p.statut === s).length;
  const presents = compte("present");
  const restantes = Math.max(0, e.cap - participants.length);
  const pluriel = (n: number, mot: string) => (n > 1 ? `${mot}s` : mot);
  const parts = [
    { cle: "presents", n: presents, libelle: pluriel(presents, "présent"), couleur: "bg-success", toujours: true },
    { cle: "attendus", n: compte("confirme"), libelle: "à accueillir", couleur: "bg-navy/45", toujours: !passe },
    { cle: "a_valider", n: compte("a_valider"), libelle: "à valider", couleur: "bg-warn", toujours: false },
    { cle: "absents", n: compte("absent"), libelle: pluriel(compte("absent"), "absent"), couleur: "bg-bad", toujours: passe },
  ].filter((p) => p.toujours || p.n > 0);
  const echelle = Math.max(e.cap, participants.length, 1);

  const vueListe = sp.vue === "inscrits";
  // Les anciens liens des rappels (?vue=courriel&rappel=…) mènent toujours à l'onglet Rappels
  const vueRappel =
    sp.vue === "rappel" || (sp.vue === "courriel" && !!sp.rappel);
  const vueCourriel = sp.vue === "courriel" && !vueRappel;
  const par = TAILLES.some((t) => t.cle === sp.par)
    ? (sp.par as (typeof TAILLES)[number]["cle"])
    : "10";
  const taille = par === "tout" ? Math.max(liste.length, 1) : Number(par);
  const pages = Math.max(1, Math.ceil(liste.length / taille));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  const visibles = liste.slice((page - 1) * taille, page * taille);

  const base = `/admin/evenements/${id}`;
  const adresse = (
    change: { onglet?: string; par?: string; page?: number } = {},
  ) => {
    const o = change.onglet ?? onglet;
    const t = change.par ?? par;
    const n = change.page ?? 1;
    const q = new URLSearchParams({ vue: "inscrits" });
    if (o !== "tous") q.set("onglet", o);
    if (recherche) q.set("q", recherche);
    if (t !== "10") q.set("par", t);
    if (n > 1) q.set("page", String(n));
    return `${base}?${q}`;
  };
  const ici = adresse({ page });
  const lien = (o: string) => adresse({ onglet: o });
  const bascule = (o: string) =>
    vueListe && onglet === o ? base : adresse({ onglet: o, par });

  return (
    <>
      <Link
        href="/admin/evenements"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted no-underline hover:text-accent mb-4"
      >
        <ArrowLeft size={14} /> Tous les événements
      </Link>

      <Card className="p-0 overflow-hidden mb-5">
        <div className="grid grid-cols-1 md:grid-cols-[320px_1fr]">
          <Partage nom={`evenement-${e.id}`}>
            <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[210px] bg-surface-2">
              {e.photo ? (
                <Image
                  src={e.photo}
                  alt={e.titre}
                  fill
                  sizes="(max-width: 768px) 100vw, 320px"
                  className="object-cover"
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-faint">
                  <CalendarDays size={32} />
                </span>
              )}
            </div>
          </Partage>
          <div className="p-6 flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone={passe ? "muted" : "ok"}>
                {passe ? "Passé" : "À venir"}
              </Pill>
              <Pill>{e.format}</Pill>
              <Pill tone={membresPayant ? "warn" : "ok"}>
                Membres ·{" "}
                {billetsMembres.length > 1
                  ? billetsMembres
                      .map((b) => `${b.nom} ${prixBillet(b.prix)}`)
                      .join(", ")
                  : membresPayant
                    ? fmtMoney(billetsMembres[0]?.prix ?? e.prix)
                    : "Inclus"}
              </Pill>
              {e.public ? (
                <Pill tone={publicPayant ? "warn" : "ok"}>
                  Public ·{" "}
                  {billetsPublic.length > 1
                    ? billetsPublic
                        .map(
                          (b) =>
                            `${b.nom} ${prixBillet(b.prix)}${b.personnes > 1 ? ` (${b.personnes} pers.)` : ""}`,
                        )
                        .join(", ")
                    : prixBillet(billetsPublic[0]?.prix ?? e.prixPublic)}
                </Pill>
              ) : null}
              <Pill
                icon={
                  e.public ? <Globe size={11} /> : <LockKeyhole size={11} />
                }
              >
                {e.public ? "Page publique" : "Plateforme uniquement"}
              </Pill>
            </div>
            <h1 className="text-[clamp(22px,2.6vw,30px)] m-0">{e.titre}</h1>
            <div className="flex gap-x-5 gap-y-1.5 flex-wrap text-[13.5px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} />
                {fmtDate(e.date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
              {plageHoraire(e.debut, e.fin) ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} /> {plageHoraire(e.debut, e.fin)}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} /> {e.lieu}
              </span>
            </div>
            <div className="flex gap-2.5 flex-wrap mt-auto pt-2">
              <ScannerQr eventId={e.id} termine={passe} />
              <Link
                href={`/admin/evenements/${e.id}/modifier`}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                <Pencil size={14} /> Modifier
              </Link>
              {e.public ? (
                <BoutonPartage
                  titre={e.titre}
                  message={messagePartage(infosPartage, urlPartage)}
                  court={messageCourt(infosPartage)}
                  url={urlPartage}
                  newsletter={`/admin/newsletter/nouvelle?annonce=${e.id}`}
                />
              ) : null}
              {e.public ? (
                <a
                  href={`/evenements/${e.id}`}
                  target="_blank"
                  rel="noopener"
                  className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
                >
                  Page publique <ExternalLink size={13} />
                </a>
              ) : null}
              <DeleteEventButton eventId={e.id} titre={e.titre} />
            </div>
          </div>
        </div>
      </Card>

      <Card className="px-6 py-5 mb-5">
        <div className="flex items-baseline justify-between gap-x-4 gap-y-1 flex-wrap">
          <p className="m-0 text-[15px] font-semibold text-muted">
            <b className="text-[26px] leading-none tracking-tight text-ink tabular-nums">
              {participants.length}
            </b>{" "}
            inscrit{participants.length > 1 ? "s" : ""} sur {e.cap} place
            {e.cap > 1 ? "s" : ""}
          </p>
          {e.cap > 0 ? (
            <span className="text-[13px] text-muted tabular-nums">
              {Math.round((participants.length / e.cap) * 100)} % de la salle
            </span>
          ) : null}
        </div>
        <div
          role="img"
          aria-label={`${participants.length} inscrits sur ${e.cap} places : ${parts
            .map((p) => `${p.n} ${p.libelle}`)
            .join(", ")}`}
          className="flex h-2.5 rounded-full overflow-hidden bg-surface-3 mt-3 mb-3.5"
        >
          {parts.map((p) =>
            p.n > 0 ? (
              <span
                key={p.cle}
                className={`block h-full ${p.couleur}`}
                style={{ width: `${(p.n / echelle) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-muted">
          {parts.map((p) => {
            const contenu = (
              <>
                <span aria-hidden className={`w-[9px] h-[9px] rounded-[3px] ${p.couleur}`} />
                <span>
                  <b className="text-ink tabular-nums">{p.n}</b> {p.libelle}
                </span>
              </>
            );
            // « À valider » n’a pas de filtre dans la liste d’accueil : simple légende
            return ONGLETS.some((o) => o.cle === p.cle) ? (
              <Link
                key={p.cle}
                href={bascule(p.cle)}
                aria-current={vueListe && onglet === p.cle ? "true" : undefined}
                className="inline-flex items-center gap-2 text-muted no-underline hover:text-ink aria-[current]:text-ink aria-[current]:underline underline-offset-4"
              >
                {contenu}
              </Link>
            ) : (
              <span key={p.cle} className="inline-flex items-center gap-2">
                {contenu}
              </span>
            );
          })}
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="w-[9px] h-[9px] rounded-[3px] bg-surface-3 inset-ring inset-ring-line" />
            {restantes === 0 ? (
              <b className="text-ink">Complet</b>
            ) : (
              <span>
                <b className="text-ink tabular-nums">{restantes}</b> place
                {restantes > 1 ? "s" : ""} restante{restantes > 1 ? "s" : ""}
              </span>
            )}
          </span>
          <span className="sm:ml-auto">
            <LienFleche href={bascule("tous")}>
              {vueListe && onglet === "tous"
                ? "Masquer la liste d’accueil"
                : "Voir la liste d’accueil"}
            </LienFleche>
          </span>
        </div>
      </Card>

      <Onglets
        actif={
          vueListe
            ? "inscrits"
            : vueRappel
              ? "rappel"
              : vueCourriel
                ? "courriel"
                : "presentation"
        }
        onglets={[
          { cle: "presentation", libelle: "Présentation", href: base },
          {
            cle: "inscrits",
            libelle: "Liste d’accueil",
            href: `${base}?vue=inscrits`,
            compte: participants.length,
          },
          {
            cle: "rappel",
            libelle: "Rappels",
            href: `${base}?vue=rappel`,
          },
          {
            cle: "courriel",
            libelle: "Courriel",
            href: `${base}?vue=courriel`,
          },
        ]}
      />

      {vueRappel ? (
        <CourrielEvenement
          eventId={e.id}
          passe={passe}
          maintenant={maintenant()}
          rappel={sp.rappel}
        />
      ) : vueCourriel ? (
        <CourrielsInscrits
          eventId={e.id}
          passe={passe}
          ecrire={sp.ecrire === "1"}
          lettreId={sp.lettre}
          confirmation={sp.confirmation === "1"}
        />
      ) : vueListe ? (
        <Card className="p-0 min-w-0">
          <div className="px-6 pt-5 flex items-end justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-[18px] m-0">Liste d’accueil</h2>
              <p className="text-[13px] text-muted m-0 mt-1">
                Pointez les arrivées le jour J, inscrivez les arrivées directes.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <ScannerQr eventId={e.id} termine={passe} />
              <a
                href={`/admin/evenements/${e.id}/export`}
                className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
              >
                <Download size={14} /> Exporter
              </a>
              <AddAttendeeButton
                event={{
                  id: e.id,
                  titre: e.titre,
                  lieu: e.lieu,
                  restantes,
                }}
                billets={{ membres: billetsMembres, public: billetsPublic }}
                retour={ici}
                membres={membres.map((m) => m.nom)}
              />
              <Link
                href={base}
                aria-label="Fermer la liste d’accueil"
                title="Revenir à la présentation"
                className="w-9 h-9 rounded-[var(--radius-s)] border border-line text-muted flex items-center justify-center no-underline hover:text-ink hover:bg-surface-2"
              >
                <X size={16} />
              </Link>
            </div>
          </div>

          <div className="px-6 pt-4">
            <Onglets
              actif={onglet}
              onglets={ONGLETS.map((o) => ({
                cle: o.cle,
                libelle: o.libelle,
                href: lien(o.cle),
                compte:
                  o.cle === "tous"
                    ? participants.length
                    : o.cle === "attente"
                      ? enAttente.length
                      : compte(STATUT_ONGLET[o.cle]),
              }))}
            />
            <form action={base} className="relative max-w-[360px] mb-4">
              <input type="hidden" name="vue" value="inscrits" />
              {onglet !== "tous" ? (
                <input type="hidden" name="onglet" value={onglet} />
              ) : null}
              {par !== "10" ? (
                <input type="hidden" name="par" value={par} />
              ) : null}
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
              />
              <input
                type="search"
                name="q"
                defaultValue={recherche}
                placeholder="Nom, entreprise, e-mail…"
                aria-label="Rechercher un participant"
                className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink pl-9 pr-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
              />
            </form>
          </div>

          {onglet === "attente" ? (
            <ListeEnAttente
              inscriptions={attentes}
              recherche={recherche}
              evenement={{ id: e.id, titre: e.titre }}
              racine={racine}
            />
          ) : visibles.length ? (
            <ul className="list-none m-0 p-0 border-t border-line">
              {visibles.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 px-6 py-3 border-b border-line last:border-b-0 flex-wrap sm:flex-nowrap"
                >
                  <span className="min-w-0 flex-1 basis-[200px]">
                    <span className="block text-[14px] font-semibold text-ink truncate">
                      {p.nom}
                    </span>
                    <span className="block text-[12.5px] text-muted truncate">
                      {p.fonction ? `${p.fonction} · ` : ""}
                      {p.entreprise}
                      {p.email && p.email !== "—" ? ` · ${p.email}` : ""}
                      {p.telephone ? ` · ${p.telephone}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 flex-wrap">
                    {(() => {
                      const { ton, libelle, Icone } = ORIGINES[p.origine];
                      return (
                        <Pill tone={ton} icon={<Icone size={11} />}>
                          {libelle}
                        </Pill>
                      );
                    })()}
                    {p.billetNom ? (
                      <Pill icon={<Ticket size={11} />}>
                        {/* Invité de l'équipe : le billet sans prix, rien n'a été payé */}
                        {p.origine === "equipe"
                          ? p.billetNom
                          : `${p.billetNom} · ${prixBillet(p.montant)}`}
                      </Pill>
                    ) : null}
                    {p.montant > 0 ? (
                      <Pill tone="ok" icon={<Check size={11} />}>
                        Payé
                      </Pill>
                    ) : null}
                    <Pill tone={PASTILLES[p.statut].ton}>
                      {PASTILLES[p.statut].libelle}
                    </Pill>
                  </span>
                  <span className="flex items-center gap-1">
                    <AttendanceButton
                      attendeeId={p.id}
                      eventId={e.id}
                      statut={p.statut}
                      retour={ici}
                    />
                    <MenuParticipant
                      attendeeId={p.id}
                      eventId={e.id}
                      nom={p.nom}
                      email={p.email.includes("@") ? p.email : null}
                      billetId={p.billetId}
                      billets={
                        p.origine === "membre"
                          ? billetsMembres
                          : p.origine === "public"
                            ? billetsPublic
                            : billetsMembres.length && billetsPublic.length
                              ? [
                                  ...billetsMembres.map((b) => ({ id: b.id, nom: `${b.nom} (membres)` })),
                                  ...billetsPublic.map((b) => ({ id: b.id, nom: `${b.nom} (public)` })),
                                ]
                              : [...billetsMembres, ...billetsPublic]
                      }
                      qr={
                        p.code
                          ? {
                              code: p.code,
                              ...matriceQr(p.code),
                              billet: {
                                titre: e.titre,
                                quand: [fmtDate(e.date), plageHoraire(e.debut, e.fin)]
                                  .filter(Boolean)
                                  .join(" · "),
                                lieu: e.lieu,
                                participant: [p.nom, p.entreprise].filter(Boolean).join(" · "),
                              },
                            }
                          : null
                      }
                      retour={ici}
                    />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Vide icone={<Users size={26} />}>
              {recherche
                ? `Personne ne correspond à « ${recherche} ».`
                : onglet === "presents"
                  ? "Personne n’a encore été pointé présent."
                  : "Aucun participant dans cette liste."}
            </Vide>
          )}

          {onglet !== "attente" && liste.length ? (
            <Pagination
              total={liste.length}
              page={page}
              pages={pages}
              taille={taille}
              par={par}
              versPage={(n) => adresse({ page: n })}
              versTaille={(t) => adresse({ par: t })}
            />
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px] items-start">
          <Panneau titre="Présentation" teinte="vert">
            <TexteEnrichi texte={e.desc} className="text-[14.3px] text-muted leading-[1.75]" />
            {e.pourQui ? (
              <>
                <div className="surtitre text-faint mt-5 mb-1.5">
                  Public visé
                </div>
                <p className="m-0 text-[14px] text-ink leading-relaxed">
                  {e.pourQui}
                </p>
              </>
            ) : null}
          </Panneau>

          <Panneau titre="Programme" teinte="rouge">
            {e.programme?.length ? (
              <ProgrammeEtapes etapes={e.programme} />
            ) : (
              <p className="m-0 text-[13px] text-muted">
                Aucun programme publié.{" "}
                <Link
                  href={`/admin/evenements/${e.id}/modifier`}
                  className="text-accent font-semibold no-underline hover:underline"
                >
                  L’ajouter
                </Link>
              </p>
            )}
          </Panneau>

          <Panneau
            titre="Intervenants"
            sousTitre={
              e.intervenants?.length
                ? `${e.intervenants.length} intervenant${e.intervenants.length > 1 ? "s" : ""}`
                : undefined
            }
            teinte="bleu"
            className="lg:col-span-2"
          >
            {e.intervenants?.length ? (
              <ListeIntervenants intervenants={e.intervenants} />
            ) : (
              <p className="m-0 text-[13px] text-muted">
                Aucun intervenant.{" "}
                <Link
                  href={`/admin/evenements/${e.id}/modifier`}
                  className="text-accent font-semibold no-underline hover:underline"
                >
                  En ajouter
                </Link>
              </p>
            )}
          </Panneau>
        </div>
      )}
    </>
  );
}

function Pagination({
  total,
  page,
  pages,
  taille,
  par,
  versPage,
  versTaille,
}: {
  total: number;
  page: number;
  pages: number;
  taille: number;
  par: string;
  versPage: (n: number) => string;
  versTaille: (t: string) => string;
}) {
  const debut = (page - 1) * taille + 1;
  const fin = Math.min(page * taille, total);

  const numeros: (number | "…")[] = [];
  for (let n = 1; n <= pages; n++) {
    if (pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1) {
      numeros.push(n);
    } else if (numeros.at(-1) !== "…") {
      numeros.push("…");
    }
  }

  const bouton =
    "min-w-9 h-9 px-2.5 rounded-[var(--radius-s)] inline-flex items-center justify-center text-[13px] font-semibold no-underline tabular-nums";

  return (
    <div className="flex items-center justify-between gap-x-6 gap-y-3 flex-wrap px-6 py-4 border-t border-line">
      <div className="flex items-center gap-2.5 text-[13px] text-muted">
        Afficher
        <div className="inline-flex rounded-[var(--radius-s)] border border-line overflow-hidden">
          {TAILLES.map((t) => (
            <Link
              key={t.cle}
              href={versTaille(t.cle)}
              aria-current={t.cle === par ? "true" : undefined}
              className={`px-3 py-1.5 text-[13px] font-semibold no-underline border-l border-line first:border-l-0 ${
                t.cle === par
                  ? "bg-accent text-white"
                  : "text-ink hover:bg-surface-2"
              }`}
            >
              {t.libelle}
            </Link>
          ))}
        </div>
        lignes
      </div>

      <span className="text-[13px] text-muted tabular-nums">
        {debut}–{fin} sur {total}
      </span>

      {pages > 1 ? (
        <nav aria-label="Pages de la liste" className="flex items-center gap-1">
          {page > 1 ? (
            <Link
              href={versPage(page - 1)}
              aria-label="Page précédente"
              className={`${bouton} text-ink hover:bg-surface-2`}
            >
              <ChevronLeft size={16} />
            </Link>
          ) : null}
          {numeros.map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1 text-faint">
                …
              </span>
            ) : (
              <Link
                key={n}
                href={versPage(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${bouton} ${
                  n === page
                    ? "bg-accent text-white"
                    : "text-ink hover:bg-surface-2"
                }`}
              >
                {n}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link
              href={versPage(page + 1)}
              aria-label="Page suivante"
              className={`${bouton} text-ink hover:bg-surface-2`}
            >
              <ChevronRight size={16} />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

// Inscriptions payantes non réglées : ni place ni QR code tant que le paiement n'est pas confirmé
function ListeEnAttente({
  inscriptions,
  recherche,
  evenement,
  racine,
}: {
  inscriptions: InscriptionEnAttente[];
  recherche: string;
  evenement: { id: string; titre: string };
  racine: string;
}) {
  if (!inscriptions.length) {
    return (
      <Vide icone={<Clock size={26} />}>
        {recherche
          ? `Personne ne correspond à « ${recherche} ».`
          : "Aucune inscription en attente de paiement."}
      </Vide>
    );
  }
  return (
    <ul className="list-none m-0 p-0 border-t border-line">
      {inscriptions.map((a) => {
        const { ton, libelle, Icone } = ORIGINES[a.origine];
        const n = a.noms.length;
        // Relance par e-mail, avec le lien qui rouvre directement la page de paiement
        const lien = `${racine}/evenements/${evenement.id}/billet?${new URLSearchParams({ code: a.code })}`;
        const relance = `mailto:${a.email}?${new URLSearchParams({
          subject: `Votre inscription à « ${evenement.titre} »`,
          body: [
            "Bonjour,",
            "",
            `Votre inscription à « ${evenement.titre} » (${n} participant${n > 1 ? "s" : ""}, ${fmtMoney(a.montant)}) attend toujours son paiement. Vous pouvez la régler en ligne ici : ${lien}`,
            "",
            "Dès le paiement confirmé, les QR codes de chaque participant arrivent par e-mail.",
            "",
            "L’équipe de la CanCham",
          ].join("\n"),
        })
          .toString()
          .replace(/\+/g, "%20")}`;
        return (
          <li
            key={a.code}
            className="flex items-center gap-3 px-6 py-3 border-b border-line last:border-b-0 flex-wrap sm:flex-nowrap"
          >
            <span className="min-w-0 flex-1 basis-[200px]">
              <span className="block text-[14px] font-semibold text-ink truncate">
                {a.noms.join(", ")}
              </span>
              <span className="block text-[12.5px] text-muted truncate">
                {a.entreprise} · {a.email}
                {a.telephone ? ` · ${a.telephone}` : ""}
              </span>
            </span>
            <span className="flex items-center gap-1.5 flex-wrap">
              <Pill tone={ton} icon={<Icone size={11} />}>
                {libelle}
              </Pill>
              <Pill icon={<Ticket size={11} />}>
                {a.billets.length ? `${a.billets.join(", ")} · ` : ""}
                {fmtMoney(a.montant)}
              </Pill>
              <Pill tone="muted" icon={<Clock size={11} />}>
                Inscrit le {quandInscrit(a.depuis)}
              </Pill>
            </span>
            <a
              href={relance}
              aria-label={`Relancer ${a.noms[0]} par e-mail`}
              className="btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2"
            >
              <Mail size={14} /> Relancer
            </a>
          </li>
        );
      })}
    </ul>
  );
}
