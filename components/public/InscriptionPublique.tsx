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
    /** Nombre de places affiché (sinon seul « Complet » apparaît) */
    afficherPlaces: boolean;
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
  // Billet de groupe (table de 10…) : une ligne par personne, l'acheteur en premier
  const personnes = billet?.personnes ?? 1;

  return (
    <div className="flex flex-col gap-4">
      {event.billets.length > 1 ? (
        <ChoixBillet
          billets={event.billets}
          onChoix={setBillet}
          tauxCad={tauxCad}
          afficherPlaces={event.afficherPlaces}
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
                  {event.lieu}
                  {event.afficherPlaces
                    ? ` · ${event.restantes} place${event.restantes > 1 ? "s" : ""} restante${event.restantes > 1 ? "s" : ""}`
                    : ""}
                  {event.billets.length > 1 && billet
                    ? ` · billet ${billet.nom}`
                    : ""}
                  {personnes > 1 ? ` · ${personnes} personnes` : ""}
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

              <Personne
                titre={personnes > 1 ? "Personne 1 · vous" : null}
                hint={
                  personnes > 1
                    ? "Vous recevez les QR codes de toutes les personnes par e-mail."
                    : "Vous recevez votre QR code par e-mail."
                }
              >
                <ChampsCoordonnees />
              </Personne>

              {Array.from({ length: personnes - 1 }, (_, k) => (
                <Personne
                  key={`${billet?.id}-${k}`}
                  titre={`Personne ${k + 2}`}
                  facultatif
                />
              ))}

              {payant && billet ? (
                <p className="text-[13px] text-warn bg-warn-soft rounded-[var(--radius-s)] px-3.5 py-3 m-0">
                  <b>
                    {event.billets.length > 1
                      ? `Billet ${billet.nom}`
                      : "Événement payant"}{" "}
                    · {fmtMoney(billet.prix)}
                    {suffixeCad(billet.prix, tauxCad)}{" "}
                    {personnes > 1 ? `pour ${personnes} personnes` : "par personne"}
                  </b>
                  <br />
                  {personnes > 1
                    ? "À l’étape suivante, vous payez en ligne. Les places sont confirmées, et les QR codes envoyés, dès le paiement reçu."
                    : "À l’étape suivante, vous payez en ligne. Votre place est confirmée, et votre QR code envoyé, dès le paiement reçu."}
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

// Une personne inscrite : nom et prénom, fonction, puis ses coordonnées. Les coordonnées de
// l'acheteur viennent en enfants (obligatoires) ; celles des personnes suivantes d'un billet
// de groupe sont facultatives, seul le nom est demandé.
function Personne({
  titre,
  hint,
  facultatif = false,
  children,
}: {
  titre: string | null;
  hint?: string;
  facultatif?: boolean;
  children?: React.ReactNode;
}) {
  const champs = (
    <>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Nom et prénom" hint={hint}>
          <input
            type="text"
            name="representant"
            required
            maxLength={80}
            autoComplete={facultatif ? "off" : "name"}
            placeholder="Prénom et nom"
            className={INPUT}
          />
        </Field>
        <Field label={facultatif ? "Fonction (facultatif)" : "Fonction"}>
          <input
            type="text"
            name="fonction"
            required={!facultatif}
            maxLength={80}
            autoComplete={facultatif ? "off" : "organization-title"}
            placeholder="Ex. Directrice commerciale"
            className={INPUT}
          />
        </Field>
      </div>
      {facultatif ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Téléphone (facultatif)">
            <input
              type="tel"
              name="telephonePersonne"
              maxLength={30}
              autoComplete="off"
              placeholder="+261 34 00 000 00"
              className={INPUT}
            />
          </Field>
          <Field
            label="E-mail (facultatif)"
            hint="Pour qu’elle reçoive aussi son QR code."
          >
            <input
              type="email"
              name="emailPersonne"
              maxLength={120}
              autoComplete="off"
              placeholder="nom@entreprise.mg"
              className={INPUT}
            />
          </Field>
        </div>
      ) : (
        children
      )}
    </>
  );
  if (!titre) return champs;
  return (
    <fieldset className="m-0 min-w-0 rounded-[var(--radius-s)] border border-line px-3.5 pb-3.5 pt-1 flex flex-col gap-3.5">
      <legend className="px-1 text-[12.5px] font-semibold text-ink">
        {titre}
      </legend>
      {champs}
    </fieldset>
  );
}
