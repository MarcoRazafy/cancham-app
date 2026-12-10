import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import {
  CONTENEUR,
  TITRE_BLOC,
  TITRE_SECTION,
} from "@/components/public/CadreVitrine";
import { CarteEvenement } from "@/components/public/CarteEvenement";
import { Saillant } from "@/components/ui";
import { getEvenementsPublics } from "@/lib/queries";
import type { CanchamEvent } from "@/lib/types";

export const metadata: Metadata = {
  title: "Événements",
  description:
    "Tous les rendez-vous de la Chambre de Commerce et de Coopération Canada–Madagascar : les prochains événements et ceux qui ont déjà eu lieu.",
  alternates: { canonical: "/evenements" },
};

const GRILLE = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

// Événements passés regroupés par année, du plus récent au plus ancien
function parAnnee(evenements: CanchamEvent[]): [string, CanchamEvent[]][] {
  const annees = new Map<string, CanchamEvent[]>();
  for (const e of evenements) {
    const annee = e.date.slice(0, 4);
    annees.set(annee, [...(annees.get(annee) ?? []), e]);
  }
  return [...annees.entries()];
}

export default async function TousLesEvenements() {
  await connection();
  const { aVenir, passes } = await getEvenementsPublics();

  return (
    <main className="vitrine-claire w-full flex-1">
      <div className={`${CONTENEUR} py-10`}>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13.5px] text-muted hover:text-ink no-underline mb-6"
        >
          <ArrowLeft size={15} aria-hidden /> Accueil
        </Link>

        <h1 className={TITRE_SECTION}>
          Tous les <Saillant>rendez-vous</Saillant>
        </h1>
        <p className="text-[15px] text-muted m-0 mt-2.5">
          Des rencontres pour apprendre, échanger et créer des liens.
        </p>

        <section aria-labelledby="titre-a-venir" className="mt-10">
          <div className="flex items-baseline justify-between gap-4 flex-wrap mb-5">
            <h2 id="titre-a-venir" className={TITRE_BLOC}>
              À venir
            </h2>
            {aVenir.length ? (
              <span className="text-[13px] text-faint">
                {aVenir.length} rendez-vous
              </span>
            ) : null}
          </div>
          {aVenir.length ? (
            <div className={GRILLE}>
              {aVenir.map((e, i) => (
                <CarteEvenement key={e.id} evenement={e} index={i} enGrille />
              ))}
            </div>
          ) : (
            <p className="text-muted m-0">
              Aucun rendez-vous programmé pour le moment.
            </p>
          )}
        </section>

        {passes.length ? (
          <section aria-labelledby="titre-passes" className="mt-14">
            <div className="flex items-baseline justify-between gap-4 flex-wrap mb-5">
              <h2 id="titre-passes" className={TITRE_BLOC}>
                Événements passés
              </h2>
              <span className="text-[13px] text-faint">
                {passes.length} événement{passes.length > 1 ? "s" : ""}
              </span>
            </div>
            <div className="flex flex-col gap-10">
              {parAnnee(passes).map(([annee, liste]) => (
                <div key={annee}>
                  <h3 className="surtitre text-faint m-0 mb-4">{annee}</h3>
                  <div className={GRILLE}>
                    {liste.map((e, i) => (
                      <CarteEvenement
                        key={e.id}
                        evenement={e}
                        index={i}
                        enGrille
                        termine
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
