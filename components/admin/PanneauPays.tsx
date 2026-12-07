import type { ReactNode } from "react";
import { Globe } from "lucide-react";
import { Panneau, Vide } from "@/components/admin/ui";
import { Saillant } from "@/components/ui";
import { partsEntieres, type RepartitionPays } from "@/lib/origine-pays";

const membres = (n: number) => `${n} membre${n > 1 ? "s" : ""}`;

interface Part {
  cle: string;
  nom: string;
  n: number;
  part: number;
  couleur: string;
  drapeau?: ReactNode;
}

export function PanneauPays({ repartition }: { repartition: RepartitionPays }) {
  const { madagascar, canada, autres } = repartition;
  const total = madagascar + canada + autres;
  const [partMg, partCa, partAutres] = partsEntieres([
    madagascar,
    canada,
    autres,
  ]);

  const pays: Part[] = [
    {
      cle: "madagascar",
      nom: "Madagascar",
      n: madagascar,
      part: partMg,
      couleur: "bg-success",
      drapeau: <DrapeauMadagascar />,
    },
    {
      cle: "canada",
      nom: "Canada",
      n: canada,
      part: partCa,
      couleur: "bg-accent",
      drapeau: <DrapeauCanada />,
    },
  ];
  const segments: Part[] = [
    ...pays,
    {
      cle: "autres",
      nom: "Autres pays",
      n: autres,
      part: partAutres,
      couleur: "bg-faint",
    },
  ].filter((s) => s.n > 0);
  const resume = segments
    .map((s) => `${s.nom} : ${membres(s.n)} (${s.part} %)`)
    .join(", ");

  return (
    <Panneau
      titre={
        <>
          Membres par <Saillant>pays</Saillant>
        </>
      }
      sousTitre={`${membres(total)}, candidatures exclues`}
      teinte="degrade"
    >
      {total ? (
        <>
          <dl className="m-0 grid grid-cols-2 gap-3">
            {pays.map((p) => (
              <div
                key={p.cle}
                className="rounded-[var(--radius-m)] border border-line bg-surface-2 px-3.5 py-3"
              >
                <dt className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  {p.drapeau}
                  {p.nom}
                </dt>
                <dd className="m-0 mt-2.5">
                  <span className="titre block text-[30px] leading-none text-ink tabular-nums">
                    {p.n}
                  </span>
                  <span className="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted tabular-nums">
                    <span
                      aria-hidden
                      className={`h-2 w-2 shrink-0 rounded-full ${p.couleur}`}
                    />
                    {p.part} %
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          <div
            role="img"
            aria-label={resume}
            className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          >
            {segments.map((s) => (
              <span
                key={s.cle}
                className={`h-full ${s.couleur}`}
                style={{ flexGrow: s.n, flexBasis: 0 }}
              />
            ))}
          </div>

          {autres ? (
            <p className="m-0 mt-3 flex items-center gap-1.5 text-[12.5px] text-muted tabular-nums">
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full bg-faint"
              />
              Autres pays : {membres(autres)} ({partAutres} %)
            </p>
          ) : null}
        </>
      ) : (
        <Vide icone={<Globe size={26} />}>Aucun membre pour l’instant.</Vide>
      )}
    </Panneau>
  );
}

function DrapeauMadagascar() {
  return (
    <svg
      viewBox="0 0 30 20"
      aria-hidden
      className="h-3.5 w-[21px] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(15,29,44,0.12)]"
    >
      <rect width="30" height="20" fill="#007e3a" />
      <rect width="30" height="10" fill="#fc3d32" />
      <rect width="10" height="20" fill="#ffffff" />
    </svg>
  );
}

function DrapeauCanada() {
  return (
    <svg
      viewBox="0 0 80 40"
      aria-hidden
      className="h-3.5 w-7 shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(15,29,44,0.12)]"
    >
      <rect width="80" height="40" fill="#ffffff" />
      <rect width="20" height="40" fill="#d52b1e" />
      <rect x="60" width="20" height="40" fill="#d52b1e" />
      <polygon
        fill="#d52b1e"
        points="40,6 43,13 47,11 45,21 51,16 52,19 57,18 55,24 58,26 49,32 50,35 41,33 41,38 39,38 39,33 30,35 31,32 22,26 25,24 23,18 28,19 29,16 35,21 33,11 37,13"
      />
    </svg>
  );
}
