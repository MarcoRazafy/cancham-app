// Briques communes aux pages de Comptabilité (composants serveur).

import Link from "next/link";
import type { ReactNode } from "react";
import { EnTeteAdmin } from "@/components/admin/ui";
import { Pill } from "@/components/ui";
import { PROFIL_COMPTA_LABEL } from "@/lib/compta/acces";
import type { Probleme } from "@/lib/compta/calculs";
import { fmtCompta, fmtDansDevise } from "@/lib/compta/format";
import { lienCompta } from "@/lib/compta/liens";
import type { DeviseCompta, ProfilCompta, StatutOp } from "@/lib/compta/types";

/** En-tête de page du module : surtitre « Comptabilité · PCG 2005 · profil … » + choix de l’exercice */
export function EnTeteCompta({
  titre,
  annee,
  annees,
  chemin,
  profil,
  actions,
}: {
  titre: ReactNode;
  annee: number;
  annees: number[];
  /** Chemin de la page, pour les liens vers les autres exercices */
  chemin: string;
  profil: ProfilCompta;
  actions?: ReactNode;
}) {
  return (
    <EnTeteAdmin
      surtitre={
        <>
          Comptabilité · PCG 2005 ·{" "}
          <span className="normal-case tracking-normal">
            profil {PROFIL_COMPTA_LABEL[profil].toLowerCase()}
          </span>
        </>
      }
      titre={titre}
      actions={
        <>
          <SelecteurExercice annee={annee} annees={annees} chemin={chemin} />
          {actions}
        </>
      }
    />
  );
}

export function SelecteurExercice({
  annee,
  annees,
  chemin,
}: {
  annee: number;
  annees: number[];
  chemin: string;
}) {
  if (annees.length <= 1) {
    return (
      <span className="inline-flex items-center h-9 px-3 rounded-[var(--radius-s)] border border-line bg-surface text-[13px] text-muted">
        Exercice <b className="ml-1 text-ink tabular-nums">{annee}</b>
      </span>
    );
  }
  return (
    <nav
      aria-label="Exercice"
      className="inline-flex items-center h-9 p-0.5 rounded-[var(--radius-s)] border border-line bg-surface"
    >
      {annees.map((a) => (
        <Link
          key={a}
          href={lienCompta(chemin, a)}
          aria-current={a === annee ? "page" : undefined}
          className={`h-full inline-flex items-center px-3 rounded-[5px] text-[13px] font-semibold tabular-nums no-underline ${
            a === annee
              ? "bg-accent text-white"
              : "text-muted hover:text-ink hover:bg-surface-2"
          }`}
        >
          {a}
        </Link>
      ))}
    </nav>
  );
}

/** Montant aligné (chiffres tabulaires), en rouge quand il est négatif */
export function Montant({
  v,
  devise = "MGA",
  unite = true,
  className = "",
}: {
  v: number;
  devise?: DeviseCompta;
  unite?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`tabular-nums whitespace-nowrap ${v < 0 ? "text-bad" : ""} ${className}`}
    >
      {unite ? fmtCompta(v, devise) : fmtDansDevise(v, devise)}
    </span>
  );
}

export function PastilleStatut({ statut }: { statut: StatutOp }) {
  return statut === "validee" ? (
    <Pill tone="ok">Validée</Pill>
  ) : (
    <Pill tone="warn">Brouillon</Pill>
  );
}

/** Points à compléter d’une opération, en petites pastilles */
export function PucesProblemes({ problemes }: { problemes: Probleme[] }) {
  const visibles = problemes.filter((p) => p.cle !== "valider");
  if (!visibles.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {visibles.map((p) => (
        <Pill
          key={`${p.cle}-${p.libelle}`}
          tone={p.cle === "question" ? "info" : "warn"}
          className="!text-[10.6px] !px-2 !py-px"
        >
          {p.libelle}
        </Pill>
      ))}
    </span>
  );
}
