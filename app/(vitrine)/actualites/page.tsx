import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { CONTENEUR, TITRE_SECTION } from "@/components/public/CadreVitrine";
import { CarteActualite } from "@/components/public/CarteActualite";
import { Saillant } from "@/components/ui";
import { getActualitesPubliques } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Actualités",
  description:
    "Toutes les actualités de la Chambre de Commerce et de Coopération Canada–Madagascar : bilans, rencontres et prises de parole.",
  alternates: { canonical: "/actualites" },
};

export default async function ToutesLesActualites() {
  await connection();
  const actualites = await getActualitesPubliques(null);

  return (
    <main className="vitrine-claire w-full flex-1 bg-[#fafafa]!">
      <div className={`${CONTENEUR} py-10`}>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13.5px] text-muted hover:text-ink no-underline mb-6"
        >
          <ArrowLeft size={15} aria-hidden /> Accueil
        </Link>

        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <h1 className={TITRE_SECTION}>
              Ce qui se passe <Saillant>chez nous.</Saillant>
            </h1>
            <p className="m-0 mt-2.5 text-[17px] leading-[1.6] text-[#6b6b6b]">
              Bilans, rencontres, prises de parole — la chambre en mouvement.
            </p>
          </div>
          {actualites.length ? (
            <span className="text-[13px] text-faint">
              {actualites.length} actualité{actualites.length > 1 ? "s" : ""}
            </span>
          ) : null}
        </div>

        {actualites.length ? (
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {actualites.map((a) => (
              <CarteActualite key={a.id} actualite={a} />
            ))}
          </div>
        ) : (
          <p className="text-muted mt-10 mb-0">
            Aucune actualité publiée pour le moment.
          </p>
        )}
      </div>
    </main>
  );
}
