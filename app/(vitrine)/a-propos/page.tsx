import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { CONTENEUR, TITRE_BLOC, TITRE_GRAS } from "@/components/public/CadreVitrine";

const PORTFOLIO = "https://twinsdev.ucan-mih.com";

const DEVELOPPEURS = [
  "RAZAFIMAMONJY Faneva Loic",
  "RAZAFIMAMONJY Fahendrena Marco",
];

export const metadata: Metadata = {
  title: "À propos",
  description:
    "La plateforme CanCham Connect de la Chambre de Commerce et de Coopération Canada–Madagascar, conçue et développée par TwinsDev.",
  alternates: { canonical: "/a-propos" },
};

export default function AProposPage() {
  return (
    <main className="vitrine-claire w-full flex-1">
      <div className={`${CONTENEUR} py-10`}>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13.5px] text-muted hover:text-ink no-underline mb-6"
        >
          <ArrowLeft size={15} aria-hidden /> Accueil
        </Link>

        <article className="max-w-[760px]">
          <span className="surtitre text-marque-vert">À propos</span>
          <h1
            className={`${TITRE_GRAS} text-[clamp(28px,4vw,42px)] m-0 mt-2.5`}
          >
            CanCham Connect
          </h1>

          <div className="mt-5 flex flex-col gap-4 text-[16px] leading-[1.75] text-muted">
            <p className="m-0">
              CanCham Connect est la plateforme de la Chambre de Commerce et de
              Coopération Canada–Madagascar. Le site public présente la chambre,
              ses événements et ses actualités, et permet de demander une
              adhésion.
            </p>
            <p className="m-0">
              Les membres y retrouvent l’annuaire, leurs rendez-vous et leurs
              échanges, et peuvent régler leur cotisation en ligne. L’équipe de
              la CanCham gère depuis le back-office les adhésions, les
              événements, la facturation et la comptabilité.
            </p>
          </div>

          <section
            aria-labelledby="titre-conception"
            className="mt-10 rounded-[var(--radius-l)] border border-line bg-surface px-6 py-7 sm:px-8"
          >
            <h2 id="titre-conception" className={TITRE_BLOC}>
              Conception et développement
            </h2>
            <p className="m-0 mt-3 text-[15.5px] leading-relaxed text-muted">
              La conception, le design et le développement de la plateforme
              CanCham Connect ont été réalisés par{" "}
              <strong className="text-ink">TwinsDev</strong> :
            </p>
            <ul className="list-none m-0 mt-4 p-0 flex flex-col gap-2">
              {DEVELOPPEURS.map((nom) => (
                <li
                  key={nom}
                  className="text-[15.5px] font-semibold text-ink pl-3.5 border-l-2 border-marque-vert"
                >
                  {nom}
                </li>
              ))}
            </ul>
            <p className="m-0 mt-5 text-[14.5px] text-muted">
              Portfolio :{" "}
              <a
                href={PORTFOLIO}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-marque-vert no-underline hover:underline"
              >
                twinsdev.ucan-mih.com
                <ArrowUpRight size={14} aria-hidden />
                <span className="sr-only">(nouvel onglet)</span>
              </a>
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
