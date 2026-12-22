import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  CheckCircle2,
  Eye,
  History,
  Pencil,
  Settings2,
  X,
} from "lucide-react";
import { Cockpit } from "./Cockpit";
import { EtatAcces } from "@/components/admin/EtatAcces";
import { LigneJournal } from "@/components/admin/LigneJournal";
import { Jauge, Panneau, Vide } from "@/components/admin/ui";
import { CouvertureReglable } from "@/components/CouvertureReglable";
import {
  AddContactButton,
  AjouterBesoinButton,
  AjouterServiceButton,
  DeleteMemberButton,
  EditContactButton,
  EditProfileButton,
  ModifierAdhesionButton,
  ModifierFormuleButton,
  ModifierReglementButton,
  ModifierServiceButton,
  ReconsidererButton,
  RegisterPaymentButton,
  RejectButton,
  ReminderButton,
  RemoveContactButton,
  RenvoyerInvitationButton,
  SupprimerServiceButton,
} from "@/components/forms/MemberForms";
import { BoutonMessage } from "@/components/forms/MessageMembre";
import { NotesMembre } from "@/components/forms/NotesMembre";
import { FicheVitrine } from "@/components/pages/FicheAnnuairePage";
import { Card, Pill, StatusPill } from "@/components/ui";
import { PROVISOIRE, saisi } from "@/lib/accueil";
import { getAccesMembre } from "@/lib/acces-membres";
import {
  dernierReglementCotisation,
  fmtJour,
  renouvellementCotisation,
} from "@/lib/agenda";
import { fmtDate, today } from "@/lib/format";
import {
  RETARD_BLOCAGE_JOURS,
  cotisationAnnuelle,
  fmtMontant,
  joursDeRetard,
  libelleFormule,
} from "@/lib/membership";
import { getContacts, getInvoices, getMember } from "@/lib/queries";
import { getHistoriqueMembre, getNotesMembre } from "@/lib/queries-admin";
import { situation } from "@/lib/situation";

