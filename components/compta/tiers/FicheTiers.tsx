"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  CancelButton,
  Field,
  FermerApresEnvoi,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { Btn } from "@/components/ui";
import { enregistrerTiers, supprimerTiers } from "@/lib/actions/compta-tiers";
import type { Tiers, TypeTiers } from "@/lib/compta/types";
import { TYPE_TIERS_LABEL } from "@/components/compta/tiers/libelles";

export interface MembrePlateforme {
  id: string;
  nom: string;
  /** Fiche comptable déjà rattachée à ce membre */
  tiersId: string | null;
}

/** Création ou modification d’une fiche, dans une fenêtre */
export function FicheTiers({
  tiers,
  typeDefaut = "membre",
  membres,
  operations = 0,
  retour,
}: {
  tiers?: Tiers;
  typeDefaut?: TypeTiers;
  membres: MembrePlateforme[];
  operations?: number;
  retour: string;
}) {
  const titre = tiers
    ? `Fiche de ${tiers.nom}`
    : typeDefaut === "prestataire"
      ? "Nouveau prestataire"
      : "Nouveau membre ou client";
  return (
    <Modal
      title={titre}
      wide
      trigger={(ouvrir) =>
        tiers ? (
          <button
            type="button"
            onClick={ouvrir}
            aria-label={`Modifier la fiche de ${tiers.nom}`}
            className="inline-flex items-center justify-center w-10 h-10 rounded-[var(--radius-s)] border border-transparent bg-transparent text-muted cursor-pointer hover:text-ink hover:bg-surface-2"
          >
            <Pencil size={15} aria-hidden />
          </button>
        ) : (
          <Btn variant="primary" type="button" onClick={ouvrir}>
            <Plus size={16} aria-hidden />
            {typeDefaut === "prestataire"
              ? "Nouveau prestataire"
              : "Nouveau membre ou client"}
          </Btn>
        )
      }
    >
      {(fermer) => (
        <>
          <form action={enregistrerTiers}>
            <FermerApresEnvoi fermer={fermer} />
            <input type="hidden" name="retour" value={retour} />
            {tiers ? <input type="hidden" name="id" value={tiers.id} /> : null}
            <ModalBody>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[minmax(0,1fr)_180px]">
                <Field label="Nom ou raison sociale">
                  <input
                    name="nom"
                    required
                    maxLength={120}
                    defaultValue={tiers?.nom}
                    className={INPUT}
                    autoComplete="off"
                  />
                </Field>
                <Field label="Type">
                  <select
                    name="type"
                    defaultValue={tiers?.type ?? typeDefaut}
                    className={INPUT}
                  >
                    {(Object.keys(TYPE_TIERS_LABEL) as TypeTiers[]).map((t) => (
                      <option key={t} value={t}>
                        {TYPE_TIERS_LABEL[t]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Adresse">
                <input
                  name="adresse"
                  maxLength={200}
                  defaultValue={tiers?.adresse}
                  className={INPUT}
                />
              </Field>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="NIF">
                  <input
                    name="nif"
                    maxLength={40}
                    defaultValue={tiers?.nif}
                    className={`${INPUT} font-mono`}
                    inputMode="numeric"
                  />
                </Field>
                <Field label="STAT">
                  <input
                    name="stat"
                    maxLength={40}
                    defaultValue={tiers?.stat}
                    className={`${INPUT} font-mono`}
                    inputMode="numeric"
                  />
                </Field>
                <Field label="RCS">
                  <input
                    name="rcs"
                    maxLength={40}
                    defaultValue={tiers?.rcs}
                    className={`${INPUT} font-mono`}
                  />
                </Field>
                <Field label="CIN (personne physique)">
                  <input
                    name="cin"
                    maxLength={40}
                    defaultValue={tiers?.cin}
                    className={`${INPUT} font-mono`}
                  />
                </Field>
              </div>
              <Field
                label="Membre de la plateforme"
                hint="Lie la fiche à l’adhérent. Ses cotisations payées en ligne y seront enregistrées."
              >
                <select
                  name="memberId"
                  defaultValue={tiers?.memberId ?? ""}
                  className={INPUT}
                >
                  <option value="">Aucun</option>
                  {membres.map((m) => {
                    const pris = m.tiersId !== null && m.tiersId !== tiers?.id;
                    return (
                      <option key={m.id} value={m.id} disabled={pris}>
                        {m.nom}
                        {pris ? " (déjà rattaché)" : ""}
                      </option>
                    );
                  })}
                </select>
              </Field>
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
              <SubmitButton pendingLabel="Enregistrement…">
                Enregistrer la fiche
              </SubmitButton>
            </ModalFooter>
          </form>
          {tiers ? (
            <form
              action={supprimerTiers}
              className="px-5 pb-4 -mt-1 flex items-center justify-between gap-3 flex-wrap"
            >
              <input type="hidden" name="retour" value={retour} />
              <input type="hidden" name="id" value={tiers.id} />
              <span className="text-[12.3px] text-faint">
                {operations
                  ? `Cette fiche a ${operations} opération${operations > 1 ? "s" : ""}, elle ne peut pas être supprimée.`
                  : "Aucune opération enregistrée."}
              </span>
              {operations ? null : (
                <SubmitButton
                  variant="ghost"
                  sm
                  pendingLabel="Suppression…"
                  className="text-bad hover:text-bad min-h-10"
                >
                  <Trash2 size={14} aria-hidden /> Supprimer la fiche
                </SubmitButton>
              )}
            </form>
          ) : null}
        </>
      )}
    </Modal>
  );
}
