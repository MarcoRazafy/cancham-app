import { Saillant } from "@/components/ui";
import { EnTeteCompta } from "@/components/compta/commun";
import { OngletRemise } from "@/components/compta/rapports/Remise";
import { contexteCompta, param, type Params } from "@/lib/compta/page";

const CHEMIN = "/admin/comptabilite/rapports";

export default async function RapportsCompta({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const { user, annee, annees, etat } = await contexteCompta(sp);

  return (
    <>
      <EnTeteCompta
        titre={
          <>
            Rapports &amp; <Saillant>remise</Saillant>
          </>
        }
        annee={annee}
        annees={annees}
        chemin={CHEMIN}
        profil={user.profilCompta}
      />

      <OngletRemise
        etat={etat}
        mois={param(sp, "mois")}
        profil={user.profilCompta}
      />
    </>
  );
}
