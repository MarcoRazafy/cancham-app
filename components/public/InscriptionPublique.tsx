"use client";

import { suffixeCad } from "@/lib/devises";
import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  CancelButton,
  Field,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import {
  ChampsCoordonnees,
  NoteIndisponible,
} from "@/components/forms/EventForms";
import {
  ChoixBillet,
  premierBilletLibre,
} from "@/components/forms/ChoixBillet";
import { inscriptionPublique } from "@/lib/actions/events";
import type { Billet } from "@/lib/billets-evenement";
import { fmtMoney } from "@/lib/format";

export function InscriptionPublique({
  event,
  tauxCad = null,
}: {
  /** Taux Ar/$CA pour l'équivalent indicatif des prix */
  tauxCad?: number | null;
  event: {
    id: string;
    titre: string;
    lieu: string;
    restantes: number;
    billets: Billet[];
    /** Billets payants réglables en ligne (montant suffisant, moyen de paiement actif) */
    enLigne: string[];
  };
}) {
  // Le billet se choisit sur la page, avant d'ouvrir le formulaire
  const [billet, setBillet] = useState(() => premierBilletLibre(event.billets));
  const payant = (billet?.prix ?? 0) > 0;
  const enLigne = payant && !!billet && event.enLigne.includes(billet.id);
  // Un billet payant se règle uniquement en ligne : sans paiement en ligne, pas d'inscription
  const bloque = payant && !enLigne;

  return (
    <div className="flex flex-col gap-4">
      {event.billets.length > 1 ? (
        <ChoixBillet
          billets={event.billets}
          onChoix={setBillet}
          tauxCad={tauxCad}
        />
      ) : null}
      <Modal
        title="Inscription à l’événement"
        trigger={(ouvrir) => (
          <button
            type="button"
            onClick={ouvrir}
            disabled={!billet || bloque}
            className="btn-action w-full"
          >
            S’inscrire <ArrowRight size={16} />
          </button>
        )}
      >
        {(fermer) => (
          <form action={inscriptionPublique}>
            <input type="hidden" name="eventId" value={event.id} />
            <input type="hidden" name="billet" value={billet?.id ?? ""} />
            <ModalBody>
              <div>
                <div className="font-semibold text-[15px]">{event.titre}</div>
                <div className="text-[12.5px] text-muted">
                  {event.lieu} · {event.restantes} place
                  {event.restantes > 1 ? "s" : ""} restante
                  {event.restantes > 1 ? "s" : ""}
                  {event.billets.length > 1 && billet
                    ? ` · billet ${billet.nom}`
                    : ""}
                </div>
              </div>

              <Field label="Nom de l’entreprise">
                <input
                  type="text"
                  name="entreprise"
                  required
                  maxLength={120}
                  autoComplete="organization"
                  placeholder="Votre entreprise — N/A à titre personnel"
                  className={INPUT}
                />
              </Field>

              <Field
                label="Nom du représentant"
                hint="Vous recevez votre QR code par e-mail."
              >
                <input
                  type="text"
                  name="representant"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Prénom et nom"
                  className={INPUT}
                />
              </Field>

              <ChampsCoordonnees />

              {payant && billet ? (
                <p className="text-[13px] text-warn bg-warn-soft rounded-[var(--radius-s)] px-3.5 py-3 m-0">
                  <b>
                    {event.billets.length > 1
                      ? `Billet ${billet.nom}`
                      : "Événement payant"}{" "}
                    · {fmtMoney(billet.prix)}
                    {suffixeCad(billet.prix, tauxCad)} par personne
                  </b>
                  <br />À l’étape suivante, vous payez en ligne. Votre place est
                  confirmée, et votre QR code envoyé, dès le paiement reçu.
                </p>
              ) : null}
            </ModalBody>
            <ModalFooter>
              <CancelButton onClick={fermer} />
              <SubmitButton pendingLabel="Inscription…">
                {enLigne ? (
                  <>
                    Suivant <ArrowRight size={14} />
                  </>
                ) : (
                  <>
                    <Check size={14} /> Confirmer l’inscription
                  </>
                )}
              </SubmitButton>
            </ModalFooter>
          </form>
        )}
      </Modal>
      {bloque ? <NoteIndisponible /> : null}
    </div>
  );
}
