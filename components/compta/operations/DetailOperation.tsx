"use client";

// Fiche d’une opération : tout ce qui la décrit, son écriture en partie
// double, et les gestes permis au profil (pièce, question, réponse,
// validation, correction, contre-passation, suppression, modification).

import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Download,
  ExternalLink,
  Lock,
  Paperclip,
  Pencil,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  CancelButton,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { Banner, Btn, Pill } from "@/components/ui";
import {
  contrePasserOperation,
  joindrePiece,
  poserQuestion,
  reclasserOperation,
  repondreQuestion,
  retirerPiece,
  supprimerOperation,
  validerOperation,
} from "@/lib/actions/compta-operations";
import { estComptable, peutSaisir, peutValider } from "@/lib/compta/acces";
import { bloquantsValidation, pieceExigee, problemes } from "@/lib/compta/calculs";
import {
  fmtCompta,
  fmtEntier,
  fmtJour,
  fmtNombre,
} from "@/lib/compta/format";
import type { DeviseCompta, Operation } from "@/lib/compta/types";
import { useFermerFenetre } from "@/components/compta/operations/FenetreUrl";
import {
  FormulaireOperation,
  type DonneesSaisie,
} from "@/components/compta/operations/FormulaireOperation";

export interface LigneEcriture {
  compte: string;
  libelle: string;
  debit: number;
  credit: number;
}

type Mode = "voir" | "modifier" | "supprimer" | "contrepasser";

function Cachees({
  id,
  retour,
  retourErreur,
}: {
  id: string;
  retour: string;
  retourErreur: string;
}) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="retour" value={retour} />
      <input type="hidden" name="retourErreur" value={retourErreur} />
    </>
  );
}

function Ligne({ cle, children }: { cle: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] sm:grid-cols-[130px_1fr] gap-3 py-2.5 border-b border-line last:border-b-0">
      <dt className="text-[12.8px] text-muted">{cle}</dt>
      <dd className="m-0 text-[13.4px] text-ink min-w-0 break-words">
        {children}
      </dd>
    </div>
  );
}

function Section({
  titre,
  children,
}: {
  titre: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 pt-1">
      <h4 className="m-0 surtitre text-faint">{titre}</h4>
      {children}
    </section>
  );
}

function FormPiece({
  op,
  retour,
  retourErreur,
}: {
  op: Operation;
  retour: string;
  retourErreur: string;
}) {
  const [nom, setNom] = useState<string | null>(null);
  return (
    <form
      action={joindrePiece}
      className="flex flex-wrap items-center gap-2"
    >
      <Cachees id={op.id} retour={retour} retourErreur={retourErreur} />
      <label className="flex-1 min-w-[200px] flex items-center gap-2 min-h-10 border border-dashed border-line bg-surface rounded-[var(--radius-s)] px-3 py-2 text-[13px] text-ink cursor-pointer hover:border-faint has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
        <Paperclip size={15} className="text-faint shrink-0" aria-hidden />
        <span className="truncate">
          {nom ??
            (op.piece?.fichier
              ? "Choisir une autre pièce (photo ou PDF)"
              : "Choisir la photo ou le PDF")}
        </span>
        <input
          type="file"
          name="piece"
          accept="image/*,application/pdf"
          className="sr-only"
          onChange={(e) => setNom(e.target.files?.[0]?.name ?? null)}
        />
      </label>
      <SubmitButton
        variant="line"
        sm
        disabled={!nom}
        pendingLabel="Envoi…"
        className="min-h-10"
      >
        {op.piece?.fichier ? "Remplacer" : "Joindre"}
      </SubmitButton>
    </form>
  );
}

