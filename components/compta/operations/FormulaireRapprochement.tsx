"use client";

// Rapprochement : le solde réel (relevé bancaire, solde MVola, comptage de
// caisse) comparé au solde calculé à partir des opérations, à une date.

import { useState } from "react";
import { CheckCircle2, CircleAlert, Trash2 } from "lucide-react";
import {
  CancelButton,
  Field,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { Banner, Pill } from "@/components/ui";
import {
  enregistrerRapprochement,
  supprimerRapprochement,
} from "@/lib/actions/compta-operations";
import { fmtCompta, fmtJour, lireNombre } from "@/lib/compta/format";
import type { DeviseCompta } from "@/lib/compta/types";
import { useFermerFenetre } from "@/components/compta/operations/FenetreUrl";

export interface TresorerieRappro {
  id: string;
  nom: string;
  devise: DeviseCompta;
  ouverture: number;
  /** Mouvements de l’exercice : date et effet sur le solde (frais déduits) */
  mouvements: { date: string; delta: number }[];
  historique: { id: string; date: string; soldeReel: number }[];
}

function soldeCalcule(t: TresorerieRappro, jour: string): number {
  let b = t.ouverture;
  for (const m of t.mouvements) if (m.date <= jour) b += m.delta;
  return b;
}

const source = (id: string) =>
  id === "MV"
    ? "le solde affiché dans MVola"
    : id === "CA" || id === "CD"
      ? "le comptage de la caisse"
      : "le solde du relevé bancaire";

export function FormulaireRapprochement({
  tresoreries,
  trInitial,
  dateInitiale,
  annee,
  clotures,
  saisie,
  retour,
  retourErreur,
  erreur,
}: {
  tresoreries: TresorerieRappro[];
  trInitial: string;
  dateInitiale: string;
  annee: number;
  clotures: string[];
  saisie: boolean;
  retour: string;
  retourErreur: string;
  erreur?: string;
}) {
  const fermer = useFermerFenetre();
  const [tr, setTr] = useState(
    tresoreries.some((t) => t.id === trInitial)
      ? trInitial
      : (tresoreries[0]?.id ?? ""),
  );
  const [jour, setJour] = useState(dateInitiale);
  const [reel, setReel] = useState("");
  const t = tresoreries.find((x) => x.id === tr);
  const calcule = t && jour ? soldeCalcule(t, jour) : null;
  const ecart =
    calcule !== null && reel.trim() !== "" ? lireNombre(reel) - calcule : null;
  const verrouille = clotures.includes(jour.slice(0, 7));

  return (
    <>
      <form action={enregistrerRapprochement}>
        <input type="hidden" name="retour" value={retour} />
        <input type="hidden" name="retourErreur" value={retourErreur} />
        <ModalBody>
          {erreur ? (
            <Banner tone="bad" icon={<CircleAlert size={16} />}>
              {erreur}
            </Banner>
          ) : null}
          <p className="m-0 text-[13.4px] text-muted">
            Saisissez {source(tr)} à une date donnée. Il sera comparé au
            solde calculé d’après les opérations enregistrées.
          </p>

          <Field label="Compte de trésorerie">
            <select
              name="tresorerie"
              value={tr}
              onChange={(e) => setTr(e.target.value)}
              className={INPUT}
              disabled={!saisie}
            >
              {tresoreries.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nom} ({x.devise === "CAD" ? "$CA" : "Ar"})
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Date">
              <input
                type="date"
                name="date"
                required
                min={`${annee}-01-01`}
                max={`${annee}-12-31`}
                value={jour}
                onChange={(e) => setJour(e.target.value)}
                className={INPUT}
                disabled={!saisie}
              />
            </Field>
            <Field label={`Solde réel (${t?.devise === "CAD" ? "$CA" : "Ar"})`}>
              <input
                name="soldeReel"
                inputMode="decimal"
                autoComplete="off"
                required
                value={reel}
                onChange={(e) => setReel(e.target.value)}
                placeholder="0"
                className={`${INPUT} tabular-nums`}
                disabled={!saisie}
              />
            </Field>
          </div>

          {t && calcule !== null ? (
            <div
              aria-live="polite"
              className="rounded-[var(--radius-s)] bg-surface-2 px-3.5 py-3 text-[13.2px] flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-muted">
                Solde calculé au {fmtJour(jour)} :{" "}
                <b className="text-ink tabular-nums">
                  {fmtCompta(calcule, t.devise)}
                </b>
              </span>
              {ecart === null ? null : Math.abs(ecart) < 1 ? (
                <Pill tone="ok" icon={<CheckCircle2 size={11} aria-hidden />}>
                  Concordant
                </Pill>
              ) : (
                <Pill tone="bad">Écart de {fmtCompta(ecart, t.devise)}</Pill>
              )}
            </div>
          ) : null}
          {verrouille ? (
            <p className="m-0 text-[12.8px] text-warn">
              Ce mois a été remis au comptable. Choisissez une autre date.
            </p>
          ) : null}
        </ModalBody>
        <ModalFooter>
          <CancelButton onClick={fermer} />
          {saisie ? (
            <SubmitButton
              disabled={verrouille || !jour || reel.trim() === ""}
              pendingLabel="Enregistrement…"
            >
              Comparer et enregistrer
            </SubmitButton>
          ) : null}
        </ModalFooter>
      </form>

      {t && t.historique.length ? (
        <div className="px-5 pb-5">
          <h4 className="m-0 mb-2 surtitre text-faint">
            Historique · {t.nom}
          </h4>
          <div className="relative overflow-x-auto border border-line rounded-[var(--radius-m)]">
            <table className="w-full border-collapse text-[12.8px]">
              <thead>
                <tr className="bg-surface-2">
                  {["Date", "Réel", "Calculé", "Écart", ""].map((h, i) => (
                    <th
                      key={h || i}
                      className={`surtitre text-faint font-semibold px-3 py-2 border-b border-line ${i === 0 ? "text-left" : "text-right"}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.historique.map((r) => {
                  const c = soldeCalcule(t, r.date);
                  const e = r.soldeReel - c;
                  const ok = Math.abs(e) < 1;
                  return (
                    <tr key={r.id} className="border-b border-line last:border-b-0">
                      <td className="px-3 py-2">{fmtJour(r.date)}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {fmtCompta(r.soldeReel, t.devise)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                        {fmtCompta(c, t.devise)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right tabular-nums whitespace-nowrap font-semibold ${ok ? "text-success" : "text-bad"}`}
                      >
                        {ok ? "Concordant" : fmtCompta(e, t.devise)}
                      </td>
                      <td className="px-2 py-1 text-right">
                        {saisie && !clotures.includes(r.date.slice(0, 7)) ? (
                          <form action={supprimerRapprochement}>
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="retour" value={retourErreur} />
                            <input
                              type="hidden"
                              name="retourErreur"
                              value={retourErreur}
                            />
                            <button
                              type="submit"
                              aria-label={`Supprimer le rapprochement du ${fmtJour(r.date)}`}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-s)] border-0 bg-transparent text-faint cursor-pointer hover:text-bad hover:bg-surface-2"
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
