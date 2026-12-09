"use client";

import { CheckCheck } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  CancelButton,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { validerCompletes } from "@/lib/actions/compta-operations";

/** Valide d’un coup les brouillons dont seule la validation manque */
export function ValiderCompletes({
  ids,
  retour,
}: {
  ids: string[];
  retour: string;
}) {
  const n = ids.length;
  const libelle = `Valider ${n > 1 ? `les ${n} opérations complètes` : "l’opération complète"}`;
  return (
    <Modal
      title={libelle}
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          className="btn-contour btn-contour-sm text-success hover:bg-success-soft"
        >
          <CheckCheck size={15} aria-hidden /> {libelle}
        </button>
      )}
    >
      {(fermer) => (
        <form action={validerCompletes}>
          <input type="hidden" name="ids" value={ids.join(",")} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              {n > 1 ? `Ces ${n} brouillons sont complets` : "Ce brouillon est complet"}{" "}
              (date, compte, activité quand le compte l’exige, pièce quand une
              référence externe est indiquée). Une fois {n > 1 ? "validés" : "validé"}, seul le
              profil Comptable pourra {n > 1 ? "les" : "le"} corriger.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Validation…">
              <CheckCheck size={15} aria-hidden /> Valider
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
