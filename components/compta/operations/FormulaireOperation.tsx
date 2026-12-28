"use client";

// Saisie d’une recette, d’une dépense ou d’un virement interne, et
// modification d’une opération existante (même formulaire, prérempli).

import { useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CircleAlert,
  Paperclip,
} from "lucide-react";
import {
  CancelButton,
  Field,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { Banner } from "@/components/ui";
import { creerOperation, modifierOperation } from "@/lib/actions/compta-operations";
import { peutValider } from "@/lib/compta/acces";
import {
  bloquantsValidation,
  categorieDuCompte,
  COMPTES_SANS_ACTIVITE,
  MESSAGE_PIECE_EXIGEE,
} from "@/lib/compta/calculs";
import { CLASSES_PCG } from "@/lib/compta/reference";
import { fmtCompta, fmtMois, lireNombre } from "@/lib/compta/format";
import type {
  Activite,
  Compte,
  Operation,
  ProfilCompta,
  Tresorerie,
} from "@/lib/compta/types";
import {
  ChoixTiers,
  type FicheConnue,
} from "@/components/compta/operations/ChoixTiers";
import { useFermerFenetre } from "@/components/compta/operations/FenetreUrl";

export type SensSaisie = "entree" | "sortie" | "virement";

/** Référentiels utiles à la saisie, préparés par la page */
export interface DonneesSaisie {
  tresoreries: Tresorerie[];
  comptes: Compte[];
  activites: Activite[];
  /** Membres, clients et prestataires connus */
  tiers: FicheConnue[];
  /** Mois remis au comptable (AAAA-MM) */
  clotures: string[];
  tauxCad: number;
  annee: number;
  aujourdhui: string;
  profil: ProfilCompta;
}

const SENS: { cle: SensSaisie; libelle: string; icone: typeof ArrowDownLeft }[] =
  [
    { cle: "entree", libelle: "Recette", icone: ArrowDownLeft },
    { cle: "sortie", libelle: "Dépense", icone: ArrowUpRight },
    { cle: "virement", libelle: "Virement", icone: ArrowLeftRight },
  ];

const unite = (t: Tresorerie | undefined) => (t?.devise === "CAD" ? "$CA" : "Ar");

export function FormulaireOperation({
  donnees: d,
  operation,
  tiersNom = "",
  sensInitial = "sortie",
  trInitial,
  retour,
  retourErreur,
  erreur: erreurServeur,
  onAnnuler,
}: {
  donnees: DonneesSaisie;
  /** Opération à modifier ; absente pour une nouvelle saisie */
  operation?: Operation;
  tiersNom?: string;
  sensInitial?: SensSaisie;
  trInitial?: string;
  retour: string;
  retourErreur: string;
  erreur?: string;
  onAnnuler?: () => void;
}) {
  const fermer = useFermerFenetre();
  const profil = { profilCompta: d.profil };
  const validateur = peutValider(profil);
  const op = operation;

  const dateDefaut = d.aujourdhui.startsWith(String(d.annee))
    ? d.aujourdhui
    : `${d.annee}-01-01`;
  const premiere = d.tresoreries[0]?.id ?? "";

  const trDepart =
    op?.tresorerie ??
    (d.tresoreries.some((t) => t.id === trInitial) ? trInitial! : premiere);
  const [sens, setSens] = useState<SensSaisie>(op ? op.sens : sensInitial);
  const [tr, setTr] = useState(trDepart);
  const [vers, setVers] = useState(
    d.tresoreries.find((t) => t.id !== trDepart)?.id ?? "",
  );
  const [compte, setCompte] = useState(op?.compte ?? "");
  const [montant, setMontant] = useState(op ? String(op.montant) : "");
  const [libelle, setLibelle] = useState(op?.libelle ?? "");
  const [tiers, setTiers] = useState(tiersNom);
  const [piece, setPiece] = useState<string | null>(null);
  const [refExterne, setRefExterne] = useState(op?.refExterne ?? "");
  const [erreur, setErreur] = useState("");

  const virement = sens === "virement";
  const tresorerie = d.tresoreries.find((t) => t.id === tr);
  const cible = d.tresoreries.find((t) => t.id === vers);
  const deviseDiffere =
    virement && tresorerie && cible && tresorerie.devise !== cible.devise;
  // Classes du plan, la plus probable d’abord (produits en recette, charges en dépense)
  const classes = [...(sens === "entree" ? "7451236" : "6245137")]
    .map((cl) => ({
      cl,
      comptes: d.comptes.filter((c) => c.numero[0] === cl),
    }))
    .filter((g) => g.comptes.length);
  const activiteUtile =
    !!compte && !(COMPTES_SANS_ACTIVITE as readonly string[]).includes(compte);
  const valeur = lireNombre(montant);
  const editionValidee = op?.statut === "validee";

  const changerSens = (s: SensSaisie) => {
    setSens(s);
    setCompte("");
    if (s === "virement" && vers === tr)
      setVers(d.tresoreries.find((t) => t.id !== tr)?.id ?? "");
  };

  const choisirCompte = (numero: string) => {
    setCompte(numero);
    if (
      sens !== "virement" &&
      categorieDuCompte(numero, sens) === "cotis" &&
      !libelle.trim()
    )
      setLibelle(`Cotisation ${d.annee}${tiers.trim() ? `, ${tiers.trim()}` : ""}`);
  };

  /** Mêmes contrôles que le serveur, pour garder la saisie en cas d’oubli */
  const verifier = (statut: string, fd: FormData): string => {
    const jour = String(fd.get("date") ?? "");
    if (!jour) return "Indiquez la date de l’opération.";
    if (d.clotures.includes(jour.slice(0, 7)))
      return `Le mois de ${fmtMois(jour.slice(0, 7))} a été remis au comptable. Choisissez une autre date ou demandez au comptable de rouvrir le mois.`;
    if (!(lireNombre(fd.get("montant")) > 0))
      return "Indiquez un montant supérieur à zéro.";
    if (lireNombre(fd.get("frais")) < 0)
      return "Les frais ne peuvent pas être négatifs.";
    if (virement && tr === vers) return "Choisissez deux comptes différents.";

    const f = fd.get("piece");
    const nouvelle = f instanceof File && f.size > 0;
    const retiree = fd.get("retirerPiece") === "1";
    const pieceApres =
      nouvelle || (op?.piece && !retiree) ? { nom: "x", fichier: "x" } : null;
    const ref = String(fd.get("refExterne") ?? "").trim();
    if (ref && !pieceApres && !op?.importee) return MESSAGE_PIECE_EXIGEE;
    if (statut !== "validee" || virement) return "";
    const manque = bloquantsValidation({
      id: "",
      ref: "",
      refExterne: ref,
      date: jour,
      tresorerie: tr,
      sens,
      compte,
      categorie: "",
      montant: valeur,
      frais: 0,
      compteFrais: "",
      taux: 1,
      tiersId: null,
      activiteId: String(fd.get("activite") ?? "") || null,
      libelle: "",
      piece: pieceApres,
      question: "",
      reponse: "",
      questionTraitee: false,
      statut: "brouillon",
      virement: null,
      contrepartie: null,
      importee: op?.importee ?? false,
      origine: null,
    });
    return manque.length
      ? `Pour valider, il manque : ${manque.map((p) => p.libelle.toLowerCase()).join(", ")}. Vous pouvez aussi enregistrer en brouillon.`
      : "";
  };

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    const bouton = (e.nativeEvent as SubmitEvent).submitter as
      | HTMLButtonElement
      | null;
    const message = verifier(
      bouton?.value ?? "brouillon",
      new FormData(e.currentTarget),
    );
    if (message) {
      e.preventDefault();
      setErreur(message);
    } else setErreur("");
  };

  const optionsTresorerie = (exclure?: string) =>
    d.tresoreries
      .filter((t) => t.id !== exclure)
      .map((t) => (
        <option key={t.id} value={t.id}>
          {t.nom} ({unite(t)})
        </option>
      ));

  const groupesActivites = [...new Set(d.activites.map((a) => a.groupe))];

  return (
    <form
      action={op ? modifierOperation : creerOperation}
      onSubmit={soumettre}
      noValidate
    >
      <input type="hidden" name="retour" value={retour} />
      <input type="hidden" name="retourErreur" value={retourErreur} />
      {op ? <input type="hidden" name="id" value={op.id} /> : null}

      <ModalBody>
        {erreurServeur ? (
          <Banner tone="bad" icon={<CircleAlert size={16} />}>
            {erreurServeur}
          </Banner>
        ) : null}

        <fieldset className="m-0 p-0 border-0 min-w-0">
          <legend className="sr-only">Type d’opération</legend>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[var(--radius-s)] border border-line bg-surface-2">
            {SENS.map(({ cle: s, libelle: l, icone: Icone }) => (
              <label
                key={s}
                className={`flex items-center justify-center gap-1.5 h-10 rounded-[5px] text-[13.4px] font-semibold cursor-pointer text-muted transition-colors has-[:checked]:bg-surface has-[:checked]:shadow-[var(--shadow)] has-[:disabled]:opacity-45 has-[:disabled]:cursor-not-allowed has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                  s === "entree"
                    ? "has-[:checked]:text-success"
                    : s === "sortie"
                      ? "has-[:checked]:text-accent"
                      : "has-[:checked]:text-ink"
                }`}
              >
                <input
                  type="radio"
                  name="sens"
                  value={s}
                  checked={sens === s}
                  disabled={!!op && s === "virement"}
                  onChange={() => changerSens(s)}
                  className="sr-only"
                />
                <Icone size={15} aria-hidden />
                {l}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Date">
            <input
              type="date"
              name="date"
              required
              defaultValue={op?.date ?? dateDefaut}
              className={INPUT}
            />
          </Field>
          <Field label={virement ? "Depuis" : "Compte de trésorerie"}>
            <select
              name="tresorerie"
              value={tr}
              onChange={(e) => {
                setTr(e.target.value);
                if (e.target.value === vers)
                  setVers(
                    d.tresoreries.find((t) => t.id !== e.target.value)?.id ?? "",
                  );
              }}
              className={INPUT}
            >
              {optionsTresorerie()}
            </select>
          </Field>
        </div>

        {virement ? (
          <Field label="Vers">
            <select
              name="vers"
              value={vers}
              onChange={(e) => setVers(e.target.value)}
              className={INPUT}
            >
              {optionsTresorerie(tr)}
            </select>
          </Field>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field
            label={`Montant (${unite(tresorerie)})`}
            hint={
              tresorerie?.devise === "CAD" && valeur > 0
                ? `Soit ${fmtCompta(valeur * d.tauxCad)} au taux de l’exercice`
                : undefined
            }
          >
            <input
              name="montant"
              inputMode="decimal"
              autoComplete="off"
              required
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              placeholder="0"
              className={`${INPUT} tabular-nums`}
            />
          </Field>
          <Field
            label="Frais de l’opération"
            hint={
              sens === "entree"
                ? "Rarement utilisé en recette"
                : `Enregistrés à part en ${tresorerie?.compteFrais ?? "627000"}${
                    tresorerie
                      ? ` · ${d.comptes.find((c) => c.numero === tresorerie.compteFrais)?.libelle ?? ""}`
                      : ""
                  }`
            }
          >
            <input
              name="frais"
              inputMode="decimal"
              autoComplete="off"
              defaultValue={op?.frais ? String(op.frais) : ""}
              placeholder="0"
              className={`${INPUT} tabular-nums`}
            />
          </Field>
        </div>

        {deviseDiffere ? (
          <Field
            label={`Montant reçu sur ${cible?.nom} (${unite(cible)})`}
            hint={`Laissez vide pour convertir au taux de l’exercice (1 $CA = ${new Intl.NumberFormat("fr-FR").format(d.tauxCad)} Ar)${
              valeur > 0
                ? ` : ${
                    tresorerie?.devise === "CAD"
                      ? fmtCompta(valeur * d.tauxCad)
                      : fmtCompta(valeur / d.tauxCad, "CAD")
                  }`
                : ""
            }.`}
          >
            <input
              name="montantRecu"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Converti automatiquement"
              className={`${INPUT} tabular-nums`}
            />
          </Field>
        ) : null}

        {!virement ? (
          <>
            <Field label="Compte PCG">
              <select
                name="compte"
                value={compte}
                onChange={(e) => choisirCompte(e.target.value)}
                className={INPUT}
              >
                <option value="">Choisir…</option>
                {classes.map((g) => (
                  <optgroup key={g.cl} label={CLASSES_PCG[g.cl] ?? `Classe ${g.cl}`}>
                    {g.comptes.map((c) => (
                      <option key={c.numero} value={c.numero}>
                        {c.numero} · {c.libelle}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <ChoixTiers
                label={sens === "entree" ? "Reçu de" : "Payé à"}
                valeur={tiers}
                onChange={setTiers}
                fiches={d.tiers}
                sens={sens === "entree" ? "entree" : "sortie"}
              />
              <Field
                label="Activité ou projet"
                hint={
                  activiteUtile
                    ? "Nécessaire pour valider."
                    : compte
                      ? "Facultative pour ce compte."
                      : undefined
                }
              >
                <select
                  name="activite"
                  defaultValue={op?.activiteId ?? ""}
                  className={INPUT}
                >
                  <option value="">Choisir…</option>
                  {groupesActivites.map((g) => (
                    <optgroup key={g} label={g}>
                      {d.activites
                        .filter((a) => a.groupe === g)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nom}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>
          </>
        ) : null}

        <Field label="Libellé">
          <input
            name="libelle"
            value={libelle}
            onChange={(e) => setLibelle(e.target.value)}
            maxLength={200}
            placeholder={
              virement
                ? "Virement interne"
                : "ex. Cotisation 2026, entreprise catégorie 1"
            }
            className={INPUT}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Référence externe (facultatif)">
            <input
              name="refExterne"
              value={refExterne}
              onChange={(e) => setRefExterne(e.target.value)}
              maxLength={120}
              placeholder="N° de facture, réf. MVola, n° de chèque"
              className={INPUT}
            />
          </Field>
          <div>
            <span className="block text-[12.3px] font-semibold text-muted mb-1.5">
              Pièce justificative{" "}
              {refExterne.trim() && !op?.importee ? (
                <span className="text-accent">(obligatoire avec une référence)</span>
              ) : (
                "(facultatif)"
              )}
            </span>
            <label className="flex items-center gap-2 min-h-10 w-full border border-dashed border-line bg-surface rounded-[var(--radius-s)] px-3 py-2 text-[13.2px] text-ink cursor-pointer hover:border-faint has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
              <Paperclip size={15} className="text-faint shrink-0" aria-hidden />
              <span className="truncate">
                {piece ??
                  (op?.piece ? "Remplacer la pièce" : "Photo ou PDF du reçu")}
              </span>
              <input
                type="file"
                name="piece"
                accept="image/*,application/pdf"
                className="sr-only"
                onChange={(e) => setPiece(e.target.files?.[0]?.name ?? null)}
              />
            </label>
            {op?.piece ? (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11.8px] text-muted">
                <span className="truncate">Actuelle : {op.piece.nom}</span>
                {!piece ? (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" name="retirerPiece" value="1" />
                    Retirer
                  </label>
                ) : null}
              </span>
            ) : null}
          </div>
        </div>

        <Field label="Question au comptable (facultatif)">
          <textarea
            name="question"
            rows={2}
            maxLength={2000}
            defaultValue={op?.question ?? ""}
            placeholder="ex. Faut-il répartir cette dépense entre deux activités ?"
            className={`${INPUT} resize-y`}
          />
        </Field>

        {erreur ? (
          <Banner tone="bad" icon={<CircleAlert size={16} />}>
            <span role="alert">{erreur}</span>
          </Banner>
        ) : null}
      </ModalBody>

      <ModalFooter>
        <CancelButton onClick={onAnnuler ?? fermer} />
        {editionValidee ? (
          <SubmitButton name="statut" value="garder" pendingLabel="Enregistrement…">
            Enregistrer
          </SubmitButton>
        ) : (
          <>
            <SubmitButton
              name="statut"
              value="brouillon"
              variant={validateur ? "line" : "primary"}
              pendingLabel="Enregistrement…"
            >
              Enregistrer en brouillon
            </SubmitButton>
            {validateur ? (
              <SubmitButton
                name="statut"
                value="validee"
                pendingLabel="Enregistrement…"
              >
                Enregistrer et valider
              </SubmitButton>
            ) : null}
          </>
        )}
      </ModalFooter>
    </form>
  );
}
