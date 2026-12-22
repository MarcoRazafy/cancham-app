import { Check, Minus, ShieldCheck } from "lucide-react";
import { ListeEquipe } from "@/components/admin/ListeEquipe";
import { EnTeteAdmin } from "@/components/admin/ui";
import { Card, Saillant } from "@/components/ui";
import { estAdministrateur } from "@/lib/autorisations";
import { getAdministrateurs } from "@/lib/queries-admin";
import { getCurrentUser } from "@/lib/session";

const DROITS: [string, boolean][] = [
  ["Membres, événements, paiements et ressources", true],
  ["Messagerie, journal et contenus du site", true],
  ["Ajouter quelqu’un à l’équipe ou retirer son accès", false],
  ["Changer le rôle d’un collègue", false],
];

export default async function AdminEquipe() {
  const [moi, admins] = await Promise.all([
    getCurrentUser("admin"),
    getAdministrateurs(),
  ]);
  const gere = estAdministrateur(moi);

  return (
    <>
      <EnTeteAdmin
        surtitre="Back-office"
        titre={
          <>
            Équipe &amp; <Saillant>accès</Saillant>
          </>
        }
      />

      <section className="mb-6">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-1">
          <div>
            <h2 className="m-0 text-[19px]">L’équipe</h2>
            <p className="m-0 mt-1 text-[13.4px] text-muted">
              {admins.length} compte{admins.length > 1 ? "s" : ""} avec accès au
              back-office
              {gere ? "" : " · seul un super admin peut ajouter quelqu’un"}
            </p>
          </div>
        </div>
        <ListeEquipe comptes={admins} moiId={moi.id} gere={gere} />
      </section>

      <Card className="p-0 overflow-hidden">
        <div className="flex items-center gap-2.5 px-6 pt-5 pb-3">
          <ShieldCheck size={18} className="text-accent" aria-hidden />
          <h2 className="m-0 text-[17px]">
            Qui peut faire <Saillant>quoi</Saillant>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="bg-surface-2 text-[12.5px] text-muted">
                <th scope="col" className="text-left font-medium px-6 py-2.5">
                  Action
                </th>
                <th scope="col" className="font-medium px-4 py-2.5 w-[140px]">
                  Super admin
                </th>
                <th scope="col" className="font-medium px-6 py-2.5 w-[140px]">
                  Admin
                </th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-t [&>tr]:border-line">
              {DROITS.map(([action, admin]) => (
                <tr key={action}>
                  <td className="px-6 py-3 text-ink">{action}</td>
                  <td className="px-4 py-3 text-center">
                    <Check
                      size={17}
                      className="inline text-success"
                      aria-label="Oui"
                    />
                  </td>
                  <td className="px-6 py-3 text-center">
                    {admin ? (
                      <Check
                        size={17}
                        className="inline text-success"
                        aria-label="Oui"
                      />
                    ) : (
                      <Minus
                        size={17}
                        className="inline text-faint"
                        aria-label="Non"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 px-6 py-4 border-t border-line text-[12.5px] text-faint">
          Un super admin ne peut ni retirer son propre accès ni changer son
          propre rôle : la plateforme en garde toujours au moins un.
        </p>
      </Card>
    </>
  );
}
