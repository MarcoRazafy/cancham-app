// Blocs du tableau comptable (composants serveur).

import Link from "next/link";
import { Check, ChevronRight, Lock } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { Montant, PastilleStatut } from "@/components/compta/commun";
import { concordant, type ControleMois } from "@/lib/compta/calculs";
import { fmtCompta, fmtJour, fmtMois } from "@/lib/compta/format";
import type { Operation, Rapprochement, Tresorerie } from "@/lib/compta/types";

/** Solde d’un compte de trésorerie et état de son dernier rapprochement */
export function CarteTresorerie({
  tresorerie: t,
  solde,
  tauxCad,
  rapprochement,
  ecart,
  href,
}: {
  tresorerie: Tresorerie;
  solde: number;
  tauxCad: number;
  rapprochement: Rapprochement | undefined;
  ecart: number | null;
  href: string;
}) {
  return (
    <Link href={href} className="no-underline block h-full group">
      <Card className="carte-filet filet-degrade h-full p-4 flex flex-col gap-2 transition-colors group-hover:border-faint">
        <span className="flex items-start justify-between gap-2">
          <span className="text-[13.2px] font-semibold text-ink leading-snug">
            {t.nom}
          </span>
          <ChevronRight
            size={16}
            aria-hidden
            className="shrink-0 mt-0.5 text-faint group-hover:text-accent"
          />
        </span>
        <span className="font-mono text-[11.5px] text-faint">
          {t.compte} · {t.devise === "CAD" ? "$CA" : "ariary"}
        </span>
        <span className="titre block text-[22px] leading-tight text-ink tabular-nums">
          <Montant v={solde} devise={t.devise} />
        </span>
        {t.devise === "CAD" ? (
          <span className="text-[12px] text-muted tabular-nums -mt-1">
            ≈ {fmtCompta(solde * tauxCad)}
          </span>
        ) : null}
        <span className="mt-auto pt-1">
          {!rapprochement || ecart === null ? (
            <Pill tone="muted">Pas encore rapproché</Pill>
          ) : concordant(ecart) ? (
            <Pill tone="ok" icon={<Check size={10} strokeWidth={2.5} />}>
              Rapproché au {fmtJour(rapprochement.date).slice(0, 5)}
            </Pill>
          ) : (
            <Pill tone="warn">
              Écart {fmtCompta(ecart, t.devise)} au{" "}
              {fmtJour(rapprochement.date).slice(0, 5)}
            </Pill>
          )}
        </span>
      </Card>
    </Link>
  );
}

/** Ligne cliquable d’une liste de panneau (≥ 44 px de haut) */
export function LigneLien({
  href,
  children,
  fin,
}: {
  href: string;
  children: React.ReactNode;
  fin?: React.ReactNode;
}) {
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        href={href}
        className="flex items-center gap-3 min-h-[46px] py-2 -mx-2 px-2 rounded-[var(--radius-s)] no-underline text-ink hover:bg-surface-2"
      >
        <span className="min-w-0 flex-1">{children}</span>
        {fin}
        <ChevronRight size={15} aria-hidden className="shrink-0 text-faint" />
      </Link>
    </li>
  );
}

export function CompteAFaire({ n }: { n: number }) {
  return n ? (
    <Pill tone="warn" className="tabular-nums">
      {n}
    </Pill>
  ) : (
    <Pill tone="ok" icon={<Check size={10} strokeWidth={2.5} />}>
      0
    </Pill>
  );
}

/** État d’un mois à remettre au comptable */
export function EtatRemise({ controle }: { controle: ControleMois }) {
  if (controle.pret) return <Pill tone="info">Prêt à remettre</Pill>;
  const manque = controle.tresoreries.filter((t) => !t.ok).length;
  return (
    <span className="inline-flex flex-wrap justify-end gap-1">
      {controle.aCompleter.length ? (
        <Pill tone="warn" className="tabular-nums">
          {controle.aCompleter.length} à compléter
        </Pill>
      ) : null}
      {manque ? (
        <Pill tone="muted" className="tabular-nums">
          {manque} rapprochement{manque > 1 ? "s" : ""}
        </Pill>
      ) : null}
    </span>
  );
}

export function LigneMois({
  mois,
  controle,
  href,
}: {
  mois: string;
  controle: ControleMois;
  href: string;
}) {
  return (
    <LigneLien href={href} fin={<EtatRemise controle={controle} />}>
      <span className="block text-[13.6px] font-semibold capitalize whitespace-nowrap">
        {fmtMois(mois)}
      </span>
      <span className="block text-[12.3px] text-muted tabular-nums whitespace-nowrap">
        {controle.operations.length} opération
        {controle.operations.length > 1 ? "s" : ""}
      </span>
    </LigneLien>
  );
}

/** Opération récente : date, libellé, compte, montant signé, statut */
export function LigneOperation({
  op,
  tresorerie,
  tiers,
  verrouille,
  href,
}: {
  op: Operation;
  tresorerie: Tresorerie | undefined;
  tiers: string;
  verrouille: boolean;
  href: string;
}) {
  const devise = tresorerie?.devise ?? "MGA";
  return (
    <LigneLien
      href={href}
      fin={
        <span className="flex flex-col items-end gap-1 shrink-0">
          <span
            className={`text-[13.4px] font-semibold tabular-nums whitespace-nowrap ${
              op.sens === "entree" ? "text-success" : "text-ink"
            }`}
          >
            {op.sens === "entree" ? "+ " : "− "}
            {fmtCompta(op.montant, devise)}
          </span>
          <PastilleStatut statut={op.statut} />
        </span>
      }
    >
      <span className="block text-[13.4px] font-semibold truncate">
        {op.libelle}
      </span>
      <span className="flex items-center gap-1.5 text-[12.2px] text-muted min-w-0">
        <span className="tabular-nums shrink-0">{fmtJour(op.date)}</span>
        {verrouille ? (
          <Lock size={11} aria-label="Mois remis au comptable" />
        ) : null}
        <span aria-hidden>·</span>
        <span className="truncate">
          {[tresorerie?.nom, tiers].filter(Boolean).join(" · ")}
        </span>
      </span>
    </LigneLien>
  );
}
