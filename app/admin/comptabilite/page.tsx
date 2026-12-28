import {
  FileSpreadsheet,
  Landmark,
  Plus,
  Scale,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Compteur,
  LienFleche,
  Panneau,
  Vide,
} from "@/components/admin/ui";
import { EnTeteCompta } from "@/components/compta/commun";
import {
  CarteTresorerie,
  CompteAFaire,
  LigneLien,
  LigneMois,
  LigneOperation,
} from "@/components/compta/tableau/Blocs";
import { GraphiqueMensuel } from "@/components/compta/tableau/GraphiqueMensuel";
import { BtnLink, Saillant } from "@/components/ui";
import { peutSaisir } from "@/lib/compta/acces";
import {
  controleMois,
  dernierRapprochement,
  ecartRapprochement,
  ETATS_FILTRE,
  estVerrouille,
  moisOuverts,
  nomTiers,
  parMois,
  problemes,
  soldeAu,
  totaux,
  tresorerie,
  tresorerieTotale,
} from "@/lib/compta/calculs";
import { fmtCompta, fmtEntier, MOIS_COURTS } from "@/lib/compta/format";
import { lienCompta } from "@/lib/compta/liens";
import { contexteCompta, type Params } from "@/lib/compta/page";

const OPERATIONS = "/admin/comptabilite/operations";
const RAPPORTS = "/admin/comptabilite/rapports";

