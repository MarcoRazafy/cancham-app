import { tauxCadAffiche } from "@/lib/taux-cad";
import type { Metadata } from "next";
import { Montserrat, Open_Sans } from "next/font/google";
import { connection } from "next/server";
import { BarreFlottante } from "@/components/public/traversee/BarreFlottante";
import { Billet } from "@/components/public/traversee/Billet";
import { Defis } from "@/components/public/traversee/Defis";
import { DixAns } from "@/components/public/traversee/DixAns";
import { Final } from "@/components/public/traversee/Final";
import { Hero } from "@/components/public/traversee/Hero";
import { Interactions } from "@/components/public/traversee/Interactions";
import { Plateforme } from "@/components/public/traversee/Plateforme";
import { Programme } from "@/components/public/traversee/Programme";
import { Reservation } from "@/components/public/traversee/Reservation";
import { Solidaire } from "@/components/public/traversee/Solidaire";
import { getEvenementPublicDuJour } from "@/lib/queries";
import { prixPayantLePlusBas } from "@/lib/billets-evenement";
import { estTermine } from "@/lib/presences";
import { modesPublics } from "@/lib/reglements";
import { decompte, etatBilletterie, EVENEMENT } from "@/lib/traversee";
import "./traversee.css";
import "./sections.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  display: "swap",
});

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  display: "swap",
});

const DESCRIPTION = `${EVENEMENT.dateLisible}, Hôtel Carlton Antananarivo : une journée d’affaires et le Gala des 10 ans de la CanCham. Forum, écosystème de financement, Cap sur le Canada, deux défis à gagner.`;

export const metadata: Metadata = {
  title: "La Traversée — Gala des 10 ans",
  description: DESCRIPTION,
  alternates: { canonical: "/la-traversee" },
  openGraph: {
    title: "La Traversée — Gala des 10 ans · CanCham",
    description: `Une journée pour voir plus grand. Une nuit pour fêter 10 ans. ${EVENEMENT.dateLisible}, Hôtel Carlton.`,
    type: "website",
    images: [
      {
        url: "/traversee/partage.jpg?v=2027-02-19",
        width: 1200,
        height: 630,
        alt: "La Traversée — Une journée pour voir plus grand. Une nuit pour fêter 10 ans.",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
};

export default async function LaTraverseePage() {
  await connection();
  // L'événement du back-office qui a lieu le jour du gala porte la billetterie
  const evenement = await getEvenementPublicDuJour(
    EVENEMENT.dateGala.slice(0, 10),
  );
  // Billets individuels seulement : la table de 10 se réserve par e-mail (offre « Table »)
  const billets = (evenement?.billets?.public ?? []).filter(
    (b) => b.personnes === 1,
  );
  const afficherPlaces = evenement?.placesPubliques ?? true;
  const restantes = evenement
    ? Math.max(0, evenement.cap - evenement.inscrits)
    : 0;
  const etat = etatBilletterie(
    evenement
      ? {
          restantes,
          termine: estTermine({
            date: evenement.date,
            fin: evenement.fin ?? null,
          }),
          billets,
        }
      : null,
  );
  const prixPass = prixPayantLePlusBas(billets) || EVENEMENT.prixPass;
  // Billets payants réglables en ligne : leur prix atteint le minimum et un moyen de paiement est actif
  const enLigne = (
    await Promise.all(
      billets
        .filter((b) => b.prix > 0)
        .map(async (b) =>
          (await modesPublics(b.prix)).length > 0 ? b.id : null,
        ),
    )
  ).filter((id): id is string => id !== null);
  const compte = decompte();
  const tauxCad = await tauxCadAffiche();

  return (
    <main
      className={`page-traversee w-full flex-1 ${montserrat.variable} ${openSans.variable}`}
    >
      <Interactions />
      <Hero prixPass={prixPass} decompte={compte} etat={etat} />
      <Programme />
      <Defis />
      <Solidaire />
      <div className="vitrine-claire la-traversee">
        <Plateforme decompte={compte} />
      </div>
      <DixAns />
      <Billet
        prixPass={prixPass}
        tauxCad={tauxCad}
        etat={etat}
        restantes={restantes}
        afficherPlaces={afficherPlaces}
      />
      {etat === "ouvert" ? <BarreFlottante prixPass={prixPass} /> : null}
      <div className="vitrine-claire la-traversee">
        <Final prixPass={prixPass} decompte={compte} etat={etat} />
        {evenement && etat === "ouvert" ? (
          <Reservation
            billetterie={{
              id: evenement.id,
              billets,
              restantes,
              afficherPlaces,
              enLigne,
            }}
            tauxCad={tauxCad}
          />
        ) : null}
      </div>
    </main>
  );
}