// Fiche d’un membre côté équipe : la vitrine de l’annuaire, plus une colonne
// réservée à l’équipe ; « Gérer ce membre » ajoute les commandes sur chaque bloc.
export default async function FicheMembreAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ gerer?: string; onglet?: string }>;
}) {
  const [{ id }, { gerer: g, onglet }] = await Promise.all([
    params,
    searchParams,
  ]);
  const m = await getMember(id);
  if (!m) notFound();
  const gerer = g === "1";

  const [contacts, factures, historique, acces, commentaires] =
    await Promise.all([
      getContacts(m.id),
      getInvoices(m.id),
      getHistoriqueMembre(m.id),
      getAccesMembre(m.id),
      getNotesMembre(m.id),
    ]);
  const candidature = m.statut === "candidature";
  const dernierReglement = dernierReglementCotisation(factures);
  const renouvellement = renouvellementCotisation({
    factures,
    adhesion: m.adhesion,
    aJour: m.statut === "a_jour",
  });
  const base = `/admin/annuaire/${m.id}`;
  const fiche = `${base}?gerer=1`;
  const s = situation(m);
  const enAttente = factures.filter((f) => f.statut === "envoyee");
  const jours = joursDeRetard(m);

  const PUCE =
    "inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-[12.5px] font-semibold text-white";

  return (
    <FicheVitrine
      m={m}
      contacts={contacts}
      retour={
        candidature || m.statut === "refusee"
          ? { href: "/admin/membres", libelle: "Tous les membres" }
          : { href: "/admin/annuaire", libelle: "Retour à l’annuaire" }
      }
      puces={
        <>
          <span className={PUCE}>
            {m.statut === "a_jour" ? (
              <CheckCircle2 size={13} aria-hidden />
            ) : null}
            <StatutTexte statut={m.statut} />
          </span>
          <span className={PUCE}>{libelleFormule(m.formule)}</span>
        </>
      }
      actions={
        <>
          {gerer ? (
            <Link
              href={base}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-[var(--radius-s)] bg-success text-white text-[13px] font-semibold no-underline hover:opacity-90"
            >
              <CheckCircle2 size={15} /> Terminer
            </Link>
          ) : (
            <Link
              href={fiche}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-[var(--radius-s)] bg-white text-ink text-[13px] font-semibold no-underline shadow-sm hover:bg-surface-2"
            >
              <Settings2 size={15} /> Gérer ce membre
            </Link>
          )}
          <BoutonMessage memberId={m.id} space="admin" />
        </>
      }
      avant={
        <>
          {candidature ? (
            <Card className="mb-4 p-5 border-accent/40 bg-accent-soft/40">
              <div className="flex flex-wrap items-center gap-4 justify-between">
                <div>
                  <div className="text-[15px] font-semibold text-ink">
                    Candidature à examiner
                  </div>
                  <p className="m-0 mt-1 text-[13px] text-muted">
                    Cette entreprise n’apparaît pas encore dans l’annuaire.
                    Acceptez-la pour lui ouvrir l’accès, ou refusez-la.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <EtatAcces
                    acces={acces}
                    memberId={m.id}
                    nom={m.nom}
                    candidature
                    retour={base}
                    large
                  />
                  <RejectButton memberId={m.id} nom={m.nom} />
                </div>
              </div>
            </Card>
          ) : null}
          {gerer ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-m)] bg-[#0f1d2c] px-5 py-3 text-white">
              <span className="flex items-center gap-2 text-[13.5px]">
                <Pencil size={15} aria-hidden /> Mode gestion : modifiez,
                ajoutez ou retirez directement sur chaque bloc.
              </span>
              <Link
                href={base}
                className="text-[13px] font-semibold text-white underline underline-offset-2"
              >
                Terminer
              </Link>
            </div>
          ) : null}
        </>
      }
      edition={
        gerer
          ? {
              couverture: (photo) => (
                <CouvertureReglable
                  memberId={m.id}
                  src={m.cover}
                  cadrage={m.cadrage}
                  retour={fiche}
                  className="h-[340px] w-full sm:h-[400px]"
                >
                  {photo}
                </CouvertureReglable>
              ),
              profil: (
                <EditProfileButton
                  memberId={m.id}
                  nom={saisi(m.nom, PROVISOIRE.entreprise)}
                  independant={m.type === "physique"}
                  ville={m.ville}
                  pays={m.pays}
                  motivation={m.motivation}
                  secteur={saisi(m.secteur, PROVISOIRE.secteur)}
                  activite={m.activite}
                  desc={m.desc}
                  besoins={m.besoins}
                  interets={m.interets}
                  siteweb={m.siteweb}
                  cover={m.cover}
                  logo={m.logo}
                  retour={fiche}
                />
              ),
              video: fiche,
              besoins: <AjouterBesoinButton memberId={m.id} retour={fiche} />,
              produits: <AjouterServiceButton memberId={m.id} retour={fiche} />,
              produit: (p) => (
                <>
                  <ModifierServiceButton produit={p} retour={fiche} />
                  <SupprimerServiceButton
                    produitId={p.id!}
                    label={p.label}
                    retour={fiche}
                  />
                </>
              ),
              contacts: <AddContactButton memberId={m.id} retour={fiche} />,
              piedContact: (c) =>
                c.invitationEnAttente &&
                !candidature &&
                c.id !== acces.contact?.id ? (
                  <div className="mt-2.5 flex flex-col items-start gap-1.5">
                    <Pill tone="warn">Jamais connecté</Pill>
                    <RenvoyerInvitationButton contactId={c.id} retour={fiche} />
                  </div>
                ) : null,
              contact: (c) => (
                <div className="flex flex-col gap-1.5 shrink-0">
                  <EditContactButton
                    contact={c}
                    seul={contacts.length === 1}
                    retour={fiche}
                  />
                  {contacts.length > 1 ? (
                    <RemoveContactButton
                      contactId={c.id}
                      nom={c.nom}
                      retour={fiche}
                    />
                  ) : null}
                </div>
              ),
            }
          : undefined
      }
      contenu={
        onglet === "suivi" ? (
          <div className="flex flex-col gap-5">
            <Cockpit
              statut={m.statut}
              detail={s.detail}
              formule={m.formule}
              dernierReglement={dernierReglement}
              renouvellement={renouvellement}
              enAttente={enAttente}
              acces={acces}
              maintenant={today().getTime()}
            />
            <div className="grid gap-5 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
              <div className="flex flex-col gap-5 min-w-0">
                <Panneau
                  titre="Factures"
                  teinte="bleu"
                  lien={
                    factures.length
                      ? {
                          href: `/admin/paiements?q=${encodeURIComponent(m.nom)}`,
                          libelle: "Toutes",
                        }
                      : undefined
                  }
                  corpsClassName="px-6 pb-4"
                >
                  {factures.length ? (
                    <ul className="list-none m-0 p-0">
                      {factures.slice(0, 5).map((f) => (
                        <li key={f.id} className="border-t border-line">
                          <Link
                            href={`/admin/paiements/${f.id}`}
                            className="flex items-center gap-3 py-2.5 no-underline group"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13px] font-semibold text-ink truncate group-hover:text-accent">
                                {f.objet}
                              </span>
                              <span className="block text-[11.5px] text-muted font-[family-name:var(--font-mono)]">
                                {f.numero} ·{" "}
                                {fmtDate(f.date, {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </span>
                            <span className="text-right shrink-0">
                              <span className="block text-[13px] font-semibold tabular-nums text-ink">
                                {fmtMontant(f.montant, f.devise)}
                              </span>
                              <StatusPill status={f.statut} />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-[13px] text-muted">
                      Aucune facture émise pour ce membre.
                    </p>
                  )}
                </Panneau>

                <Panneau
                  titre="Détails de l’adhésion"
                  teinte={s.urgent ? "rouge" : "vert"}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusPill status={m.statut} />
                  </div>
                  <p
                    className={`m-0 mt-2 text-[13px] ${s.urgent ? "text-accent font-semibold" : "text-muted"}`}
                  >
                    {s.detail}
                  </p>

                  {m.statut === "en_retard" ? (
                    <div className="mt-3">
                      <Jauge
                        valeur={Math.min(jours, RETARD_BLOCAGE_JOURS)}
                        max={RETARD_BLOCAGE_JOURS}
                        teinte="rouge"
                      />
                      <p className="m-0 mt-1.5 text-[11.5px] text-faint">
                        L’accès se restreint seul après {RETARD_BLOCAGE_JOURS}{" "}
                        jours de retard.
                      </p>
                    </div>
                  ) : null}

                  <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
                    <dt className="text-muted">Membre depuis</dt>
                    <dd className="m-0 text-ink flex items-center justify-end gap-2">
                      {fmtDate(m.adhesion)}
                      <ModifierAdhesionButton
                        memberId={m.id}
                        nom={m.nom}
                        adhesion={m.adhesion}
                      />
                    </dd>
                    <dt className="text-muted">Formule</dt>
                    <dd className="m-0 text-ink flex items-center justify-end gap-2">
                      {libelleFormule(m.formule)}
                      <ModifierFormuleButton
                        memberId={m.id}
                        nom={m.nom}
                        formule={m.formule}
                      />
                    </dd>
                    <dt className="text-muted">Cotisation</dt>
                    <dd className="m-0 text-ink text-right font-semibold tabular-nums">
                      {cotisationAnnuelle(m.formule)}
                    </dd>
                    {m.paiementNote || dernierReglement ? (
                      <>
                        <dt className="text-muted">Dernier règlement</dt>
                        <dd className="m-0 text-ink flex items-center justify-end gap-2 text-right">
                          <span>
                            {m.paiementNote
                              ? m.paiementNote.replace(/^Payé par /, "")
                              : fmtDate(dernierReglement!)}
                          </span>
                          {dernierReglement ? (
                            <ModifierReglementButton
                              memberId={m.id}
                              nom={m.nom}
                              date={dernierReglement}
                            />
                          ) : null}
                        </dd>
                      </>
                    ) : null}
                    {candidature ? null : (
                      <>
                        <dt className="text-muted">Prochain renouvellement</dt>
                        <dd className="m-0 text-ink text-right">
                          {renouvellement
                            ? fmtJour(renouvellement)
                            : "Au premier règlement"}
                        </dd>
                      </>
                    )}
                  </dl>

                  <div className="flex flex-col gap-2 mt-5">
                    {candidature ? null : m.statut === "refusee" ? (
                      <>
                        <p className="m-0 flex items-center gap-2 rounded-[var(--radius-s)] bg-bad-soft px-3 py-2.5 text-[13px] text-bad">
                          <X size={16} className="shrink-0" />
                          Demande refusée : rien n’en paraît côté membre.
                        </p>
                        {commentaires.map((c) => (
                          <figure
                            key={c.id}
                            className="m-0 rounded-[var(--radius-s)] border border-line bg-surface-2 px-3.5 py-3"
                          >
                            <blockquote className="m-0 whitespace-pre-line text-[13.4px] leading-relaxed text-ink [overflow-wrap:anywhere]">
                              {c.texte}
                            </blockquote>
                            <figcaption className="mt-1.5 text-[12px] text-muted">
                              {c.auteur} · {fmtJour(c.date.slice(0, 10))}
                            </figcaption>
                          </figure>
                        ))}
                        <ReconsidererButton memberId={m.id} nom={m.nom} />
                      </>
                    ) : m.statut === "a_jour" ? (
                      <p className="m-0 flex items-center gap-2 text-[13px] text-success-strong bg-success-soft rounded-[var(--radius-s)] px-3 py-2.5">
                        <CheckCircle2 size={16} className="shrink-0" />
                        Cotisation réglée : aucun règlement à enregistrer.
                      </p>
                    ) : (
                      <RegisterPaymentButton
                        memberId={m.id}
                        premier={!m.paiementNote}
                        nom={m.nom}
                        formule={m.formule}
                      />
                    )}
                    {m.statut === "en_retard" || m.statut === "en_attente" ? (
                      <ReminderButton memberId={m.id} />
                    ) : null}
                  </div>

                  {candidature ? null : (
                    <div className="mt-5 pt-4 border-t border-line">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <span className="text-[12.5px] font-semibold text-muted">
                          Accès à la plateforme
                        </span>
                        {acces.etat === "actif" ||
                        acces.etat === "sans_contact" ? (
                          <EtatAcces
                            acces={acces}
                            memberId={m.id}
                            nom={m.nom}
                            candidature={false}
                            retour={fiche}
                          />
                        ) : null}
                      </div>
                      {acces.etat === "invite" || acces.etat === "a_envoyer" ? (
                        <EtatAcces
                          acces={acces}
                          memberId={m.id}
                          nom={m.nom}
                          candidature={false}
                          retour={fiche}
                          large
                        />
                      ) : null}
                      <p className="m-0 mt-2 text-[12px] text-faint">
                        {acces.contact
                          ? acces.etat === "actif"
                            ? `${acces.contact.nom} se connecte avec ${acces.contact.email}.`
                            : `Le lien pour créer son mot de passe part à ${acces.contact.email}.`
                          : "Il faut un contact avec une adresse e-mail pour ouvrir l’accès."}
                      </p>
                    </div>
                  )}
                </Panneau>
              </div>
              <div className="flex flex-col gap-5 min-w-0">
                <Card className="p-[22px]">
                  <h2 className="m-0 mb-4 flex items-center gap-2 text-[17px]">
                    <History size={17} className="text-faint" aria-hidden />
                    Activité
                  </h2>
                  <NotesMembre memberId={m.id} notes={commentaires} fil />
                  <div className="mt-5 pt-4 border-t border-line">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-faint mb-1">
                      Modifications
                    </div>
                    {historique.length ? (
                      historique
                        .slice(0, 8)
                        .map((e) => (
                          <LigneJournal key={e.id} entree={e} compacte neutre />
                        ))
                    ) : (
                      <Vide>Aucune opération enregistrée.</Vide>
                    )}
                  </div>
                </Card>
                <Card className="p-5 border-dashed">
                  <div className="surtitre text-faint mb-2">Zone sensible</div>
                  <p className="m-0 mb-3 text-[12.5px] text-muted">
                    La suppression retire le membre, ses contacts et ses
                    inscriptions. Ses factures restent dans les paiements, à son
                    nom.
                  </p>
                  <DeleteMemberButton memberId={m.id} nom={m.nom} />
                </Card>
              </div>
            </div>
          </div>
        ) : undefined
      }
      onglets={[
        {
          libelle: "Profil",
          href: gerer ? fiche : base,
          actif: onglet !== "suivi",
          icone: <Eye size={16} aria-hidden />,
        },
        {
          libelle: "Suivi de l’équipe",
          href: `${base}?onglet=suivi${gerer ? "&gerer=1" : ""}`,
          actif: onglet === "suivi",
          icone: <BarChart3 size={16} aria-hidden />,
          compteur: enAttente.length,
        },
      ]}
    />
  );
}

function StatutTexte({ statut }: { statut: string }) {
  const L: Record<string, string> = {
    a_jour: "À jour",
    en_attente: "En attente de paiement",
    en_retard: "En retard",
    candidature: "Candidature",
    refusee: "Refusée",
  };
  return <>{L[statut] ?? statut}</>;
}
