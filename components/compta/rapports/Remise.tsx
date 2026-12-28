// Onglet « Remise au comptable » : dossier du mois et suivi des remises.

import Link from "next/link";
import type { ReactNode } from "react";
import { Check, Download, FolderArchive, Inbox, Lock } from "lucide-react";
import { FiltresAuto } from "@/components/FiltresAuto";
import { Panneau, Vide } from "@/components/admin/ui";
import { Banner, BtnLink, Card, Pill } from "@/components/ui";
import { Montant } from "@/components/compta/commun";
import {
  BoutonRemettre,
  BoutonRouvrir,
} from "@/components/compta/rapports/ActionsRapports";
import { estComptable, peutValider } from "@/lib/compta/acces";
import { controleMois, moisAvecOperations } from "@/lib/compta/calculs";
import { fmtJour, fmtMois } from "@/lib/compta/format";
import { lienCompta } from "@/lib/compta/liens";
import type { EtatCompta, ProfilCompta } from "@/lib/compta/types";

const SELECT =
  "rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2 text-[13.4px] outline-none focus:border-accent";

const TELECHARGER =
  "btn-contour btn-contour-sm text-ink no-underline hover:bg-surface-2";

function Etape({
  rang,
  ok,
  titre,
  detail,
  action,
}: {
  rang: number;
  ok: boolean;
  titre: ReactNode;
  detail: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-3.5 border-b border-line last:border-b-0">
      <span
        className={`mt-0.5 w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[11.5px] font-bold ${
          ok ? "bg-success text-white" : "border-2 border-line text-faint"
        }`}
      >
        {ok ? <Check size={14} aria-label="Fait" /> : rang}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-[14px] text-ink font-semibold">{titre}</b>
        <span className="block text-[12.8px] text-muted mt-0.5">{detail}</span>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </li>
  );
}

