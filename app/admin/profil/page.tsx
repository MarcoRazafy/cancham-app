import Link from "next/link";
import type { ReactNode } from "react";
import {
  Calculator,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { AvatarRond } from "@/components/domain";
import { SupprimerMonCompteButton } from "@/components/forms/CompteForms";
import {
  BandeauProfil,
  FormulaireMotDePasse,
  FormulaireProfilEquipe,
} from "@/components/forms/ProfilEquipe";
import { MOT_DE_PASSE_MIN } from "@/lib/auth";
import { PROFIL_COMPTA_LABEL, profilEffectif } from "@/lib/compta/acces";
import { NIVEAU_EQUIPE_LABEL } from "@/lib/enums";
import { getCurrentUser } from "@/lib/session";

const ONGLETS = [
  { cle: "profil", libelle: "Profil", icone: UserRound },
  { cle: "securite", libelle: "Sécurité", icone: KeyRound },
  { cle: "compte", libelle: "Compte", icone: Trash2 },
] as const;

const PUCE =
  "inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-[12.5px] font-semibold text-white";

export default async function MonProfil({
  searchParams,
}: {
  searchParams: Promise<{ onglet?: string }>;
}) {
  const [user, { onglet: o }] = await Promise.all([
    getCurrentUser("admin"),
    searchParams,
  ]);
  const onglet = ONGLETS.some((x) => x.cle === o) ? o : "profil";

  const identite = (
    <>
      <div className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/70">
        Équipe CanCham
      </div>
      <h1 className="m-0 mt-1 text-[clamp(24px,3vw,32px)] leading-tight text-white">
        {user.nom}
      </h1>
      <p className="m-0 mt-1 text-[14px] text-white/80 [overflow-wrap:anywhere]">
        {user.fonction} · {user.email}
      </p>
      {user.niveauEquipe ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={PUCE}>
            <ShieldCheck size={13} aria-hidden />
            {NIVEAU_EQUIPE_LABEL[user.niveauEquipe]}
          </span>
          <span className={PUCE}>
            <Calculator size={13} aria-hidden />
            {
              PROFIL_COMPTA_LABEL[
                profilEffectif(user.profilCompta, user.niveauEquipe)
              ]
            }
          </span>
        </div>
      ) : null}
    </>
  );

  const onglets = (
    <nav
      aria-label="Sections du profil"
      className="relative mt-6 flex gap-1 overflow-x-auto border-t border-white/15 bg-black/10 px-3 sm:px-6"
    >
      {ONGLETS.map(({ cle, libelle, icone: Icone }) => {
        const actif = cle === onglet;
        return (
          <Link
            key={cle}
            href={
              cle === "profil" ? "/admin/profil" : `/admin/profil?onglet=${cle}`
            }
            aria-current={actif ? "page" : undefined}
            className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-3.5 text-[14px] no-underline border-b-[3px] ${
              actif
                ? "border-white font-bold text-white"
                : "border-transparent font-semibold text-white/70 hover:text-white"
            }`}
          >
            <Icone size={16} aria-hidden /> {libelle}
          </Link>
        );
      })}
    </nav>
  );

  const bandeauFixe = (
    <BandeauProfil
      photo={
        <div className="shrink-0 rounded-full bg-white/90 p-[3px] shadow-[0_8px_24px_rgba(0,0,0,0.25)]">
          <AvatarRond
            src={user.photo}
            alt={user.nom}
            initiales={user.initiales}
            taille={96}
            className="bg-white text-accent-strong text-[28px]"
          />
        </div>
      }
      identite={identite}
      onglets={onglets}
    />
  );

  return (
    <div className="overflow-hidden rounded-[var(--radius-l)] border border-line bg-surface shadow-[var(--shadow)]">
      {onglet === "profil" ? (
        <FormulaireProfilEquipe
          user={user}
          identite={identite}
          onglets={onglets}
          aside={
            <aside className="rounded-[var(--radius-m)] bg-surface-2 p-5">
              <div className="surtitre text-faint mb-3">
                Où ce profil apparaît
              </div>
              <ul className="list-none m-0 p-0 flex flex-col gap-3 text-[13.4px] text-muted">
                <Usage titre="Messagerie">
                  votre nom et votre photo accompagnent chacun de vos messages.
                </Usage>
                <Usage titre="Journal d’activité">
                  chaque paiement, validation ou publication porte votre nom.
                </Usage>
                <Usage titre="Menu du back-office">
                  en bas du menu et en haut à droite de chaque page.
                </Usage>
              </ul>
            </aside>
          }
        />
      ) : (
        <>
          {bandeauFixe}
          <div className="p-5 sm:p-8 max-w-[820px]">
            {onglet === "securite" ? (
              <FormulaireMotDePasse
                email={user.email}
                minimum={MOT_DE_PASSE_MIN}
                sansCadre
              />
            ) : (
              <div className="rounded-[var(--radius-m)] border border-dashed border-line p-5">
                <div className="surtitre text-faint mb-2">Zone sensible</div>
                <h2 className="m-0 mb-1 text-[17px]">Supprimer mon compte</h2>
                <p className="m-0 mb-4 text-[13.4px] text-muted">
                  La suppression retire votre compte et votre accès au
                  back-office. Vos actions restent au journal, à votre nom. Le
                  dernier super admin ne peut pas partir sans successeur.
                </p>
                <SupprimerMonCompteButton nom={user.nom} email={user.email} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Usage({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <li>
      <b className="text-ink">{titre}</b> : {children}
    </li>
  );
}
