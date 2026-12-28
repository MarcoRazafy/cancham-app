import Link from "next/link";
import { notFound } from "next/navigation";
import { BoutonCertificat } from "@/components/BoutonCertificat";
import { CertificatAdhesion } from "@/components/Certificat";
import {
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  ReceiptText,
  Sparkles,
} from "lucide-react";
import { CouvertureReglable } from "@/components/CouvertureReglable";
import { TexteLie } from "@/components/TexteLie";
import { FicheVitrine, Rangee } from "@/components/pages/FicheAnnuairePage";
import {
  AddContactButton,
  AjouterBesoinButton,
  AjouterServiceButton,
  ModifierServiceButton,
  SupprimerServiceButton,
  EditContactButton,
  EditProfileButton,
  RemoveContactButton,
} from "@/components/forms/MemberForms";
import { PROVISOIRE, saisi } from "@/lib/accueil";
import {
  Banner,
  BtnLink,
  Stat,
  StatusPill,
  TableWrap,
  Td,
  Th,
} from "@/components/ui";
import { getContacts, getInvoices, getMember } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { fmtJour, renouvellementCotisation } from "@/lib/agenda";
import { fmtDateShort } from "@/lib/format";
import {
  ADHESION_PENDING,
  fmtCotisation,
  fmtMontant,
  libelleFormule,
} from "@/lib/membership";

const FICHE = "/membre/profil";

const STATUT_ADHESION: Record<string, string> = {
  a_jour: "Adhésion à jour",
  en_attente: "En attente de paiement",
  en_retard: "Cotisation en retard",
  candidature: "Candidature en cours",
};