export default async function TableauComptable({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { user, annee, annees, etat } = await contexteCompta(
    await searchParams,
  );
  const saisie = peutSaisir(user);
  const lien = (chemin: string, extra = {}) => lienCompta(chemin, annee, extra);

  const ops = etat.operations;
  const { recettes, depenses } = totaux(etat);
  const resultat = recettes - depenses;
  const recentes = [...ops]
    .sort(
      (a, b) => b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref),
    )
    .slice(0, 6);
  const aFaire = ETATS_FILTRE.filter((e) => e.cle).map((e) => ({
    ...e,
    n: ops.filter((o) => {
      const p = problemes(o);
      return e.cle === "todo" ? p.length > 0 : p.some((x) => x.cle === e.cle);
    }).length,
  }));
  const ouverts = moisOuverts(etat);
  const remis = Object.keys(etat.clotures)
    .filter((m) => m.startsWith(String(annee)))
    .sort();

  const nouvelle = saisie ? (
    <BtnLink variant="primary" href={lien(OPERATIONS, { nouvelle: 1 })}>
      <Plus size={16} aria-hidden /> Nouvelle opération
    </BtnLink>
  ) : null;

  return (
    <>
      <EnTeteCompta
        titre={
          <>
            Tableau <Saillant>comptable</Saillant>
          </>
        }
        annee={annee}
        annees={annees}
        chemin="/admin/comptabilite"
        profil={user.profilCompta}
        actions={nouvelle}
      />

      {ops.length ? (
        <div className="cascade grid grid-cols-1 gap-4 mb-6 sm:grid-cols-2 xl:grid-cols-4">
          <Compteur
            icone={<Landmark size={22} />}
            teinte="bleu"
            libelle="Trésorerie totale"
            valeur={
              <span className="text-[22px]">
                {fmtCompta(tresorerieTotale(etat))}
              </span>
            }
            detail={`Caisse Canada convertie à ${fmtEntier(etat.tauxCad)} Ar/$CA`}
          />
          <Compteur
            icone={<TrendingUp size={22} />}
            teinte="vert"
            libelle={`Recettes ${annee}`}
            valeur={<span className="text-[22px]">{fmtCompta(recettes)}</span>}
            detail="Comptes de classe 7"
          />
          <Compteur
            icone={<TrendingDown size={22} />}
            teinte="rouge"
            libelle={`Dépenses ${annee}`}
            valeur={<span className="text-[22px]">{fmtCompta(depenses)}</span>}
            detail="Comptes de classe 6, frais compris"
          />
          <Compteur
            icone={<Scale size={22} />}
            teinte={resultat < 0 ? "rouge" : "vert"}
            libelle="Résultat provisoire"
            valeur={
              <span
                className={`text-[22px] ${resultat < 0 ? "text-bad" : "text-success"}`}
              >
                {resultat > 0 ? "+ " : ""}
                {fmtCompta(resultat)}
              </span>
            }
            detail="Hors immobilisations et avances"
          />
        </div>
      ) : (
        <Panneau
          titre={
            <>
              Bienvenue dans la <Saillant>comptabilité</Saillant>
            </>
          }
          sousTitre={`Rien n’est encore saisi pour ${annee}`}
          teinte="degrade"
          className="mb-6"
        >
          <ol className="m-0 pl-5 flex flex-col gap-2 text-[13.6px] text-muted max-w-[70ch]">
            <li>Vérifiez les soldes au 1er janvier dans Réglages.</li>
            <li>
              Importez votre classeur Excel : chaque ligne des onglets Banque,
              MVola et Caisse devient une opération.
            </li>
            <li>
              Ou saisissez une première opération à la main. Les paiements
              confirmés sur la plateforme arrivent ici aussi, en brouillon.
            </li>
          </ol>
          <div className="flex flex-wrap gap-2.5 mt-5">
            {nouvelle}
            <BtnLink href={`${lien("/admin/comptabilite/reglages")}#import`}>
              <FileSpreadsheet size={15} aria-hidden /> Reprendre le classeur
              Excel
            </BtnLink>
          </div>
        </Panneau>
      )}

      <section aria-labelledby="soldes" className="mb-6">
        <h2 id="soldes" className="text-[18px] m-0 mb-3">
          Soldes par compte
        </h2>
        <div className="grid gap-3 grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {etat.tresoreries.map((t) => {
            const r = dernierRapprochement(etat, t.id);
            return (
              <CarteTresorerie
                key={t.id}
                tresorerie={t}
                solde={soldeAu(etat, t.id)}
                tauxCad={etat.tauxCad}
                rapprochement={r}
                ecart={r ? ecartRapprochement(etat, r) : null}
                href={lien(OPERATIONS, { tr: t.id })}
              />
            );
          })}
        </div>
      </section>

      {ops.length ? (
        <>
          <div className="grid gap-4 mb-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px] items-start">
            <Panneau
              titre={
                <>
                  Encaissements et <Saillant>décaissements</Saillant>
                </>
              }
              sousTitre={`Par mois, de ${MOIS_COURTS[0]} à ${MOIS_COURTS[parMois(etat).length - 1]} ${annee}`}
              teinte="degrade"
            >
              <GraphiqueMensuel mois={parMois(etat)} annee={annee} />
            </Panneau>

            <Panneau
              titre="À compléter"
              sousTitre="Avant de remettre le mois au comptable"
              teinte="rouge"
              corpsClassName="px-6 pb-4"
            >
              <ul className="m-0 p-0 list-none">
                {aFaire.map((e) => (
                  <LigneLien
                    key={e.cle}
                    href={lien(OPERATIONS, { etat: e.cle })}
                    fin={<CompteAFaire n={e.n} />}
                  >
                    <span
                      className={`text-[13.4px] ${e.cle === "todo" ? "font-semibold" : ""}`}
                    >
                      {e.libelle}
                    </span>
                  </LigneLien>
                ))}
              </ul>
            </Panneau>
          </div>

          <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-2 items-start">
            <Panneau
              titre={
                <>
                  Remise au <Saillant ton="vert">comptable</Saillant>
                </>
              }
              sousTitre={
                remis.length
                  ? `Déjà remis : ${remis.map((m) => MOIS_COURTS[Number(m.slice(5)) - 1]).join(", ")}`
                  : "Aucun mois remis pour l’instant"
              }
              teinte="vert"
              lien={{
                href: lien(RAPPORTS),
                libelle: "Dossiers mensuels",
              }}
              corpsClassName="px-6 pb-4"
            >
              {ouverts.length ? (
                <ul className="m-0 p-0 list-none">
                  {ouverts.map((m) => (
                    <LigneMois
                      key={m}
                      mois={m}
                      controle={controleMois(etat, m)}
                      href={lien(RAPPORTS, { mois: m })}
                    />
                  ))}
                </ul>
              ) : (
                <Vide>Tous les mois de l’exercice ont été remis.</Vide>
              )}
            </Panneau>

            <Panneau
              titre="Dernières opérations"
              sousTitre={`${ops.length} opération${ops.length > 1 ? "s" : ""} sur l’exercice`}
              teinte="bleu"
              action={
                <LienFleche href={lien(OPERATIONS)}>
                  Toutes les opérations
                </LienFleche>
              }
              corpsClassName="px-6 pb-4"
            >
              <ul className="m-0 p-0 list-none">
                {recentes.map((o) => (
                  <LigneOperation
                    key={o.id}
                    op={o}
                    tresorerie={tresorerie(etat, o.tresorerie)}
                    tiers={nomTiers(etat, o.tiersId)}
                    verrouille={estVerrouille(etat, o.date)}
                    href={lien(OPERATIONS, { op: o.id })}
                  />
                ))}
              </ul>
            </Panneau>
          </div>
        </>
      ) : null}
    </>
  );
}
