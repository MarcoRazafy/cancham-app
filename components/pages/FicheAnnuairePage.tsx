import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Partage } from "@/components/Partage";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  MapPin,
  User as UserIcon,
} from "lucide-react";
import {
  ListeContacts,
  LogoMark,
  NeedsAndInterests,
  Visuel,
} from "@/components/domain";
import { Agrandir } from "@/components/Agrandir";
import { VideoPresentation } from "@/components/VideoPresentation";
import { TexteLie } from "@/components/TexteLie";
import { CarrouselSection } from "@/components/CarrouselSection";
import { CarteService } from "@/components/CarteService";
import { BoutonMessage } from "@/components/forms/MessageMembre";
import { BtnLink, Card } from "@/components/ui";
import { getContacts, getMember } from "@/lib/queries";
import type { Contact, Member, Produit } from "@/lib/types";
import { fmtDate } from "@/lib/format";
import { affichageSite } from "@/lib/liens";
import { positionObjet } from "@/lib/cadrage";

export async function FicheAnnuairePage({
  espace,
  params,
}: {
  espace: "membre" | "admin";
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const m = await getMember(id);
  if (!m || m.statut === "candidature") notFound();
  const contacts = await getContacts(m.id);

  return (
    <FicheVitrine
      m={m}
      contacts={contacts}
      retour={{ href: `/${espace}/annuaire`, libelle: "Retour à l’annuaire" }}
      actions={<BoutonMessage memberId={m.id} space={espace} />}
    />
  );
}

/** Les commandes de modification posées sur chaque bloc (mode « Gérer » de l’équipe). */
export interface EditionFiche {
  /** Enveloppe la photo de couverture (bouton « Repositionner »). */
  couverture?: (photo: ReactNode) => ReactNode;
  profil?: ReactNode;
  /** Adresse de retour : affiche l’envoi, le remplacement et le retrait de la vidéo. */
  video?: string;
  besoins?: ReactNode;
  produits?: ReactNode;
  produit?: (p: Produit) => ReactNode;
  contacts?: ReactNode;
  contact?: (c: Contact) => ReactNode;
  piedContact?: (c: Contact) => ReactNode;
}

export function FicheVitrine({
  m,
  contacts,
  retour,
  actions,
  puces,
  avant,
  edition,
  principal,
  colonne,
  onglets,
  contenu,
  rangees,
}: {
  m: Member;
  contacts: Contact[];
  retour?: { href: string; libelle: string };
  actions: ReactNode;
  /** Pastilles supplémentaires sur la photo (statut, formule…). */
  puces?: ReactNode;
  /** Bandeau au-dessus de la fiche (mode gestion, candidature…). */
  avant?: ReactNode;
  edition?: EditionFiche;
  /** Onglets posés en bas de la photo. */
  onglets?: {
    libelle: string;
    href: string;
    actif: boolean;
    icone: ReactNode;
    compteur?: number;
  }[];
  /** Remplace le contenu sous la photo (autre onglet). */
  contenu?: ReactNode;
  /** Rangées ajoutées dans la carte de la fiche, après les contacts. */
  rangees?: ReactNode;
  /** Blocs ajoutés dans la colonne principale, après les produits. */
  principal?: ReactNode;
  /** Blocs ajoutés dans la colonne de droite, après les contacts. */
  colonne?: ReactNode;
}) {
  const lieu = [m.ville, m.pays].filter(Boolean).join(" · ");
  const PUCE =
    "inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-[12.5px] font-semibold text-white";
  const besoins = Boolean(m.besoins?.trim() || m.interets?.trim());
  const photo = (
    <Agrandir src={m.cover} alt={`Couverture de ${m.nom}`} legende={m.nom}>
      <Visuel
        src={m.cover}
        position={positionObjet(m.cadrage)}
        alt=""
        seed={m.id}
        className={
          onglets
            ? "h-[210px] w-full sm:h-[400px]"
            : "h-[210px] w-full sm:h-[360px]"
        }
        sizes="(max-width: 1024px) 100vw, 1200px"
        icon={
          m.type === "physique" ? (
            <UserIcon size={26} />
          ) : (
            <Building2 size={26} />
          )
        }
      />
    </Agrandir>
  );

  return (
    <>
      {retour ? (
        <div className="mb-4">
          <BtnLink href={retour.href} variant="ghost" sm>
            <ArrowLeft size={14} /> {retour.libelle}
          </BtnLink>
        </div>
      ) : null}

      {avant}

      <section className="relative overflow-hidden rounded-[var(--radius-l)] bg-[#0f1d2c]">
        {edition?.couverture ? edition.couverture(photo) : photo}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,29,44,0)_25%,rgba(15,29,44,0.9))]"
        />
        <div
          className={`pointer-events-none relative -mt-16 sm:mt-0 sm:absolute sm:inset-x-0 flex flex-wrap items-end gap-4 sm:gap-5 px-5 sm:px-7 pb-5 ${onglets ? "sm:bottom-[54px]" : "sm:bottom-0 sm:py-7"}`}
        >
          <Partage nom={`membre-${m.id}`}>
            <div
              className={`pointer-events-auto shrink-0 ${m.type === "physique" ? "rounded-full" : "rounded-[18px]"} bg-[linear-gradient(135deg,var(--marque-rouge),var(--marque-vert-clair))] p-[3px] leading-none shadow-[0_6px_20px_rgba(0,0,0,0.25)]`}
            >
              <LogoMark member={m} size={84} ajuste />
            </div>
          </Partage>
          <div className="min-w-0 flex-1 basis-full sm:basis-0 text-white">
            <h1 className="m-0 mb-2.5 text-[clamp(26px,3vw,36px)] leading-tight text-white">
              {m.nom}
            </h1>
            <div className="pointer-events-auto flex flex-wrap gap-2">
              {puces}
              <span className={PUCE}>
                <Briefcase size={13} aria-hidden /> {m.secteur}
              </span>
              {lieu ? (
                <span className={PUCE}>
                  <MapPin size={13} aria-hidden /> {lieu}
                </span>
              ) : null}
              {m.type === "physique" ? (
                <span className={PUCE}>
                  <UserIcon size={13} aria-hidden /> Indépendant
                </span>
              ) : null}
              <span className={PUCE}>
                Membre depuis {fmtDate(m.adhesion, { year: "numeric" })}
              </span>
            </div>
          </div>
          <div className="pointer-events-auto flex flex-wrap gap-2">
            {actions}
          </div>
        </div>
        {onglets ? (
          <nav
            aria-label="Sections de la fiche"
            className="relative sm:absolute sm:inset-x-0 sm:bottom-0 flex gap-1 overflow-x-auto border-t border-white/15 bg-[#0f1d2c]/60 px-3 sm:px-6 backdrop-blur-md"
          >
            {onglets.map((o) => (
              <Link
                key={o.href}
                href={o.href}
                aria-current={o.actif ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap border-b-[3px] px-4 py-4 text-[14px] font-semibold no-underline transition-colors ${o.actif ? "border-white text-white" : "border-transparent text-white/70 hover:text-white"}`}
              >
                {o.icone}
                {o.libelle}
                {o.compteur ? (
                  <span className="min-w-5 h-5 px-1.5 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center">
                    {o.compteur}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        ) : null}
      </section>

      {contenu ? (
        <div className="mt-5">{contenu}</div>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          <Card className="p-0 overflow-hidden">
            <Rangee titre="À propos" action={edition?.profil} premiere>
              <div
                className={`grid gap-6 items-start grid-cols-[minmax(0,1fr)] ${m.video || edition?.video ? "xl:grid-cols-[minmax(0,1fr)_300px]" : ""}`}
              >
                <div className="min-w-0">
                  <p className="m-0 font-semibold text-[16px] text-ink">
                    <TexteLie texte={m.activite} />
                  </p>
                  <p className="m-0 mt-2 text-muted text-[14px] leading-relaxed whitespace-pre-line">
                    <TexteLie texte={m.desc} />
                  </p>
                </div>
                {m.video || edition?.video ? (
                  <VideoPresentation
                    memberId={m.id}
                    nom={m.nom}
                    fichier={m.video}
                    gestion={edition?.video}
                    className="max-w-none"
                  />
                ) : null}
              </div>
              <dl className="m-0 mt-6 pt-5 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-y-4">
                <Fait libelle="Secteur">{m.secteur}</Fait>
                {lieu ? <Fait libelle="Ville">{lieu}</Fait> : null}
                {m.siteweb ? (
                  <Fait libelle="Site">
                    <a
                      href={m.siteweb}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-accent no-underline hover:underline"
                    >
                      {affichageSite(m.siteweb)}
                    </a>
                  </Fait>
                ) : null}
                <Fait libelle="Membre depuis">
                  {fmtDate(m.adhesion, { month: "long", year: "numeric" })}
                </Fait>
              </dl>
            </Rangee>

            {besoins || edition?.besoins ? (
              <Rangee titre="Recherche actuellement" action={edition?.besoins}>
                {besoins ? (
                  <NeedsAndInterests member={m} encadre colonnes />
                ) : (
                  <p className="m-0 text-[13.4px] text-muted">
                    Aucun besoin indiqué pour le moment.
                  </p>
                )}
              </Rangee>
            ) : null}

            <Rangee
              titre="Produits & services"
              detail={
                m.produits.length
                  ? `${m.produits.length} offre${m.produits.length > 1 ? "s" : ""}`
                  : undefined
              }
              action={edition?.produits}
            >
              {m.produits.length ? (
                <CarrouselSection libelle={`Produits et services de ${m.nom}`}>
                  {m.produits.map((p, i) => (
                    <CarteService
                      key={p.id ?? i}
                      produit={p}
                      seed={m.id + p.label}
                      actions={edition?.produit?.(p)}
                    />
                  ))}
                </CarrouselSection>
              ) : (
                <p className="m-0 text-[13.4px] text-muted border border-dashed border-line rounded-[var(--radius-m)] px-4 py-6 text-center">
                  Cette entreprise n’a pas encore présenté ses produits et
                  services.
                </p>
              )}
            </Rangee>

            {contacts.length || edition?.contacts ? (
              <Rangee
                titre={m.type === "physique" ? "Contact" : "Contacts"}
                action={edition?.contacts}
              >
                {contacts.length ? (
                  <ListeContacts
                    contacts={contacts}
                    epure
                    actionContact={edition?.contact}
                    piedContact={edition?.piedContact}
                  />
                ) : (
                  <p className="m-0 text-[13.4px] text-muted">
                    Aucun contact déclaré par ce membre.
                  </p>
                )}
              </Rangee>
            ) : null}
            {rangees}
          </Card>

          {principal}
          {colonne}
        </div>
      )}
    </>
  );
}

// Une rangée de la fiche éditoriale : le titre dans un rail à gauche, le
// contenu à droite (titre au-dessus sur petit écran).
export function Rangee({
  titre,
  detail,
  action,
  premiere = false,
  children,
}: {
  titre: string;
  detail?: string;
  action?: ReactNode;
  premiere?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`grid grid-cols-[minmax(0,1fr)] md:grid-cols-[190px_minmax(0,1fr)] ${premiere ? "" : "border-t border-line"}`}
    >
      <div className="px-5 pt-5 md:px-6 md:py-6">
        <h2 className="m-0 text-[11.5px] font-bold uppercase tracking-[0.12em] text-faint leading-snug">
          {titre}
        </h2>
        {detail ? (
          <div className="mt-1 text-[12px] font-semibold text-muted">
            {detail}
          </div>
        ) : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
      <div className="min-w-0 px-5 pt-3 pb-5 md:px-7 md:py-6 md:border-l md:border-line">
        {children}
      </div>
    </section>
  );
}

function Fait({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="min-w-0 pr-4 sm:[&:not(:first-child)]:pl-4 sm:[&:not(:first-child)]:border-l sm:border-line">
      <dt className="text-[11.5px] font-semibold text-faint">{libelle}</dt>
      <dd className="m-0 mt-0.5 text-[14px] font-semibold text-ink truncate">
        {children}
      </dd>
    </div>
  );
}
