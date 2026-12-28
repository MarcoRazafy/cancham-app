import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeftRight,
  ChevronRight,
  Lock,
  Plus,
  Receipt,
  Scale,
  Search,
  X,
} from "lucide-react";
import { FiltresAuto } from "@/components/FiltresAuto";
import { Vide } from "@/components/admin/ui";
import {
  EnTeteCompta,
  PastilleStatut,
  PucesProblemes,
} from "@/components/compta/commun";
import { DetailOperation } from "@/components/compta/operations/DetailOperation";
import { FenetreUrl } from "@/components/compta/operations/FenetreUrl";
import {
  FormulaireOperation,
  type DonneesSaisie,
  type SensSaisie,
} from "@/components/compta/operations/FormulaireOperation";
import {
  FormulaireRapprochement,
  type TresorerieRappro,
} from "@/components/compta/operations/FormulaireRapprochement";
import { ValiderCompletes } from "@/components/compta/operations/ValiderCompletes";
import { BtnLink, Card, Pill, Saillant } from "@/components/ui";
import { peutSaisir, peutValider } from "@/lib/compta/acces";
import {
  concordant,
  correspondEtat,
  dernierRapprochement,
  ecartRapprochement,
  ecritures,
  enAriary,
  estVerrouille,
  ETATS_FILTRE,
  fraisEnAriary,
  libelleCompte,
  moisAvecOperations,
  nomActivite,
  nomTiers,
  pretAValider,
  problemes,
  soldeAu,
  soldesCourants,
  tresorerie,
} from "@/lib/compta/calculs";
import {
  fmtCompta,
  fmtDansDevise,
  fmtJour,
  fmtMois,
  normaliser,
} from "@/lib/compta/format";
import {
  contexteCompta,
  lienCompta,
  param,
  type Params,
} from "@/lib/compta/page";
import type { DeviseCompta, Operation } from "@/lib/compta/types";
import { prisma } from "@/lib/db";
import { aujourdhuiISO } from "@/lib/format";

const CHEMIN = "/admin/comptabilite/operations";
const PAS = 150;

const CHAMP =
  "rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.5px] outline-none focus:border-accent min-h-10";

