import type { Decompte } from "@/lib/traversee";

const deux = (n: number) => String(n).padStart(2, "0");

export function Compte({
  decompte,
  libelle,
  className = "compte",
}: {
  decompte: Decompte;
  libelle?: string;
  className?: string;
}) {
  return (
    <div
      className={className}
      role={libelle ? "group" : undefined}
      aria-label={libelle}
      aria-hidden={libelle ? undefined : true}
    >
      <div>
        <b data-cd="j">{decompte.j}</b>
        <small>JOURS</small>
      </div>
      <div>
        <b data-cd="h">{deux(decompte.h)}</b>
        <small>HEURES</small>
      </div>
      <div>
        <b data-cd="m">{deux(decompte.m)}</b>
        <small>MIN</small>
      </div>
      <div>
        <b data-cd="s">{deux(decompte.s)}</b>
        <small>SEC</small>
      </div>
    </div>
  );
}
