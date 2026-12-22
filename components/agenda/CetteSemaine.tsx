import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui";
import { fmtHeure, type ElementAgenda } from "@/lib/agenda";
import { parseISO } from "@/lib/format";

// Vue d’ensemble du membre : les sept prochains jours, une pastille de date par élément.
export function CetteSemaine({
  elements,
  aujourdhui,
}: {
  elements: ElementAgenda[];
  aujourdhui: string;
}) {
  return (
    <Card className="p-6 h-full">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="text-[17px] m-0">Cette semaine</h2>
        <Link
          href="/membre/agenda"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent no-underline hover:underline"
        >
          Agenda <ArrowRight size={14} />
        </Link>
      </div>

      {elements.length ? (
        <ul className="m-0 p-0 list-none">
          {elements.map((e) => {
            const d = parseISO(e.jour);
            const mois = d
              .toLocaleDateString("fr-FR", { month: "short" })
              .replace(".", "")
              .toUpperCase();
            const echeance = e.type === "echeance";
            return (
              <li key={e.id} className="border-t border-line first:border-t-0">
                <Link
                  href={
                    e.href ?? `/membre/agenda?date=${e.jour}&jour=${e.jour}`
                  }
                  className="flex items-start gap-3 py-3 no-underline group"
                >
                  <span
                    className={`w-11 shrink-0 rounded-[10px] py-1.5 text-center leading-none ${
                      echeance
                        ? "bg-success-soft text-success-strong"
                        : "bg-accent-soft text-accent-strong"
                    } ${e.jour === aujourdhui ? "ring-2 ring-accent/40" : ""}`}
                  >
                    <span className="block text-[16px] font-extrabold tabular-nums">
                      {d.getDate()}
                    </span>
                    <span className="block mt-0.5 text-[9.5px] font-bold tracking-wide">
                      {mois}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span
                      className={`block text-[13.8px] font-semibold truncate group-hover:text-accent ${
                        e.urgent ? "text-bad" : "text-ink"
                      }`}
                    >
                      {e.titre}
                    </span>
                    <span className="block text-[12.5px] text-muted truncate">
                      {[
                        e.debut ? fmtHeure(e.debut) : "Journée",
                        e.lieu,
                        e.detail,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 text-[13.5px] text-muted py-2">
          Rien de prévu cette semaine.{" "}
          <Link href="/membre/agenda" className="text-accent font-semibold">
            Ajouter un rappel
          </Link>
        </p>
      )}
    </Card>
  );
}