export default async function PageOperations({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const { user, annee, annees, etat } = await contexteCompta(sp);
  const saisie = peutSaisir(user);
  const validateur = peutValider(user);
  const aujourdhui = aujourdhuiISO();

  // ───── Filtres lus dans l’adresse ─────
  const idsTresorerie = new Set(etat.tresoreries.map((t) => t.id));
  const tr = idsTresorerie.has(param(sp, "tr")) ? param(sp, "tr") : "";
  const filtreEtat = ETATS_FILTRE.some((e) => e.cle === param(sp, "etat"))
    ? param(sp, "etat")
    : "";
  const moisListe = moisAvecOperations(etat);
  const mois = moisListe.includes(param(sp, "mois")) ? param(sp, "mois") : "";
  const act = etat.activites.some((a) => a.id === param(sp, "act"))
    ? param(sp, "act")
    : "";
  const tiersId = etat.tiers.some((t) => t.id === param(sp, "tiers"))
    ? param(sp, "tiers")
    : "";
  const q = param(sp, "q").slice(0, 100);
  const lim = Math.min(Math.max(Number(param(sp, "lim")) || PAS, PAS), 5000);

  const filtres = {
    tr,
    etat: filtreEtat,
    mois,
    q,
    act,
    tiers: tiersId,
    lim: lim > PAS ? lim : null,
  };
  const lien = (c: Record<string, string | number | null> = {}) =>
    lienCompta(CHEMIN, annee, { ...filtres, ...c });
  const base = lien();

  // ───── Liste ─────
  const t = tr ? (tresorerie(etat, tr) ?? null) : null;
  const qn = normaliser(q);
  const duCompte = etat.operations.filter((o) => !tr || o.tresorerie === tr);
  const liste = duCompte
    .filter(
      (o) =>
        (!mois || o.date.startsWith(mois)) &&
        (!act || o.activiteId === act) &&
        (!tiersId || o.tiersId === tiersId) &&
        correspondEtat(o, filtreEtat) &&
        (!qn ||
          normaliser(
            [
              o.libelle,
              o.ref,
              o.refExterne,
              nomTiers(etat, o.tiersId),
              nomActivite(etat, o.activiteId),
              o.compte,
              libelleCompte(etat, o.compte),
              o.montant,
            ].join(" "),
          ).includes(qn)),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref));
  const visibles = liste.slice(0, lim);
  const soldes = t ? soldesCourants(etat, t.id) : null;
  const aValider = validateur
    ? liste.filter((o) => pretAValider(etat, o)).map((o) => o.id)
    : [];
  const compteEtat = (cle: string) =>
    duCompte.filter((o) => correspondEtat(o, cle)).length;

  const totalEntrees = liste.reduce(
    (s, o) => s + (o.sens === "entree" ? (t ? o.montant : enAriary(o)) : 0),
    0,
  );
  const totalSorties = liste.reduce(
    (s, o) =>
      s +
      (o.sens === "sortie" ? (t ? o.montant : enAriary(o)) : 0) +
      (t ? o.frais : fraisEnAriary(o)),
    0,
  );

  const deviseDe = (o: Operation): DeviseCompta =>
    tresorerie(etat, o.tresorerie)?.devise ?? "MGA";
  const nombre = (v: number, o: Operation) => {
    const devise = deviseDe(o);
    return `${fmtDansDevise(v, devise)}${!t && devise === "CAD" ? " $CA" : ""}`;
  };
  const totalTexte = (v: number) =>
    t ? fmtDansDevise(v, t.devise) : fmtDansDevise(v, "MGA");

  // ───── Fenêtres ouvertes par l’adresse ─────
  const erreur = param(sp, "ton") === "erreur" ? param(sp, "msg") : "";
  const nouvelle = saisie && param(sp, "nouvelle") === "1";
  const sensDemande = param(sp, "sens");
  const sens: SensSaisie =
    sensDemande === "entree" || sensDemande === "virement"
      ? sensDemande
      : "sortie";

  const opId = param(sp, "op");
  const opDetail = opId
    ? etat.operations.find((o) => o.id === opId)
    : undefined;
  if (opId && !opDetail) {
    const ailleurs = await prisma.operationCompta.findUnique({
      where: { id: opId },
      select: { date: true },
    });
    const a = ailleurs?.date.getUTCFullYear();
    if (a && a !== annee && annees.includes(a))
      redirect(lienCompta(CHEMIN, a, { op: opId }));
  }

  const rapprocher = param(sp, "rapprocher");
  const trRappro = idsTresorerie.has(rapprocher)
    ? rapprocher
    : tr || etat.tresoreries[0]?.id || "";
  const auDemande = param(sp, "au");
  const au =
    /^\d{4}-\d{2}-\d{2}$/.test(auDemande) && auDemande.startsWith(String(annee))
      ? auDemande
      : aujourdhui.startsWith(String(annee))
        ? aujourdhui
        : `${annee}-12-31`;

  const donnees: DonneesSaisie = {
    tresoreries: etat.tresoreries,
    comptes: etat.comptes,
    activites: etat.activites,
    tiers: etat.tiers.map((x) => ({ nom: x.nom, type: x.type })),
    clotures: Object.keys(etat.clotures),
    tauxCad: etat.tauxCad,
    annee,
    aujourdhui,
    profil: user.profilCompta,
  };

  const lienOp = (o: Operation) => lien({ op: o.id });

  // ───── Bandeau du compte choisi ─────
  const rappro = t ? dernierRapprochement(etat, t.id) : undefined;
  const ecart = rappro ? ecartRapprochement(etat, rappro) : null;

  return (
    <>
      <EnTeteCompta
        titre={
          <>
            Journal des <Saillant>opérations</Saillant>
          </>
        }
        annee={annee}
        annees={annees}
        chemin={CHEMIN}
        profil={user.profilCompta}
        actions={
          saisie || aValider.length ? (
            <>
              {aValider.length ? (
                <ValiderCompletes ids={aValider} retour={base} />
              ) : null}
              {saisie ? (
                <>
                  <BtnLink
                    href={lien({ rapprocher: trRappro })}
                    scroll={false}
                    className="min-h-10"
                  >
                    <Scale size={15} aria-hidden /> Rapprocher
                  </BtnLink>
                  <BtnLink
                    href={lien({ nouvelle: "1", sens: "virement" })}
                    scroll={false}
                    className="min-h-10"
                  >
                    <ArrowLeftRight size={15} aria-hidden /> Virement
                  </BtnLink>
                  <BtnLink
                    variant="primary"
                    sm
                    href={lien({ nouvelle: "1", sens: "sortie" })}
                    scroll={false}
                  >
                    <Plus size={15} aria-hidden /> Nouvelle opération
                  </BtnLink>
                </>
              ) : null}
            </>
          ) : undefined
        }
      />

      <nav
        aria-label="Compte de trésorerie"
        className="flex gap-2 overflow-x-auto pb-1 mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {[
          { id: "", nom: "Tous les comptes", solde: null as string | null },
          ...etat.tresoreries.map((x) => ({
            id: x.id,
            nom: x.nom,
            solde: fmtCompta(soldeAu(etat, x.id), x.devise),
          })),
        ].map((c) => {
          const actif = c.id === tr;
          return (
            <Link
              key={c.id || "tous"}
              href={lien({ tr: c.id || null, lim: null })}
              scroll={false}
              aria-current={actif ? "page" : undefined}
              className={`shrink-0 inline-flex items-center gap-2 min-h-10 px-3.5 rounded-full border text-[13px] font-semibold no-underline transition-colors ${
                actif
                  ? "bg-accent border-accent text-white"
                  : "bg-surface border-line text-ink hover:border-faint"
              }`}
            >
              {c.nom}
              {c.solde ? (
                <span
                  className={`tabular-nums text-[12px] font-medium ${actif ? "text-white/85" : "text-muted"}`}
                >
                  {c.solde}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {t ? (
        <Card className="carte-filet filet-fixe filet-degrade mb-4 p-0 grid grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr]">
          <div className="px-5 py-4 border-b lg:border-b-0 border-r border-line">
            <span className="surtitre text-faint">Ouverture au 01/01</span>
            <span className="titre block text-[20px] tabular-nums mt-1">
              {fmtCompta(t.ouverture, t.devise)}
            </span>
          </div>
          <div className="px-5 py-4 border-b lg:border-b-0 lg:border-r border-line">
            <span className="surtitre text-faint">Solde actuel</span>
            <span
              className={`titre block text-[20px] tabular-nums mt-1 ${soldeAu(etat, t.id) < 0 ? "text-bad" : ""}`}
            >
              {fmtCompta(soldeAu(etat, t.id), t.devise)}
            </span>
          </div>
          <div className="col-span-2 lg:col-span-1 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="surtitre text-faint block">Rapprochement</span>
              <span className="block mt-1.5">
                {!rappro || ecart === null ? (
                  <Pill tone="muted">Jamais rapproché</Pill>
                ) : concordant(ecart) ? (
                  <Pill tone="ok">Concordant au {fmtJour(rappro.date)}</Pill>
                ) : (
                  <Pill tone="bad">
                    Écart de {fmtCompta(ecart, t.devise)} au{" "}
                    {fmtJour(rappro.date)}
                  </Pill>
                )}
              </span>
            </span>
            <BtnLink
              href={lien({ rapprocher: t.id })}
              scroll={false}
              sm
              className="min-h-10"
            >
              <Scale size={14} aria-hidden />{" "}
              {saisie ? "Rapprocher" : "Historique"}
            </BtnLink>
          </div>
        </Card>
      ) : null}

      <FiltresAuto
        action={CHEMIN}
        className="flex gap-2.5 flex-wrap items-center mb-3"
      >
        {annee !== new Date().getFullYear() ? (
          <input type="hidden" name="annee" value={annee} />
        ) : null}
        {tr ? <input type="hidden" name="tr" value={tr} /> : null}
        {tiersId ? <input type="hidden" name="tiers" value={tiersId} /> : null}
        <div className="relative flex-1 min-w-[220px] max-w-[380px]">
          <Search
            size={15}
            aria-hidden
            className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Libellé, tiers, montant, référence…"
            aria-label="Rechercher une opération"
            className={`w-full pl-9 ${CHAMP}`}
          />
        </div>
        <select
          name="mois"
          defaultValue={mois}
          aria-label="Mois"
          className={`${CHAMP} w-full sm:w-auto`}
        >
          <option value="">Tous les mois</option>
          {moisListe.map((m) => (
            <option key={m} value={m}>
              {fmtMois(m)}
            </option>
          ))}
        </select>
        <select
          name="act"
          defaultValue={act}
          aria-label="Activité"
          className={`${CHAMP} w-full sm:w-auto sm:max-w-[240px]`}
        >
          <option value="">Toutes les activités</option>
          {[...new Set(etat.activites.map((a) => a.groupe))].map((g) => (
            <optgroup key={g} label={g}>
              {etat.activites
                .filter((a) => a.groupe === g)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nom}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <select
          name="etat"
          defaultValue={filtreEtat}
          aria-label="État"
          className={`${CHAMP} w-full sm:w-auto`}
        >
          {ETATS_FILTRE.map((e) => (
            <option key={e.cle} value={e.cle}>
              {e.libelle}
              {e.cle ? ` (${compteEtat(e.cle)})` : ""}
            </option>
          ))}
        </select>
        {q || mois || act || filtreEtat ? (
          <Link
            href={lien({
              q: null,
              mois: null,
              act: null,
              etat: null,
              lim: null,
            })}
            scroll={false}
            className="text-[13px] font-semibold text-muted no-underline hover:text-accent"
          >
            Effacer les filtres
          </Link>
        ) : null}
      </FiltresAuto>

      <div className="flex flex-wrap items-center gap-2 mb-3 text-[12.8px] text-muted">
        <span>
          {liste.length} opération{liste.length > 1 ? "s" : ""}
        </span>
        {tiersId ? (
          <Link
            href={lien({ tiers: null })}
            scroll={false}
            className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full bg-navy-soft text-navy text-[12px] font-semibold no-underline hover:opacity-85"
          >
            {nomTiers(etat, tiersId)}
            <X size={13} aria-label="Retirer ce filtre" />
          </Link>
        ) : null}
      </div>

      {liste.length === 0 ? (
        <Card>
          <Vide icone={<Receipt size={26} />}>
            {etat.operations.length === 0 ? (
              <>
                <span>Aucune opération pour l’exercice {annee}.</span>
                {saisie ? (
                  <BtnLink
                    variant="primary"
                    sm
                    href={lien({ nouvelle: "1", sens: "entree" })}
                    scroll={false}
                    className="mt-2"
                  >
                    <Plus size={15} aria-hidden /> Saisir la première opération
                  </BtnLink>
                ) : null}
              </>
            ) : (
              "Aucune opération ne correspond à ces filtres."
            )}
          </Vide>
        </Card>
      ) : (
        <>
          <Card className="relative hidden xl:block p-0 overflow-x-auto">
            <table className="w-full border-collapse text-[13.2px]">
              <thead>
                <tr className="bg-surface-2">
                  {[
                    ["Date", ""],
                    ["Pièce", ""],
                    ...(t ? [] : [["Compte", ""]]),
                    ["Libellé", ""],
                    ["Imputation", ""],
                    ["Entrée", "text-right"],
                    ["Sortie", "text-right"],
                    ...(t ? [["Solde", "text-right"]] : []),
                    ["État", ""],
                  ].map(([h, c]) => (
                    <th
                      key={h}
                      scope="col"
                      className={`surtitre text-faint font-semibold px-3.5 py-3 border-b border-line whitespace-nowrap ${c || "text-left"}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibles.map((o) => {
                  const verrou = estVerrouille(etat, o.date);
                  const solde = soldes?.get(o.id);
                  const contrepartie = o.contrepartie
                    ? tresorerie(etat, o.contrepartie)?.nom
                    : "";
                  return (
                    <tr
                      key={o.id}
                      className="border-b border-line last:border-b-0 hover:bg-surface-2 align-top"
                    >
                      <td className="px-3.5 py-3 whitespace-nowrap tabular-nums">
                        {fmtJour(o.date)}
                        {verrou ? (
                          <Lock
                            size={12}
                            className="inline ml-1.5 -mt-0.5 text-faint"
                            aria-label="Mois remis au comptable"
                          />
                        ) : null}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <Link
                          href={lienOp(o)}
                          scroll={false}
                          className="font-[family-name:var(--font-mono)] text-[12.6px] font-semibold text-ink no-underline hover:text-accent"
                        >
                          {o.ref}
                        </Link>
                        {o.refExterne ? (
                          <span className="block text-[11.8px] text-muted max-w-[140px] truncate">
                            {o.refExterne}
                          </span>
                        ) : null}
                      </td>
                      {t ? null : (
                        <td className="px-3.5 py-3 text-[12.6px] text-muted whitespace-nowrap">
                          {tresorerie(etat, o.tresorerie)?.nom}
                        </td>
                      )}
                      <td className="px-3.5 py-3 min-w-[180px] max-w-[300px]">
                        <Link
                          href={lienOp(o)}
                          scroll={false}
                          className="text-ink font-medium no-underline hover:text-accent"
                        >
                          {o.libelle}
                        </Link>
                        {o.tiersId || o.activiteId ? (
                          <span className="block text-[12px] text-muted">
                            {[
                              nomTiers(etat, o.tiersId),
                              nomActivite(etat, o.activiteId),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3.5 py-3 max-w-[240px]">
                        {o.virement ? (
                          <>
                            <span className="font-[family-name:var(--font-mono)] text-[12.6px]">
                              {o.compte}
                            </span>
                            <span className="block text-[12px] text-muted truncate">
                              Virement {o.sens === "sortie" ? "vers" : "depuis"}{" "}
                              {contrepartie}
                            </span>
                          </>
                        ) : o.compte ? (
                          <>
                            <span className="font-[family-name:var(--font-mono)] text-[12.6px]">
                              {o.compte}
                            </span>
                            <span className="block text-[12px] text-muted truncate">
                              {libelleCompte(etat, o.compte)}
                            </span>
                          </>
                        ) : (
                          <Pill tone="warn">À affecter</Pill>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums whitespace-nowrap font-semibold text-success">
                        {o.sens === "entree" ? nombre(o.montant, o) : ""}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums whitespace-nowrap font-semibold">
                        {o.sens === "sortie" ? nombre(o.montant, o) : ""}
                        {o.frais ? (
                          <span className="block text-[11.6px] font-normal text-muted">
                            + frais {nombre(o.frais, o)}
                          </span>
                        ) : null}
                      </td>
                      {t ? (
                        <td
                          className={`px-3.5 py-3 text-right tabular-nums whitespace-nowrap ${solde !== undefined && solde < 0 ? "text-bad" : "text-muted"}`}
                        >
                          {solde !== undefined
                            ? fmtDansDevise(solde, t.devise)
                            : ""}
                        </td>
                      ) : null}
                      <td className="px-3.5 py-3">
                        <EtatCompact op={o} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-surface-2 font-semibold">
                  <td
                    colSpan={t ? 4 : 5}
                    className="px-3.5 py-3 text-[12.8px] text-muted"
                  >
                    Total de la sélection
                    {t
                      ? ` (${t.devise === "CAD" ? "$CA" : "Ar"})`
                      : " (en ariary, virements compris)"}
                  </td>
                  <td className="px-3.5 py-3 text-right tabular-nums whitespace-nowrap text-success">
                    {totalTexte(totalEntrees)}
                  </td>
                  <td className="px-3.5 py-3 text-right tabular-nums whitespace-nowrap">
                    {totalTexte(totalSorties)}
                  </td>
                  <td colSpan={t ? 2 : 1} />
                </tr>
              </tfoot>
            </table>
          </Card>

          <ul className="xl:hidden list-none m-0 p-0 flex flex-col gap-2.5">
            {visibles.map((o) => {
              const solde = soldes?.get(o.id);
              return (
                <li key={o.id}>
                  <Link
                    href={lienOp(o)}
                    scroll={false}
                    className="block no-underline"
                  >
                    <Card
                      className={`carte-filet ${o.sens === "entree" ? "filet-vert" : "filet-rouge"} p-4`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block font-semibold text-[14.2px] text-ink">
                            {o.libelle}
                          </span>
                          <span className="block text-[12.3px] text-muted truncate">
                            {[
                              nomTiers(etat, o.tiersId),
                              nomActivite(etat, o.activiteId),
                            ]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </span>
                        </span>
                        <span className="text-right shrink-0">
                          <span
                            className={`block text-[14.5px] font-bold tabular-nums whitespace-nowrap ${o.sens === "entree" ? "text-success" : "text-ink"}`}
                          >
                            {o.sens === "entree" ? "+ " : "− "}
                            {nombre(o.montant, o)}
                          </span>
                          {solde !== undefined && t ? (
                            <span className="block text-[11.6px] text-muted tabular-nums whitespace-nowrap">
                              Solde {fmtDansDevise(solde, t.devise)}
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11.8px] text-muted font-[family-name:var(--font-mono)] inline-flex items-center gap-1">
                          {estVerrouille(etat, o.date) ? (
                            <Lock
                              size={11}
                              aria-label="Mois remis au comptable"
                            />
                          ) : null}
                          {o.ref} · {fmtJour(o.date)}
                          {t ? "" : ` · ${o.tresorerie}`}
                        </span>
                        <span className="inline-flex flex-wrap gap-1">
                          <PastilleStatut statut={o.statut} />
                          <PucesProblemes problemes={problemes(o)} />
                        </span>
                      </div>
                    </Card>
                  </Link>
                </li>
              );
            })}
            <li className="flex justify-between gap-3 px-1 pt-1 text-[12.6px] text-muted">
              <span>Total de la sélection</span>
              <span className="tabular-nums text-right">
                <span className="text-success font-semibold">
                  + {totalTexte(totalEntrees)}
                </span>{" "}
                · − {totalTexte(totalSorties)}
                {t ? (t.devise === "CAD" ? " $CA" : " Ar") : " Ar"}
              </span>
            </li>
          </ul>

          {liste.length > visibles.length ? (
            <div className="flex justify-center mt-4">
              <BtnLink
                href={lien({ lim: lim + PAS })}
                scroll={false}
                className="min-h-10"
              >
                Afficher plus ({liste.length - visibles.length} restantes)
                <ChevronRight size={15} aria-hidden />
              </BtnLink>
            </div>
          ) : null}
        </>
      )}

      {nouvelle ? (
        <FenetreUrl
          titre={
            sens === "virement"
              ? "Virement entre comptes"
              : "Nouvelle opération"
          }
          fermerVers={base}
          wide
        >
          <FormulaireOperation
            donnees={donnees}
            sensInitial={sens}
            trInitial={tr}
            retour={base}
            retourErreur={lien({ nouvelle: "1", sens })}
            erreur={erreur}
          />
        </FenetreUrl>
      ) : opDetail ? (
        <FenetreUrl titre={`Opération ${opDetail.ref}`} fermerVers={base} wide>
          <DetailOperation
            op={opDetail}
            donnees={donnees}
            tresorerieNom={tresorerie(etat, opDetail.tresorerie)?.nom ?? ""}
            devise={deviseDe(opDetail)}
            contrepartieNom={
              opDetail.contrepartie
                ? (tresorerie(etat, opDetail.contrepartie)?.nom ?? null)
                : null
            }
            tiersNom={nomTiers(etat, opDetail.tiersId)}
            activiteNom={nomActivite(etat, opDetail.activiteId)}
            compteLibelle={libelleCompte(etat, opDetail.compte)}
            lignes={ecritures(etat)
              .filter((l) => l.operationId === opDetail.id)
              .map((l) => ({
                compte: l.compte,
                libelle:
                  libelleCompte(etat, l.compte) ||
                  (l.compte === "471000" ? "Compte d’attente" : ""),
                debit: l.debit,
                credit: l.credit,
              }))}
            verrouille={estVerrouille(etat, opDetail.date)}
            contrePassePar={
              etat.operations.find(
                (o) => o.origine === `contrepassation:${opDetail.id}`,
              )?.ref ?? null
            }
            retour={base}
            retourErreur={lien({ op: opDetail.id })}
            erreur={erreur}
          />
        </FenetreUrl>
      ) : rapprocher ? (
        <FenetreUrl titre="Rapprochement" fermerVers={base} wide>
          <FormulaireRapprochement
            tresoreries={etat.tresoreries.map((x): TresorerieRappro => ({
              id: x.id,
              nom: x.nom,
              devise: x.devise,
              ouverture: x.ouverture,
              mouvements: etat.operations
                .filter((o) => o.tresorerie === x.id)
                .map((o) => ({
                  date: o.date,
                  delta:
                    (o.sens === "entree" ? o.montant : -o.montant) -
                    (o.frais || 0),
                })),
              historique: etat.rapprochements
                .filter((r) => r.tresorerie === x.id)
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r) => ({
                  id: r.id,
                  date: r.date,
                  soldeReel: r.soldeReel,
                })),
            }))}
            trInitial={trRappro}
            dateInitiale={au}
            annee={annee}
            clotures={Object.keys(etat.clotures)}
            saisie={saisie}
            retour={base}
            retourErreur={lien({ rapprocher: trRappro, au })}
            erreur={erreur}
          />
        </FenetreUrl>
      ) : null}
    </>
  );
}

/** Statut + nombre de points à compléter, sur une ligne (le détail est dans la fiche) */
function EtatCompact({ op }: { op: Operation }) {
  const points = problemes(op).filter((p) => p.cle !== "valider");
  return (
    <span className="flex flex-col items-start gap-1">
      <PastilleStatut statut={op.statut} />
      {points.length ? (
        <span
          title={points.map((p) => p.libelle).join(" · ")}
          className="inline-flex items-center text-[11.3px] font-bold px-2.5 py-[3px] rounded-full bg-warn-soft text-warn whitespace-nowrap"
        >
          {points.length} à compléter
          <span className="sr-only">
            {" "}
            : {points.map((p) => p.libelle).join(", ")}
          </span>
        </span>
      ) : null}
    </span>
  );
}