export function OngletRemise({
  etat,
  mois: moisDemande,
  profil,
}: {
  etat: EtatCompta;
  mois: string;
  profil: ProfilCompta;
}) {
  const annee = etat.annee;
  const tous = moisAvecOperations(etat);
  const ouvertureOps = lienCompta("/admin/comptabilite/operations", annee);

  if (!tous.length) {
    return (
      <Card>
        <Vide icone={<Inbox size={26} />}>
          Aucune opération pour l’exercice {annee}.
          <BtnLink href={ouvertureOps} sm className="mt-2">
            Aller aux opérations
          </BtnLink>
        </Vide>
      </Card>
    );
  }

  const mois = tous.includes(moisDemande)
    ? moisDemande
    : (tous.find((m) => !etat.clotures[m]) ?? tous[tous.length - 1]);
  const c = controleMois(etat, mois);
  const remis = etat.clotures[mois];
  const libelle = fmtMois(mois);
  const user = { profilCompta: profil };
  const nbAFaire = c.aCompleter.length;
  // Après une remise ou une réouverture, on revient sur ce même mois
  const retour = lienCompta("/admin/comptabilite/rapports", annee, { mois });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] items-start">
      <Panneau
        titre="Dossier du mois"
        sousTitre="Opérations complètes et comptes rapprochés avant la remise"
        teinte="degrade"
        action={
          <FiltresAuto className="flex items-center gap-2">
            {annee !== new Date().getFullYear() ? (
              <input type="hidden" name="annee" value={annee} />
            ) : null}
            <select
              name="mois"
              defaultValue={mois}
              aria-label="Mois"
              className={SELECT}
            >
              {tous.map((m) => (
                <option key={m} value={m}>
                  {fmtMois(m)}
                  {etat.clotures[m] ? " · remis" : ""}
                </option>
              ))}
            </select>
          </FiltresAuto>
        }
      >
        {remis ? (
          <div className="mb-3">
            <Banner tone="ok" icon={<Lock size={16} />}>
              <b>
                {libelle.charAt(0).toUpperCase() + libelle.slice(1)} remis au
                comptable le {fmtJour(remis)}.
              </b>{" "}
              Ses opérations ne peuvent plus être modifiées.
            </Banner>
          </div>
        ) : null}

        <ol className="list-none m-0 p-0">
          <Etape
            rang={1}
            ok={nbAFaire === 0}
            titre={
              nbAFaire
                ? `${nbAFaire} opération${nbAFaire > 1 ? "s" : ""} à compléter`
                : `Les ${c.operations.length} opérations sont complètes`
            }
            detail="Chaque ligne doit avoir son compte, son activité, sa pièce si elle a une référence externe, et être validée."
            action={
              nbAFaire ? (
                <BtnLink
                  sm
                  href={lienCompta("/admin/comptabilite/operations", annee, {
                    etat: "todo",
                    mois,
                  })}
                >
                  Compléter
                </BtnLink>
              ) : undefined
            }
          />
          {c.tresoreries.map((t, i) => (
            <Etape
              key={t.tresorerie.id}
              rang={i + 2}
              ok={t.ok}
              titre={`Rapprochement ${t.tresorerie.nom}`}
              detail={
                t.rapprochement ? (
                  t.ok ? (
                    `Concordant au ${fmtJour(t.rapprochement.date)}`
                  ) : (
                    <>
                      Écart de{" "}
                      <Montant
                        v={t.ecart ?? 0}
                        devise={t.tresorerie.devise}
                        className="font-semibold text-bad"
                      />{" "}
                      au {fmtJour(t.rapprochement.date)}
                    </>
                  )
                ) : (
                  `Saisissez le solde réel au ${fmtJour(c.finDeMois)} (relevé, MVola ou comptage de caisse)`
                )
              }
              action={
                remis || t.ok ? undefined : (
                  <BtnLink
                    sm
                    href={lienCompta("/admin/comptabilite/operations", annee, {
                      rapprocher: t.tresorerie.id,
                      au: c.finDeMois,
                    })}
                  >
                    Saisir
                  </BtnLink>
                )
              }
            />
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-2.5 mt-4">
          <a
            href={`/api/compta/export?mois=${mois}`}
            className={TELECHARGER}
            download
          >
            <Download size={14} aria-hidden /> Dossier de {libelle}
          </a>
          {remis ? (
            estComptable(user) ? (
              <BoutonRouvrir mois={mois} libelle={libelle} retour={retour} />
            ) : null
          ) : peutValider(user) ? (
            c.pret ? (
              <BoutonRemettre
                mois={mois}
                libelle={libelle}
                retour={retour}
                operations={c.operations.length}
              />
            ) : (
              <span className="text-[12.5px] text-faint">
                Terminez les étapes ci-dessus pour remettre le mois.
              </span>
            )
          ) : null}
        </div>
        <p className="m-0 mt-4 text-[12.5px] text-muted max-w-[70ch]">
          Le dossier contient un classeur Excel (synthèse, écritures, un journal
          par compte, balance, compte de résultat, grand livre), les écritures
          en CSV pour le logiciel du cabinet, et les pièces justificatives
          nommées d’après leur numéro.
        </p>
      </Panneau>

      <Panneau
        titre={`Suivi des remises ${annee}`}
        sousTitre="Un dossier par mois, puis le dossier annuel"
        teinte="bleu"
        corpsClassName="px-0 pb-5"
      >
        <table className="w-full border-collapse text-[13.3px]">
          <thead>
            <tr className="bg-surface-2">
              <th className="surtitre text-faint font-semibold text-left px-6 py-2.5 border-y border-line">
                Mois
              </th>
              <th className="surtitre text-faint font-semibold text-right px-3 py-2.5 border-y border-line">
                Opérations
              </th>
              <th className="surtitre text-faint font-semibold text-left px-6 py-2.5 border-y border-line">
                État
              </th>
            </tr>
          </thead>
          <tbody>
            {tous.map((m) => {
              const k = m === mois ? c : controleMois(etat, m);
              const courant = m === mois;
              return (
                <tr
                  key={m}
                  className={`border-b border-line ${courant ? "bg-accent-soft/40" : "hover:bg-surface-2"}`}
                >
                  <td className="px-6 py-2.5">
                    <Link
                      href={lienCompta("/admin/comptabilite/rapports", annee, {
                        mois: m,
                      })}
                      aria-current={courant ? "true" : undefined}
                      className={`no-underline first-letter:uppercase inline-block ${courant ? "font-semibold text-accent" : "text-ink hover:text-accent"}`}
                    >
                      {fmtMois(m)}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                    {k.operations.length}
                  </td>
                  <td className="px-6 py-2.5">
                    {etat.clotures[m] ? (
                      <Pill
                        tone="ok"
                        icon={<Check size={11} aria-hidden />}
                        className="whitespace-nowrap"
                      >
                        Remis le {fmtJour(etat.clotures[m])}
                      </Pill>
                    ) : k.pret ? (
                      <Pill tone="info">Prêt à remettre</Pill>
                    ) : (
                      <Pill tone="warn">
                        {k.aCompleter.length
                          ? `${k.aCompleter.length} à compléter`
                          : "À rapprocher"}
                      </Pill>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="px-6 pt-4">
          <a
            href={`/api/compta/export?annee=${annee}`}
            className={TELECHARGER}
            download
          >
            <FolderArchive size={14} aria-hidden /> Dossier annuel {annee}
          </a>
        </div>
      </Panneau>
    </div>
  );
}
