"use client";

import type { ReactNode } from "react";
import { Check, KeyRound } from "lucide-react";
import { ChampPhoto, Field, INPUT, SubmitButton } from "@/components/form-bits";
import { Card } from "@/components/ui";
import { modifierProfilEquipe } from "@/lib/actions/equipe";
import { changerMonMotDePasse } from "@/lib/actions/motdepasse";
import type { User } from "@/lib/types";

// Bandeau en dégradé de la marque : portrait, identité, onglets.
export function BandeauProfil({
  photo,
  identite,
  onglets,
}: {
  photo: ReactNode;
  identite: ReactNode;
  onglets: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(120deg,var(--marque-rouge)_0%,#5a0c16_50%,var(--marque-vert)_100%)] text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl"
      />
      <div className="relative flex flex-wrap items-center gap-5 sm:gap-6 px-5 sm:px-8 pt-7">
        {photo}
        <div className="min-w-0 flex-1 basis-full sm:basis-0">{identite}</div>
      </div>
      {onglets}
    </section>
  );
}

/** Onglet Profil : le formulaire englobe le bandeau, pour que la photo parte avec le reste. */
export function FormulaireProfilEquipe({
  user,
  identite,
  onglets,
  aside,
}: {
  user: User;
  identite: ReactNode;
  onglets: ReactNode;
  aside: ReactNode;
}) {
  return (
    <form action={modifierProfilEquipe}>
      <BandeauProfil
        photo={
          <ChampPhoto
            name="photo"
            retirer="retirerPhoto"
            apercu={user.photo}
            bandeau={{ initiales: user.initiales }}
          />
        }
        identite={identite}
        onglets={onglets}
      />
      <div className="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_300px] items-start p-5 sm:p-8">
        <div className="flex flex-col gap-4 min-w-0">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nom complet">
              <input
                name="nom"
                required
                defaultValue={user.nom}
                autoComplete="name"
                className={INPUT}
              />
            </Field>
            <Field label="Fonction">
              <input
                name="fonction"
                required
                defaultValue={user.fonction}
                autoComplete="organization-title"
                placeholder="Ex. Chargée des adhésions"
                className={INPUT}
              />
            </Field>
            <Field label="E-mail">
              <input
                type="email"
                name="email"
                required
                defaultValue={user.email}
                autoComplete="email"
                className={INPUT}
              />
            </Field>
            <Field label="Téléphone">
              <input
                type="tel"
                name="tel"
                defaultValue={user.tel ?? ""}
                autoComplete="tel"
                placeholder="+261 34 00 000 00"
                className={INPUT}
              />
            </Field>
          </div>
          <div className="flex justify-end pt-1">
            <SubmitButton pendingLabel="Enregistrement…">
              <Check size={15} /> Enregistrer le profil
            </SubmitButton>
          </div>
        </div>
        {aside}
      </div>
    </form>
  );
}

export function FormulaireMotDePasse({
  email,
  minimum,
  sansCadre = false,
}: {
  email: string;
  minimum: number;
  /** Déjà dans une carte : pas de second cadre. */
  sansCadre?: boolean;
}) {
  const Cadre = sansCadre ? "div" : Card;
  return (
    <Cadre className={sansCadre ? "" : "p-6"}>
      <h2 className="text-[17px] m-0 mb-1">Mot de passe</h2>
      <p className="m-0 mb-4 text-[13px] text-muted">
        Remplacez le mot de passe provisoire reçu par e-mail, ou changez le
        vôtre. Vos autres sessions ouvertes seront fermées.
      </p>
      <form action={changerMonMotDePasse} className="flex flex-col gap-4">
        <input
          type="text"
          name="identifiant"
          autoComplete="username"
          value={email}
          hidden
          readOnly
        />
        <Field label="Mot de passe actuel">
          <input
            type="password"
            name="actuel"
            required
            autoComplete="current-password"
            className={INPUT}
          />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Nouveau mot de passe"
            hint={`${minimum} caractères au moins.`}
          >
            <input
              type="password"
              name="nouveau"
              required
              minLength={minimum}
              autoComplete="new-password"
              className={INPUT}
            />
          </Field>
          <Field label="Confirmation">
            <input
              type="password"
              name="confirmation"
              required
              minLength={minimum}
              autoComplete="new-password"
              className={INPUT}
            />
          </Field>
        </div>
        <div className="flex justify-end pt-1">
          <SubmitButton pendingLabel="Enregistrement…">
            <KeyRound size={15} /> Changer le mot de passe
          </SubmitButton>
        </div>
      </form>
    </Cadre>
  );
}
