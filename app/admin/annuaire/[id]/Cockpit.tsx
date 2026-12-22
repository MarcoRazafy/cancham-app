import type { ReactNode } from "react";
import type { AccesMembre } from "@/lib/acces-membres";
import { fmtJour } from "@/lib/agenda";
import {
  type FormuleId,
  cotisationAnnuelle,
  fmtMontant,
  libelleFormule,
} from "@/lib/membership";
import type { Invoice } from "@/lib/types";

const STATUTS: Record<string, string> = {
  a_jour: "À jour",
  en_attente: "En attente de paiement",
  en_retard: "En retard",
  candidature: "Candidature",
  refusee: "Refusée",
};

const ACCES: Record<AccesMembre["etat"], string> = {
  actif: "Accès actif",
  invite: "Invitation envoyée",
  a_envoyer: "Invitation à envoyer",
  sans_contact: "Aucun contact e-mail",
};

// Bandeau de synthèse de l’onglet « Suivi de l’équipe » : quatre cartes
// vitrées sur fond marine, lisibles d’un coup d’œil.
export function Cockpit({
  statut,
  detail,
  formule,
  dernierReglement,
  renouvellement,
  enAttente,
  acces,
  maintenant,
}: {
  statut: string;
  detail: string;
  formule: FormuleId | null;
  dernierReglement: string | null;
  renouvellement: string | null;
  enAttente: Invoice[];
  acces: AccesMembre;
  /** Instant de référence (ms), fourni par la page */
  maintenant: number;
}) {
  const ecoule =
    dernierReglement && renouvellement
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((maintenant - Date.parse(dernierReglement)) /
                (Date.parse(renouvellement) - Date.parse(dernierReglement))) *
                100,
            ),
          ),
        )
      : null;
  const parDevise = new Map<Invoice["devise"], number>();
  for (const f of enAttente)
    parDevise.set(f.devise, (parDevise.get(f.devise) ?? 0) + f.montant);

  return (
    <section
      aria-label="Synthèse du suivi"
      className="rounded-[20px] bg-[linear-gradient(135deg,#0f1d2c,#16304f)] p-4 sm:p-5 text-white shadow-[0_12px_32px_rgba(15,29,44,0.18)]"
    >
      <div className="grid gap-3 grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-4">
        <Tuile titre="Statut">
          <div className="text-[19px] font-bold">
            {STATUTS[statut] ?? statut}
          </div>
          {ecoule !== null ? (
            <>
              <div
                className="mt-3 h-1.5 rounded-full bg-white/15 overflow-hidden"
                role="progressbar"
                aria-valuenow={ecoule}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Part de l’année de cotisation écoulée"
              >
                <div
                  className="h-full rounded-full bg-white/85"
                  style={{ width: `${ecoule}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[11.5px] text-white/65">
                <span>{fmtJour(dernierReglement!)}</span>
                <span>{fmtJour(renouvellement!)}</span>
              </div>
            </>
          ) : (
            <p className="m-0 mt-1.5 text-[12.5px] text-white/70">{detail}</p>
          )}
        </Tuile>
        <Tuile titre="Cotisation">
          <div className="text-[19px] font-bold">
            {cotisationAnnuelle(formule)}
          </div>
          <p className="m-0 mt-1.5 text-[12.5px] text-white/70">
            {libelleFormule(formule)}
          </p>
        </Tuile>
        <Tuile titre="Factures en attente">
          <div className="text-[19px] font-bold">
            {parDevise.size
              ? [...parDevise].map(([d, t]) => fmtMontant(t, d)).join(" · ")
              : "Aucune"}
          </div>
          <p className="m-0 mt-1.5 text-[12.5px] text-white/70">
            {enAttente.length
              ? `${enAttente.length} facture${enAttente.length > 1 ? "s" : ""} à régler`
              : "Tout est réglé"}
          </p>
        </Tuile>
        <Tuile titre="Accès plateforme">
          <div className="text-[19px] font-bold">{ACCES[acces.etat]}</div>
          <p className="m-0 mt-1.5 text-[12.5px] text-white/70 [overflow-wrap:anywhere]">
            {acces.contact?.email ?? "Ajoutez un contact avec e-mail"}
          </p>
        </Tuile>
      </div>
    </section>
  );
}

function Tuile({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="rounded-[14px] border border-white/14 bg-white/7 backdrop-blur-sm px-4 py-3.5">
      <div className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-white/60 mb-1.5">
        {titre}
      </div>
      {children}
    </div>
  );
}
