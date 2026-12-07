import Link from "next/link";
import { ArrowRight, Search, UserPlus, Users } from "lucide-react";
import { Onglets, Vide } from "@/components/admin/ui";
import { EnTeteCompta, Montant } from "@/components/compta/commun";
import { FicheTiers } from "@/components/compta/tiers/FicheTiers";
import { TYPE_TIERS_LABEL } from "@/components/compta/tiers/libelles";
import { SubmitButton } from "@/components/form-bits";
import {
  Banner,
  Pill,
  Saillant,
  TableWrap,
  Td,
  Th,
} from "@/components/ui";
import { ajouterMembresPlateforme } from "@/lib/actions/compta-tiers";
import { peutSaisir } from "@/lib/compta/acces";
import { enAriary, fraisEnAriary } from "@/lib/compta/calculs";
import { fmtCompta, fmtJour, normaliser } from "@/lib/compta/format";
import { lienCompta } from "@/lib/compta/liens";
import { contexteCompta, param, type Params } from "@/lib/compta/page";
import { prisma } from "@/lib/db";

const CHEMIN = "/admin/comptabilite/tiers";
/** Seuil au-delà duquel un prestataire sans NIF est signalé */
const SEUIL_NIF = 1_000_000;

export default async function TiersCompta({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const sp = await searchParams;
  const { user, annee, annees, etat } = await contexteCompta(sp);
  const prestataires = param(sp, "type") === "prestataires";
  const q = param(sp, "q").trim();
  const saisie = peutSaisir(user);

  const [membres, comptes] = await Promise.all([
    prisma.member.findMany({
      where: { statut: { notIn: ["candidature", "refusee"] } },
      select: { id: true, nom: true, tiersCompta: { select: { id: true } } },
      orderBy: { nom: "asc" },
    }),
    prisma.tiersCompta.findMany({
      select: { id: true, _count: { select: { operations: true } } },
    }),
  ]);
  const totalOps = new Map(comptes.map((c) => [c.id, c._count.operations]));
  const choixMembres = membres.map((m) => ({
    id: m.id,
    nom: m.nom,
    tiersId: m.tiersCompta?.id ?? null,
  }));
  const sansFiche = membres.filter((m) => !m.tiersCompta).length;

  // Mouvements de l’exercice par fiche, en ariary
  const stats = new Map<
    string,
    { n: number; encaisse: number; decaisse: number; derniere: string }
  >();
  for (const o of etat.operations) {
    if (!o.tiersId) continue;
    const s = stats.get(o.tiersId) ?? {
      n: 0,
      encaisse: 0,
      decaisse: 0,
      derniere: "",
    };
    s.n++;
    if (o.sens === "entree") s.encaisse += enAriary(o);
    else s.decaisse += enAriary(o) + fraisEnAriary(o);
    if (o.date > s.derniere) s.derniere = o.date;
    stats.set(o.tiersId, s);
  }

  const dansOnglet = (type: string) =>
    prestataires ? type === "prestataire" : type !== "prestataire";
  const nPrest = etat.tiers.filter((t) => t.type === "prestataire").length;
  const nMembres = etat.tiers.length - nPrest;
  const recherche = normaliser(q);
  const liste = etat.tiers
    .filter(
      (t) =>
        dansOnglet(t.type) &&
        (!recherche ||
          normaliser(`${t.nom} ${t.nif} ${t.stat} ${t.rcs} ${t.cin}`).includes(
            recherche,
          )),
    )
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const sansNif = etat.tiers.filter(
    (t) =>
      t.type === "prestataire" &&
      !t.nif &&
      (stats.get(t.id)?.decaisse ?? 0) >= SEUIL_NIF,
  ).length;

  const onglet = prestataires ? "prestataires" : "membres";
  const retour = lienCompta(CHEMIN, annee, {
    type: prestataires ? "prestataires" : null,
    q,
  });
  const lienOnglet = (type: string | null) =>
    lienCompta(CHEMIN, annee, { type });

  return (
    <>
      <EnTeteCompta
        titre={
          <>
            Membres &amp; <Saillant>prestataires</Saillant>
          </>
        }
        annee={annee}
        annees={annees}
        chemin={CHEMIN}
        profil={user.profilCompta}
        actions={
          saisie ? (
            <FicheTiers
              typeDefaut={prestataires ? "prestataire" : "membre"}
              membres={choixMembres}
              retour={retour}
            />
          ) : null
        }
      />

      <Onglets
        actif={onglet}
        onglets={[
          {
            cle: "membres",
            libelle: "Membres et clients",
            href: lienOnglet(null),
            compte: nMembres,
          },
          {
            cle: "prestataires",
            libelle: "Prestataires",
            href: lienOnglet("prestataires"),
            compte: nPrest,
          },
        ]}
        fin={
          <form method="get" action={CHEMIN} role="search" className="flex gap-2">
            {annee !== new Date().getFullYear() ? (
              <input type="hidden" name="annee" value={annee} />
            ) : null}
            {prestataires ? (
              <input type="hidden" name="type" value="prestataires" />
            ) : null}
            <label className="relative flex-1 sm:w-[280px]">
              <span className="sr-only">Rechercher une fiche</span>
              <Search
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Nom, NIF, STAT…"
                className="w-full h-10 border border-line bg-surface text-ink rounded-[var(--radius-s)] pl-8 pr-3 text-[13.6px]"
              />
            </label>
          </form>
        }
      />

      {!prestataires && saisie && sansFiche ? (
        <div className="mb-4">
          <Banner
            tone="ok"
            icon={<UserPlus size={17} aria-hidden />}
            title={`${sansFiche} membre${sansFiche > 1 ? "s" : ""} de la plateforme sans fiche comptable`}
            action={
              <form action={ajouterMembresPlateforme}>
                <input type="hidden" name="retour" value={retour} />
                <SubmitButton variant="line" sm pendingLabel="Ajout…" className="min-h-10">
                  Ajouter les membres de la plateforme
                </SubmitButton>
              </form>
            }
          >
            Chaque membre reçoit une fiche liée à son adhésion. Si une fiche
            porte déjà son nom, elle est liée au membre au lieu d’être
            recréée.
          </Banner>
        </div>
      ) : null}

      {prestataires && sansNif ? (
        <div className="mb-4">
          <Banner tone="warn" title={`${sansNif} prestataire${sansNif > 1 ? "s" : ""} payé${sansNif > 1 ? "s" : ""} plus de ${fmtCompta(SEUIL_NIF)} sans NIF`}>
            Le comptable a besoin du NIF et du STAT pour justifier ces charges.
          </Banner>
        </div>
      ) : null}

      {liste.length ? (
        <TableWrap>
          <thead>
            <tr>
              <Th>{prestataires ? "Prestataire" : "Nom"}</Th>
              <Th>Type</Th>
              <Th>NIF</Th>
              <Th>STAT</Th>
              <Th>RCS / CIN</Th>
              <Th className="text-right">Opérations</Th>
              <Th className="text-right">Encaissé</Th>
              <Th className="text-right">Décaissé</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {liste.map((t) => {
              const s = stats.get(t.id);
              const ficheIncomplete =
                t.type === "prestataire" && (!t.nif || !t.stat);
              return (
                <tr key={t.id} className="hover:bg-surface-2">
                  <Td className="min-w-[200px]">
                    <span className="block font-semibold text-ink">{t.nom}</span>
                    <span className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[12px] text-muted">
                      {t.memberId ? (
                        <Link
                          href={`/admin/membres/${t.memberId}`}
                          className="text-navy no-underline hover:underline"
                        >
                          Membre de la plateforme
                        </Link>
                      ) : null}
                      {s?.derniere ? (
                        <span className="tabular-nums">
                          Dernier mouvement le {fmtJour(s.derniere)}
                        </span>
                      ) : null}
                    </span>
                  </Td>
                  <Td>
                    <span className="inline-flex flex-wrap gap-1">
                      <Pill tone={t.type === "prestataire" ? "muted" : "info"}>
                        {TYPE_TIERS_LABEL[t.type]}
                      </Pill>
                      {ficheIncomplete ? <Pill tone="warn">NIF / STAT</Pill> : null}
                    </span>
                  </Td>
                  <Td className="font-mono text-[12.5px] whitespace-nowrap">
                    {t.nif || <span className="text-faint">—</span>}
                  </Td>
                  <Td className="font-mono text-[12.5px] whitespace-nowrap">
                    {t.stat || <span className="text-faint">—</span>}
                  </Td>
                  <Td className="font-mono text-[12.5px] whitespace-nowrap">
                    {t.rcs || t.cin || <span className="text-faint">—</span>}
                  </Td>
                  <Td className="text-right tabular-nums">{s?.n ?? 0}</Td>
                  <Td className="text-right">
                    {s?.encaisse ? (
                      <Montant v={s.encaisse} className="text-success" />
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </Td>
                  <Td className="text-right">
                    {s?.decaisse ? (
                      <Montant v={s.decaisse} />
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap text-right">
                    <span className="inline-flex items-center gap-1">
                      {s?.n ? (
                        <Link
                          href={lienCompta(
                            "/admin/comptabilite/operations",
                            annee,
                            { tiers: t.id },
                          )}
                          aria-label={`Opérations de ${t.nom}`}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-[var(--radius-s)] text-muted no-underline hover:text-accent hover:bg-surface-2"
                        >
                          <ArrowRight size={15} aria-hidden />
                        </Link>
                      ) : null}
                      {saisie ? (
                        <FicheTiers
                          tiers={t}
                          membres={choixMembres}
                          operations={totalOps.get(t.id) ?? 0}
                          retour={retour}
                        />
                      ) : null}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      ) : (
        <div className="border border-dashed border-line rounded-[var(--radius-m)]">
          <Vide icone={<Users size={22} aria-hidden />}>
            {q
              ? `Aucune fiche ne correspond à « ${q} ».`
              : prestataires
                ? "Aucun prestataire pour l’instant. Une fiche se crée quand vous saisissez une dépense, ou depuis cette page."
                : "Aucun membre ni client pour l’instant."}
          </Vide>
        </div>
      )}
      <p className="m-0 mt-3 text-[12.3px] text-faint">
        Montants de l’exercice {annee} en ariary, frais compris pour les
        décaissements.
      </p>
    </>
  );
}
