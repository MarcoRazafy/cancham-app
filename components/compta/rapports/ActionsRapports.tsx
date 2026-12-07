"use client";

import { Lock, LockOpen } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  CancelButton,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { Btn } from "@/components/ui";
import { remettreMois, rouvrirMois } from "@/lib/actions/compta-rapports";

/** « Marquer comme remis et verrouiller », avec confirmation */
export function BoutonRemettre({
  mois,
  libelle,
  retour,
  operations,
}: {
  mois: string;
  libelle: string;
  retour: string;
  operations: number;
}) {
  return (
    <Modal
      title={`Remettre ${libelle}`}
      trigger={(ouvrir) => (
        <Btn variant="primary" sm type="button" onClick={ouvrir}>
          <Lock size={14} aria-hidden /> Marquer comme remis et verrouiller
        </Btn>
      )}
    >
      {(fermer) => (
        <form action={remettreMois}>
          <input type="hidden" name="mois" value={mois} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              Les{" "}
              <b className="text-ink">
                {operations} opération{operations > 1 ? "s" : ""}
              </b>{" "}
              de {libelle} ne pourront plus être modifiées. Pensez à
              télécharger le dossier pour l’envoyer au comptable. Seul le
              profil Comptable pourra rouvrir le mois.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton pendingLabel="Verrouillage…">
              <Lock size={14} aria-hidden /> Remettre et verrouiller
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}

/** « Rouvrir le mois » (profil Comptable), avec confirmation */
export function BoutonRouvrir({
  mois,
  libelle,
  retour,
}: {
  mois: string;
  libelle: string;
  retour: string;
}) {
  return (
    <Modal
      title={`Rouvrir ${libelle}`}
      trigger={(ouvrir) => (
        <Btn sm type="button" onClick={ouvrir}>
          <LockOpen size={14} aria-hidden /> Rouvrir le mois
        </Btn>
      )}
    >
      {(fermer) => (
        <form action={rouvrirMois}>
          <input type="hidden" name="mois" value={mois} />
          <input type="hidden" name="retour" value={retour} />
          <ModalBody>
            <p className="m-0 text-[13.6px] text-muted">
              Les opérations de {libelle} pourront de nouveau être
              modifiées. Si le cabinet a déjà reçu le dossier, il faudra lui
              envoyer la nouvelle version.
            </p>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton variant="line" pendingLabel="Réouverture…">
              <LockOpen size={14} aria-hidden /> Rouvrir {libelle}
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