const PUCE =
  "inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-[12.5px] font-semibold text-white";

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string }>;
}) {
  const { onglet } = await searchParams;
  const factures = onglet === "factures";
  const user = await getCurrentUser("membre");
  const m = await getMember(user.memberId!);
  if (!m) notFound();
  const [myInvoices, contacts] = await Promise.all([
    getInvoices(m.id),
    getContacts(m.id),
  ]);

  const pending = ADHESION_PENDING.includes(m.statut);
  const renouvellement = renouvellementCotisation({
    factures: myInvoices,
    adhesion: m.adhesion,
    aJour: m.statut === "a_jour",
  });
  const aRegler = myInvoices.filter((f) => f.statut === "envoyee");

  return (
    <FicheVitrine
      m={m}
      contacts={contacts}
      puces={
        <span className={PUCE}>
          {m.statut === "a_jour" ? (
            <CheckCircle2 size={13} aria-hidden />
          ) : null}
          {STATUT_ADHESION[m.statut] ?? "Adhésion"}
        </span>
      }
      actions={
        <>
          {/* Bouton blanc lisible sur la photo, à la hauteur du certificat. */}
          <span className="contents [&>button]:h-10! [&>button]:px-4! [&>button]:text-[13.4px]! [&>button]:bg-white! [&>button]:text-ink! [&>button]:border-white! [&>button]:shadow-sm">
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
            />
          </span>
          {!pending ? (
            <BoutonCertificat>
              <CertificatAdhesion membre={m} fin={renouvellement} />
            </BoutonCertificat>
          ) : null}
        </>
      }
      avant={
        m.accueilEnCours ? (
          <div className="mb-5">
            <Banner
              tone="ok"
              icon={<Sparkles size={18} />}
              title="Votre inscription n’est pas terminée"
              action={
                <BtnLink href="/bienvenue" variant="primary" sm>
                  Reprendre
                </BtnLink>
              }
            >
              Présentez-vous, votre entreprise, votre formule et votre activité
              en quatre étapes rapides : votre fiche sera complète dans
              l’annuaire, et l’équipe pourra examiner votre demande.
            </Banner>
          </div>
        ) : null
      }
      edition={{
        couverture: (photo) => (
          <CouvertureReglable
            memberId={m.id}
            src={m.cover}
            cadrage={m.cadrage}
            retour={FICHE}
            className="h-[210px] w-full sm:h-[400px]"
          >
            {photo}
          </CouvertureReglable>
        ),
        video: FICHE,
        besoins: <AjouterBesoinButton memberId={m.id} />,
        produits: <AjouterServiceButton memberId={m.id} />,
        produit: (p) => (
          <>
            <ModifierServiceButton produit={p} />
            <SupprimerServiceButton produitId={p.id!} label={p.label} />
          </>
        ),
        contacts: <AddContactButton memberId={m.id} />,
        contact: (c) => (
          <div className="flex flex-col gap-1.5 shrink-0">
            <EditContactButton contact={c} seul={contacts.length === 1} />
            {contacts.length > 1 ? (
              <RemoveContactButton contactId={c.id} nom={c.nom} />
            ) : null}
          </div>
        ),
      }}
      rangees={
        m.motivation ? (
          <Rangee titre="Vos motivations" detail="Visible par l’équipe">
            <p className="m-0 text-[14px] text-muted leading-relaxed max-w-[70ch] whitespace-pre-line">
              <TexteLie texte={m.motivation} />
            </p>
          </Rangee>
        ) : null
      }
      onglets={[
        {
          libelle: "Ma fiche",
          href: FICHE,
          actif: !factures,
          icone: <Eye size={16} aria-hidden />,
        },
        {
          libelle: "Factures & cotisations",
          href: `${FICHE}?onglet=factures`,
          actif: factures,
          icone: <ReceiptText size={16} aria-hidden />,
          compteur: aRegler.length,
        },
      ]}
      contenu={
        factures ? (
          <>
            <div className="grid grid-cols-1 gap-4 mb-[22px] md:grid-cols-2 xl:grid-cols-4">
              <Stat
                k="Formule"
                v={
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-semibold leading-snug">
                      {libelleFormule(m.formule)}
                    </span>
                    <span className="text-[13px] text-accent-strong font-semibold">
                      {m.formule ? (
                        <>
                          {fmtCotisation(m.formule)}{" "}
                          <span className="text-muted font-normal">
                            / par an
                          </span>
                        </>
                      ) : (
                        <span className="text-muted font-normal">
                          Choisissez votre formule pour connaître votre
                          cotisation.
                        </span>
                      )}
                    </span>
                  </span>
                }
              />
              <Stat
                k="Adhésion"
                v={
                  <span className="flex flex-col gap-1">
                    <span className="text-[19px]">
                      <StatusPill status={m.statut} />
                    </span>
                    <span className="text-[12.5px] text-muted">
                      Membre depuis le {fmtDateShort(m.adhesion)}
                    </span>
                  </span>
                }
              />
              <Stat
                k="Renouvellement"
                v={
                  <span className="text-[14px] font-semibold leading-snug">
                    {renouvellement
                      ? fmtJour(renouvellement)
                      : "Au premier règlement"}
                  </span>
                }
              />
              <Stat
                k="À régler"
                v={
                  <span
                    className={`text-[19px] ${aRegler.length ? "text-warn" : ""}`}
                  >
                    {aRegler.length
                      ? `${aRegler.length} facture${aRegler.length > 1 ? "s" : ""}`
                      : "Rien à régler"}
                  </span>
                }
              />
            </div>

            <TableWrap>
              <thead>
                <tr>
                  <Th>Facture</Th>
                  <Th>Date</Th>
                  <Th>Objet</Th>
                  <Th>Montant</Th>
                  <Th>Statut</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {myInvoices.length ? (
                  myInvoices.map((f) => (
                    <tr key={f.id} className="hover:bg-surface-2">
                      <Td className="font-[family-name:var(--font-mono)]">
                        {f.numero}
                      </Td>
                      <Td className="text-muted">{fmtDateShort(f.date)}</Td>
                      <Td>{f.objet}</Td>
                      <Td className="font-[family-name:var(--font-mono)]">
                        {fmtMontant(f.montant, f.devise)}
                      </Td>
                      <Td>
                        <StatusPill status={f.statut} />
                      </Td>
                      <Td>
                        <div className="flex items-center gap-4 whitespace-nowrap">
                          <Link
                            href={`/membre/cotisations/${f.id}`}
                            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent no-underline hover:underline"
                          >
                            <Download size={13} /> Voir · PDF
                          </Link>
                          {f.statut === "envoyee" ? (
                            <Link
                              href={`/membre/cotisations?regler=${f.id}`}
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent no-underline hover:underline"
                            >
                              <CreditCard size={13} /> Régler
                            </Link>
                          ) : null}
                        </div>
                      </Td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <Td className="text-muted text-center py-6">
                      Aucune facture pour le moment.
                    </Td>
                  </tr>
                )}
              </tbody>
            </TableWrap>

            <p className="mt-4 text-[13px]">
              <Link
                href="/membre/cotisations"
                className="font-semibold text-accent no-underline hover:underline"
              >
                Payer ma cotisation et voir les moyens de paiement →
              </Link>
            </p>
          </>
        ) : undefined
      }
    />
  );
}