export function DetailOperation({
  op,
  donnees,
  tresorerieNom,
  devise,
  contrepartieNom,
  tiersNom,
  activiteNom,
  compteLibelle,
  lignes,
  verrouille,
  contrePassePar,
  retour,
  retourErreur,
  erreur,
}: {
  op: Operation;
  donnees: DonneesSaisie;
  tresorerieNom: string;
  devise: DeviseCompta;
  contrepartieNom: string | null;
  tiersNom: string;
  activiteNom: string;
  compteLibelle: string;
  lignes: LigneEcriture[];
  verrouille: boolean;
  contrePassePar: string | null;
  retour: string;
  retourErreur: string;
  erreur?: string;
}) {
  const fermer = useFermerFenetre();
  const [mode, setMode] = useState<Mode>("voir");
  const profil = { profilCompta: donnees.profil };
  const saisie = peutSaisir(profil);
  const validateur = peutValider(profil);
  const comptable = estComptable(profil);
  const brouillon = op.statut === "brouillon";
  const points = problemes(op).filter((p) => p.cle !== "valider");
  const manque = bloquantsValidation(op);
  const cachees = (
    <Cachees id={op.id} retour={retour} retourErreur={retourErreur} />
  );

  if (mode === "modifier") {
    return (
      <FormulaireOperation
        donnees={donnees}
        operation={op}
        tiersNom={tiersNom}
        retour={retour}
        retourErreur={retourErreur}
        onAnnuler={() => setMode("voir")}
      />
    );
  }

  if (mode === "supprimer" || mode === "contrepasser") {
    const supprimer = mode === "supprimer";
    return (
      <form action={supprimer ? supprimerOperation : contrePasserOperation}>
        {cachees}
        <ModalBody>
          <p className="m-0 text-[13.8px] text-ink">
            {supprimer ? (
              op.virement ? (
                <>
                  Supprimer définitivement ce virement ? Les deux lignes (
                  {tresorerieNom} et {contrepartieNom}) seront supprimées
                  ensemble.
                </>
              ) : (
                <>
                  Supprimer définitivement le brouillon <b>{op.ref}</b> ?
                </>
              )
            ) : (
              <>
                Annuler <b>{op.ref}</b> par une écriture inverse ? Elle sera
                validée et datée d’aujourd’hui, ou du jour de l’opération si
                celui-ci est plus tard. Son libellé renvoie à {op.ref}.
              </>
            )}
          </p>
        </ModalBody>
        <ModalFooter>
          <CancelButton onClick={() => setMode("voir")} />
          <SubmitButton
            variant={supprimer ? "danger" : "primary"}
            pendingLabel={supprimer ? "Suppression…" : "Enregistrement…"}
          >
            {supprimer ? (
              <>
                <Trash2 size={14} aria-hidden /> Supprimer
              </>
            ) : (
              <>
                <Undo2 size={14} aria-hidden /> Contre-passer
              </>
            )}
          </SubmitButton>
        </ModalFooter>
      </form>
    );
  }

  const peutModifier =
    saisie && !verrouille && !op.virement && (brouillon || comptable);
  const gererPiece =
    saisie && !verrouille && (!op.piece || brouillon || comptable);
  const n = (v: number) => (devise === "CAD" ? fmtCompta(v, "CAD") : fmtCompta(v));
  const groupesActivites = [
    ...new Set(donnees.activites.map((a) => a.groupe)),
  ];

  return (
    <>
      <ModalBody>
        {erreur ? (
          <Banner tone="bad" icon={<CircleAlert size={16} />}>
            {erreur}
          </Banner>
        ) : null}
        {op.origine?.startsWith("facture:") ||
        op.origine?.startsWith("paiement:") ? (
          <p className="m-0 text-[12.6px] text-muted rounded-[var(--radius-s)] bg-surface-2 px-3 py-2">
            Cette opération vient d’un paiement confirmé sur la plateforme.
            Vérifiez le compte de trésorerie, l’activité et le libellé avant
            de la valider.
          </p>
        ) : null}

        <dl className="m-0 flex flex-col">
          <Ligne cle="Référence">
            <span className="font-[family-name:var(--font-mono)] font-semibold">
              {op.ref}
            </span>
            {op.refExterne ? (
              <span className="text-muted"> · {op.refExterne}</span>
            ) : null}
          </Ligne>
          <Ligne cle="Date">
            <span className="inline-flex flex-wrap items-center gap-2">
              {fmtJour(op.date)}
              {verrouille ? (
                <Pill tone="info" icon={<Lock size={11} aria-hidden />}>
                  Mois remis au comptable
                </Pill>
              ) : null}
            </span>
          </Ligne>
          <Ligne cle="Trésorerie">
            {tresorerieNom}
            {op.virement && contrepartieNom ? (
              <span className="text-muted">
                {" "}
                · virement {op.sens === "sortie" ? "vers" : "depuis"}{" "}
                {contrepartieNom}
              </span>
            ) : null}
          </Ligne>
          <Ligne cle="Montant">
            <b
              className={`tabular-nums ${op.sens === "entree" ? "text-success" : ""}`}
            >
              {op.sens === "entree" ? "+ " : "− "}
              {n(op.montant)}
            </b>{" "}
            <span className="text-muted">
              {op.sens === "entree" ? "en recette" : "en dépense"}
              {op.frais ? ` · frais ${n(op.frais)} (${op.compteFrais})` : ""}
              {devise === "CAD"
                ? ` · ${fmtCompta(op.montant * op.taux)} au taux de ${fmtEntier(op.taux)}`
                : ""}
            </span>
          </Ligne>
          <Ligne cle="Libellé">{op.libelle}</Ligne>
          <Ligne cle="Tiers">
            {tiersNom || <span className="text-faint">—</span>}
          </Ligne>
          <Ligne cle="Activité">
            {activiteNom || <span className="text-faint">—</span>}
          </Ligne>
          <Ligne cle="Imputation">
            {op.compte ? (
              <>
                <span className="font-[family-name:var(--font-mono)]">
                  {op.compte}
                </span>{" "}
                <span className="text-muted">{compteLibelle}</span>
              </>
            ) : (
              <Pill tone="warn">Compte à affecter</Pill>
            )}
          </Ligne>
          <Ligne cle="Pièce">
            {op.piece?.fichier ? (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <a
                  href={`/api/compta/pieces/${op.id}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1.5 font-semibold text-accent no-underline hover:underline min-w-0"
                >
                  <ExternalLink size={14} aria-hidden className="shrink-0" />
                  <span className="truncate">{op.piece.nom}</span>
                </a>
                <a
                  href={`/api/compta/pieces/${op.id}?telecharger`}
                  className="inline-flex items-center gap-1.5 text-[12.6px] text-muted no-underline hover:text-ink"
                >
                  <Download size={13} aria-hidden /> Télécharger
                </a>
              </span>
            ) : op.piece ? (
              <span>
                {op.piece.nom}{" "}
                <span className="text-muted">(référence, sans fichier)</span>
              </span>
            ) : op.importee ? (
              <span className="text-muted">Reprise du classeur Excel</span>
            ) : pieceExigee(op) ? (
              <Pill tone="warn">Manquante</Pill>
            ) : (
              <span className="text-faint">Aucune</span>
            )}
          </Ligne>
          <Ligne cle="État">
            <span className="inline-flex flex-wrap items-center gap-1">
              {op.statut === "validee" ? (
                <Pill tone="ok" icon={<CheckCircle2 size={11} aria-hidden />}>
                  Validée
                </Pill>
              ) : (
                <Pill tone="warn">Brouillon</Pill>
              )}
              {points.map((p) => (
                <Pill
                  key={`${p.cle}-${p.libelle}`}
                  tone={p.cle === "question" ? "info" : "warn"}
                >
                  {p.libelle}
                </Pill>
              ))}
              {contrePassePar ? (
                <Pill tone="muted">Contre-passée par {contrePassePar}</Pill>
              ) : null}
            </span>
          </Ligne>
          {op.question ? (
            <Ligne cle="Question">
              <span className="block whitespace-pre-line">{op.question}</span>
              {op.questionTraitee ? (
                <span className="block mt-1.5 text-[12.8px] text-muted whitespace-pre-line">
                  <Pill tone="ok">Répondue</Pill>{" "}
                  {op.reponse}
                </span>
              ) : (
                <span className="block mt-1.5">
                  <Pill tone="info">En attente de réponse</Pill>
                </span>
              )}
            </Ligne>
          ) : null}
        </dl>

        <div className="relative overflow-x-auto border border-line rounded-[var(--radius-m)]">
          <table className="w-full border-collapse text-[12.8px]">
            <caption className="sr-only">Écriture en partie double</caption>
            <thead>
              <tr className="bg-surface-2">
                <th className="text-left surtitre text-faint font-semibold px-3 py-2 border-b border-line">
                  Compte
                </th>
                <th className="text-left surtitre text-faint font-semibold px-3 py-2 border-b border-line">
                  Intitulé
                </th>
                <th className="text-right surtitre text-faint font-semibold px-3 py-2 border-b border-line">
                  Débit
                </th>
                <th className="text-right surtitre text-faint font-semibold px-3 py-2 border-b border-line">
                  Crédit
                </th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => (
                <tr key={i} className="border-b border-line last:border-b-0">
                  <td className="px-3 py-2 font-[family-name:var(--font-mono)]">
                    {l.compte}
                  </td>
                  <td className="px-3 py-2 text-muted">{l.libelle}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {fmtNombre(l.debit)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {fmtNombre(l.credit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 -mt-1.5 text-[11.8px] text-faint">
          Écriture générée automatiquement, montants en ariary.
        </p>

        {gererPiece ? (
          <Section titre="Pièce justificative">
            <FormPiece op={op} retour={retour} retourErreur={retourErreur} />
            {op.piece && (brouillon || comptable) && !pieceExigee(op) ? (
              <form action={retirerPiece}>
                {cachees}
                <SubmitButton variant="ghost" sm pendingLabel="Retrait…">
                  Retirer la pièce actuelle
                </SubmitButton>
              </form>
            ) : null}
          </Section>
        ) : null}

        {comptable && op.question && !op.questionTraitee ? (
          <Section titre="Réponse du comptable">
            <form action={repondreQuestion} className="flex flex-col gap-2">
              {cachees}
              <label className="sr-only" htmlFor={`rep-${op.id}`}>
                Réponse du comptable
              </label>
              <textarea
                id={`rep-${op.id}`}
                name="reponse"
                rows={2}
                required
                maxLength={2000}
                className={`${INPUT} resize-y`}
              />
              <SubmitButton
                variant="line"
                sm
                pendingLabel="Envoi…"
                className="self-start min-h-10"
              >
                Répondre
              </SubmitButton>
            </form>
          </Section>
        ) : null}

        {saisie && (!op.question || op.questionTraitee) ? (
          <details className="group rounded-[var(--radius-s)] border border-line px-3.5 py-2.5">
            <summary className="cursor-pointer text-[13.2px] font-semibold text-ink min-h-7 flex items-center">
              Poser une question au comptable
            </summary>
            <form action={poserQuestion} className="flex flex-col gap-2 mt-2.5">
              {cachees}
              <label className="sr-only" htmlFor={`q-${op.id}`}>
                Question au comptable
              </label>
              <textarea
                id={`q-${op.id}`}
                name="question"
                rows={2}
                required
                maxLength={2000}
                placeholder="ex. Faut-il répartir cette dépense entre deux activités ?"
                className={`${INPUT} resize-y`}
              />
              <SubmitButton
                variant="line"
                sm
                pendingLabel="Envoi…"
                className="self-start min-h-10"
              >
                Poser la question
              </SubmitButton>
            </form>
          </details>
        ) : null}

        {comptable && !verrouille ? (
          <details className="rounded-[var(--radius-s)] border border-line px-3.5 py-2.5">
            <summary className="cursor-pointer text-[13.2px] font-semibold text-ink min-h-7 flex items-center">
              Corriger l’imputation (profil comptable)
            </summary>
            <form
              action={reclasserOperation}
              className="flex flex-col gap-3 mt-2.5"
            >
              {cachees}
              <label className="block">
                <span className="block text-[12.3px] font-semibold text-muted mb-1.5">
                  Activité (sans modifier l’écriture)
                </span>
                <select
                  name="activite"
                  defaultValue={op.activiteId ?? ""}
                  className={INPUT}
                >
                  <option value="">Aucune</option>
                  {groupesActivites.map((g) => (
                    <optgroup key={g} label={g}>
                      {donnees.activites
                        .filter((a) => a.groupe === g)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nom}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              {!op.virement ? (
                <label className="block">
                  <span className="block text-[12.3px] font-semibold text-muted mb-1.5">
                    Reclasser le compte
                  </span>
                  <select
                    name="compte"
                    defaultValue={op.compte}
                    className={INPUT}
                  >
                    <option value="">Choisir…</option>
                    {donnees.comptes.map((c) => (
                      <option key={c.numero} value={c.numero}>
                        {c.numero} · {c.libelle}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <SubmitButton
                variant="line"
                sm
                pendingLabel="Enregistrement…"
                className="self-start min-h-10"
              >
                Enregistrer la correction
              </SubmitButton>
            </form>
          </details>
        ) : null}

        {validateur && brouillon && !verrouille && manque.length ? (
          <p className="m-0 text-[12.8px] text-warn">
            Pour valider, il manque :{" "}
            {manque.map((p) => p.libelle.toLowerCase()).join(", ")}.
          </p>
        ) : null}
      </ModalBody>

      <ModalFooter>
        {saisie && brouillon && !verrouille ? (
          <Btn
            type="button"
            variant="ghost"
            onClick={() => setMode("supprimer")}
            className="min-h-10 text-bad hover:text-bad"
          >
            <Trash2 size={14} aria-hidden /> Supprimer
          </Btn>
        ) : null}
        {comptable && op.statut === "validee" && !op.virement && !contrePassePar ? (
          <Btn
            type="button"
            onClick={() => setMode("contrepasser")}
            className="min-h-10"
          >
            <Undo2 size={14} aria-hidden /> Contre-passer
          </Btn>
        ) : null}
        {peutModifier ? (
          <Btn
            type="button"
            onClick={() => setMode("modifier")}
            className="min-h-10"
          >
            <Pencil size={14} aria-hidden /> Modifier
          </Btn>
        ) : null}
        {validateur && brouillon && !verrouille ? (
          <form action={validerOperation}>
            {cachees}
            <SubmitButton
              disabled={manque.length > 0}
              pendingLabel="Validation…"
              title={
                manque.length
                  ? `À compléter : ${manque.map((p) => p.libelle.toLowerCase()).join(", ")}`
                  : undefined
              }
            >
              <CheckCircle2 size={15} aria-hidden /> Valider
            </SubmitButton>
          </form>
        ) : (
          <Btn type="button" onClick={fermer} className="min-h-10">
            Fermer
          </Btn>
        )}
      </ModalFooter>
    </>
  );
}
