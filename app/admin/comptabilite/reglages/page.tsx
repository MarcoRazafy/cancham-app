import { CalendarPlus, FileSpreadsheet, Lock, Search } from "lucide-react";
import { Panneau } from "@/components/admin/ui";
import { EnTeteCompta } from "@/components/compta/commun";
import { ChampClasseur } from "@/components/compta/reglages/ChampClasseur";
import { Field, SubmitButton } from "@/components/form-bits";
import { INPUT } from "@/components/style-champs";
import { Pill, Saillant, TableWrap, Td, Th } from "@/components/ui";
import {
  ajouterSousCompte,
  enregistrerParametres,
  importerClasseur,
  ouvrirExerciceSuivant,
} from "@/lib/actions/compta-reglages";
import { estComptable, peutValider } from "@/lib/compta/acces";
import { soldeAu } from "@/lib/compta/calculs";
import { fmtCompta, fmtDansDevise, normaliser } from "@/lib/compta/format";
import { lienCompta } from "@/lib/compta/liens";
import { contexteCompta, param, type Params } from "@/lib/compta/page";
import { CLASSES_PCG } from "@/lib/compta/reference";
import { prisma } from "@/lib/db";

const CHEMIN = "/admin/comptabilite/reglages";

export default async function ReglagesCompta({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const { user, annee, annees, etat } = await contexteCompta(sp);
  const comptable = estComptable(user);
  const importer = peutValider(user);
  const plan = param(sp, "plan").trim();
  const retour = lienCompta(CHEMIN, annee, { plan });

  const dernierImport = await prisma.auditLog.findFirst({
    where: { entite: "Comptabilite", action: "compta_import" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, acteur: true, detail: true },
  });
  const suivantOuvert = annees.includes(annee + 1);

  // Utilisations de chaque compte (opérations de l’exercice, frais compris)
  const utilisations = new Map<string, number>();
  for (const o of etat.operations) {
    if (o.compte)
      utilisations.set(o.compte, (utilisations.get(o.compte) ?? 0) + 1);
    if (o.frais) {
      const f = o.compteFrais;
      utilisations.set(f, (utilisations.get(f) ?? 0) + 1);
    }
  }
  const recherche = normaliser(plan);
  const comptes = etat.comptes.filter(
    (c) =>
      !recherche || normaliser(`${c.numero} ${c.libelle}`).includes(recherche),
  );
  const classes = [...new Set(comptes.map((c) => c.numero[0]))];

  return (
    <>
      <EnTeteCompta
        titre={<Saillant>Réglages</Saillant>}
        annee={annee}
        annees={annees}
        chemin={CHEMIN}
        profil={user.profilCompta}
      />

      <div className="grid gap-4 mb-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-2 items-start">
        <Panneau
          titre={`Exercice ${annee}`}
          sousTitre="Soldes au 1er janvier et conversion des dollars canadiens"
          teinte="bleu"
        >
          <form
            action={enregistrerParametres}
            className="flex flex-col gap-3.5"
          >
            <input type="hidden" name="retour" value={retour} />
            <input type="hidden" name="annee" value={annee} />
            <fieldset
              disabled={!comptable}
              className="m-0 p-0 border-0 min-w-0 flex flex-col gap-3.5"
            >
              <legend className="sr-only">Soldes d’ouverture</legend>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {etat.tresoreries.map((t) => (
                  <Field
                    key={t.id}
                    label={`${t.nom} au 01/01 (${t.devise === "CAD" ? "$CA" : "Ar"})`}
                  >
                    <input
                      name={`ouverture_${t.id}`}
                      defaultValue={fmtDansDevise(t.ouverture, t.devise)}
                      inputMode="decimal"
                      className={`${INPUT} text-right tabular-nums`}
                    />
                  </Field>
                ))}
                <Field
                  label="Taux $CA → ariary"
                  hint="Sert à convertir la Caisse Canada dans les états, et à afficher l’équivalent en $ CA à côté des prix en ariary (site, espace membre, paiement)."
                >
                  <input
                    name="tauxCad"
                    defaultValue={fmtDansDevise(etat.tauxCad, "MGA")}
                    inputMode="decimal"
                    required
                    className={`${INPUT} text-right tabular-nums`}
                  />
                </Field>
              </div>
            </fieldset>
            {comptable ? (
              <div className="flex justify-end">
                <SubmitButton pendingLabel="Enregistrement…">
                  Enregistrer les paramètres
                </SubmitButton>
              </div>
            ) : (
              <p className="m-0 flex items-center gap-2 text-[12.8px] text-muted">
                <Lock size={14} aria-hidden className="shrink-0" />
                Seul le profil Comptable peut modifier ces paramètres.
              </p>
            )}
          </form>

          <div className="mt-5 pt-4 border-t border-line">
            <h3 className="text-[14.5px] m-0">Exercice {annee + 1}</h3>
            {suivantOuvert ? (
              <p className="m-0 mt-1 text-[13px] text-muted">
                Déjà ouvert. Vous pouvez le choisir en haut de la page.
              </p>
            ) : (
              <>
                <p className="m-0 mt-1 text-[13px] text-muted">
                  Il démarrera avec les soldes au 31/12/{annee} :{" "}
                  {etat.tresoreries
                    .map(
                      (t) =>
                        `${t.nom} ${fmtCompta(soldeAu(etat, t.id), t.devise)}`,
                    )
                    .join(" · ")}
                  .
                </p>
                {comptable ? (
                  <form action={ouvrirExerciceSuivant} className="mt-3">
                    <input type="hidden" name="retour" value={retour} />
                    <input type="hidden" name="annee" value={annee} />
                    <SubmitButton variant="line" pendingLabel="Ouverture…">
                      <CalendarPlus size={15} aria-hidden /> Ouvrir l’exercice{" "}
                      {annee + 1}
                    </SubmitButton>
                  </form>
                ) : null}
              </>
            )}
          </div>
        </Panneau>

        <div id="import" className="scroll-mt-24">
          <Panneau
            titre={
              <>
                Reprendre votre <Saillant ton="vert">classeur</Saillant>
              </>
            }
            sousTitre="Le fichier Excel utilisé jusqu’ici"
            teinte="vert"
          >
            <p className="m-0 text-[13.2px] text-muted">
              L’import lit les onglets Banque, MVola, Caisse, Banque TFO, Caisse
              Canada, PC, CLIENTS et PRESTATAIRES. Il ignore DRAFT et ETAT. Il
              n’efface rien : une ligne déjà présente (même compte, date,
              montant et libellé) ou datée d’un mois remis au comptable est
              écartée. Les lignes complètes sont importées validées, les autres
              en brouillon.
            </p>
            {importer ? (
              <form
                action={importerClasseur}
                className="mt-4 flex flex-col gap-3"
              >
                <input type="hidden" name="retour" value={retour} />
                <input type="hidden" name="annee" value={annee} />
                <ChampClasseur />
                <div className="flex justify-end">
                  <SubmitButton pendingLabel="Lecture du classeur…">
                    <FileSpreadsheet size={15} aria-hidden /> Importer dans
                    l’exercice {annee}
                  </SubmitButton>
                </div>
              </form>
            ) : (
              <p className="m-0 mt-3 flex items-center gap-2 text-[12.8px] text-muted">
                <Lock size={14} aria-hidden className="shrink-0" />
                Réservé aux profils Validation (direction) et Comptable, car les
                lignes importées sont validées.
              </p>
            )}

            {dernierImport?.detail ? (
              <div className="mt-5 pt-4 border-t border-line">
                <h3 className="text-[14.5px] m-0">
                  Dernier import ·{" "}
                  <span className="font-normal text-muted text-[13px]">
                    {dernierImport.createdAt.toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    par {dernierImport.acteur}
                  </span>
                </h3>
                <ul className="m-0 mt-2 pl-5 flex flex-col gap-1 text-[12.8px] text-muted max-h-[260px] overflow-y-auto">
                  {dernierImport.detail.split("\n").map((l, i) => (
                    <li
                      key={i}
                      className={
                        i === 0
                          ? "text-ink font-semibold"
                          : l.startsWith("Écartée")
                            ? "text-warn"
                            : ""
                      }
                    >
                      {l}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Panneau>
        </div>
      </div>

      <Panneau
        titre="Plan comptable"
        sousTitre={`${etat.comptes.length} comptes du PCG 2005`}
        teinte="degrade"
        action={
          <form
            method="get"
            action={CHEMIN}
            role="search"
            className="w-full sm:w-auto"
          >
            {annee !== new Date().getFullYear() ? (
              <input type="hidden" name="annee" value={annee} />
            ) : null}
            <label className="relative block sm:w-[300px]">
              <span className="sr-only">Rechercher un compte</span>
              <Search
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                type="search"
                name="plan"
                defaultValue={plan}
                placeholder="Numéro ou intitulé…"
                className="w-full h-10 border border-line bg-surface text-ink rounded-[var(--radius-s)] pl-8 pr-3 text-[13.6px]"
              />
            </label>
          </form>
        }
      >
        {comptes.length ? (
          <TableWrap>
            <thead>
              <tr>
                <Th>Compte</Th>
                <Th>Intitulé</Th>
                <Th className="text-right">Utilisations</Th>
              </tr>
            </thead>
            {classes.map((cl) => (
              <tbody key={cl}>
                <tr>
                  <th
                    scope="colgroup"
                    colSpan={3}
                    className="text-left bg-surface-2 px-3.5 py-2 text-[12px] font-semibold text-muted border-b border-line"
                  >
                    {CLASSES_PCG[cl] ?? `Classe ${cl}`}
                  </th>
                </tr>
                {comptes
                  .filter((c) => c.numero[0] === cl)
                  .map((c) => {
                    const n = utilisations.get(c.numero) ?? 0;
                    return (
                      <tr key={c.numero}>
                        <Td className="font-mono text-[12.8px] whitespace-nowrap">
                          {c.numero}
                        </Td>
                        <Td className="min-w-[220px]">{c.libelle}</Td>
                        <Td className="text-right tabular-nums">
                          {n ? (
                            <Pill tone="info">{n}</Pill>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
              </tbody>
            ))}
          </TableWrap>
        ) : (
          <p className="m-0 text-[13.4px] text-muted">
            Aucun compte ne correspond à « {plan} ».
          </p>
        )}

        {comptable ? (
          <form
            action={ajouterSousCompte}
            className="mt-5 pt-4 border-t border-line grid grid-cols-1 gap-3 sm:grid-cols-[160px_minmax(0,1fr)_auto] items-end"
          >
            <input type="hidden" name="retour" value={retour} />
            <Field label="Nouveau sous-compte (6 chiffres)">
              <input
                name="numero"
                required
                pattern="[1-7][0-9]{5}"
                inputMode="numeric"
                maxLength={6}
                placeholder="626300"
                className={`${INPUT} font-mono`}
              />
            </Field>
            <Field label="Intitulé">
              <input
                name="libelle"
                required
                maxLength={120}
                placeholder="Hébergement du site web"
                className={INPUT}
              />
            </Field>
            <SubmitButton pendingLabel="Ajout…">Ajouter le compte</SubmitButton>
          </form>
        ) : (
          <p className="m-0 mt-4 flex items-center gap-2 text-[12.8px] text-muted">
            <Lock size={14} aria-hidden className="shrink-0" />
            Seul le profil Comptable peut ajouter des sous-comptes.
          </p>
        )}
      </Panneau>
    </>
  );
}
