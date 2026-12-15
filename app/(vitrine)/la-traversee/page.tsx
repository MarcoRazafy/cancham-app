import { tauxCadAffiche } from "@/lib/taux-cad";
import type { Metadata } from "next";
import { Montserrat, Open_Sans } from "next/font/google";
import { connection } from "next/server";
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
import { getProchainEvenementIntitule } from "@/lib/queries";
import { basePlateforme, decompte, EVENEMENT } from "@/lib/traversee";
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
  const evenement = await getProchainEvenementIntitule(EVENEMENT.nom);
  const prixPass =
    evenement && evenement.prixPublic > 0
      ? evenement.prixPublic
      : EVENEMENT.prixPass;
  const compte = decompte();
  const tauxCad = await tauxCadAffiche();

  return (
    <main
      className={`page-traversee w-full flex-1 ${montserrat.variable} ${openSans.variable}`}
    >
      <Interactions />
      <Hero prixPass={prixPass} decompte={compte} />
      <Programme />
      <Defis />
      <Solidaire />
      <div className="vitrine-claire la-traversee">
        <Plateforme decompte={compte} />
      </div>
      <DixAns />
      <Billet prixPass={prixPass} tauxCad={tauxCad} />
      <div className="vitrine-claire la-traversee">
        <Final prixPass={prixPass} decompte={compte} />
        <Reservation
          plateforme={basePlateforme(process.env.TRAVERSEE_PLATEFORME_URL)}
          prixPass={prixPass}
        />
      </div>
    </main>
  );
}
