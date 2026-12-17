"use client";

import { equivalentCad } from "@/lib/devises";
import { useState } from "react";
import { billetComplet, prixBillet, type Billet } from "@/lib/billets-evenement";

export const premierBilletLibre = (billets: Billet[]) => billets.find((b) => !billetComplet(b)) ?? null;

// Choix du billet à l'inscription. Un seul billet : rien à choisir, il part en champ caché.
export function ChoixBillet({
  billets,
  initial,
  onChoix,
  tauxCad = null,
  afficherPlaces = true,
}: {
  billets: Billet[];
  /** Billet déjà choisi (fenêtre rouverte) ; sinon le premier qui a encore de la place */
  initial?: string;
  /** Le billet choisi, pour mettre à jour le total affiché à côté */
  onChoix?: (billet: Billet) => void;
  /** Taux Ar/$CA pour l'équivalent indicatif des prix */
  tauxCad?: number | null;
  /** « Plus que N places » : caché si l'événement n'affiche pas ses places (« Complet » reste) */
  afficherPlaces?: boolean;
}) {
  const [choisi, setChoisi] = useState(initial ?? premierBilletLibre(billets)?.id ?? "");
  if (billets.length === 1) return <input type="hidden" name="billet" value={billets[0].id} />;

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0">
      <legend className="text-[12.5px] font-semibold text-ink mb-1.5">Votre billet</legend>
      <div className="flex flex-col gap-2">
        {billets.map((b) => {
          const complet = billetComplet(b);
          const groupe = b.personnes > 1;
          // Billet de groupe : ce qu'il en reste se compte en billets (tables), pas en places
          const dispo = b.restantes === null ? null : groupe ? Math.floor(b.restantes / b.personnes) : b.restantes;
          const cad = equivalentCad(b.prix, tauxCad);
          return (
            <label
              key={b.id}
              className={`flex items-center justify-between gap-3 rounded-[var(--radius-s)] border border-line bg-surface px-3.5 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-accent-soft ${complet ? "opacity-55 cursor-not-allowed" : "cursor-pointer hover:border-faint"}`}
            >
              <span className="flex items-center gap-2.5 min-w-0 text-[13.5px] text-ink">
                <input
                  type="radio"
                  name="billet"
                  value={b.id}
                  required
                  disabled={complet}
                  checked={choisi === b.id}
                  onChange={() => {
                    setChoisi(b.id);
                    onChoix?.(b);
                  }}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{b.nom}</span>
                  {groupe ? (
                    <span className="block text-[12px] text-muted">Pour {b.personnes} personnes</span>
                  ) : null}
                  {complet ? (
                    <span className="block text-[12px] text-bad">Complet</span>
                  ) : afficherPlaces && dispo !== null && dispo <= 10 ? (
                    <span className="block text-[12px] text-muted">
                      Plus que {dispo} {groupe ? "billet" : "place"}
                      {dispo > 1 ? "s" : ""}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block text-[13px] font-semibold text-ink">{prixBillet(b.prix)}</span>
                {cad ? <span className="block text-[11.5px] text-muted">{cad}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
