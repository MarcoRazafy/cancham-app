"use client";

// Champ « Reçu de / Payé à » : liste des fiches connues et ajout d’une
// nouvelle fiche sans quitter la saisie (elle apparaît aussitôt dans
// Membres & prestataires).

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { ChevronDown, Plus, UserPlus } from "lucide-react";
import { Field } from "@/components/form-bits";
import { INPUT } from "@/components/style-champs";
import { Btn } from "@/components/ui";
import { TYPE_TIERS_LABEL } from "@/components/compta/tiers/libelles";
import { creerFicheRapide } from "@/lib/actions/compta-tiers";
import { normaliser } from "@/lib/compta/format";
import type { TypeTiers } from "@/lib/compta/types";

export interface FicheConnue {
  nom: string;
  type: TypeTiers;
}

const MAX_PROPOSEES = 8;
const TYPES: TypeTiers[] = ["prestataire", "client", "membre", "bailleur"];

export function ChoixTiers({
  label,
  valeur,
  onChange,
  fiches,
  sens,
}: {
  label: string;
  valeur: string;
  onChange: (nom: string) => void;
  fiches: FicheConnue[];
  sens: "entree" | "sortie";
}) {
  const id = useId();
  const typeParDefaut: TypeTiers = sens === "sortie" ? "prestataire" : "client";
  const libelleAjout =
    sens === "sortie" ? "Ajouter un prestataire" : "Ajouter un membre ou client";

  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const [ajout, setAjout] = useState(false);
  const [ajoutees, setAjoutees] = useState<FicheConnue[]>([]);
  const [nouvelle, setNouvelle] = useState<{
    nom: string;
    type: TypeTiers;
    nif: string;
    stat: string;
  }>({ nom: "", type: typeParDefaut, nif: "", stat: "" });
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [envoi, setEnvoi] = useState(false);

  const toutes = useMemo(() => {
    const vues = new Set<string>();
    return [...fiches, ...ajoutees].filter((f) => {
      const cle = normaliser(f.nom);
      if (vues.has(cle)) return false;
      vues.add(cle);
      return true;
    });
  }, [fiches, ajoutees]);

  const cherche = normaliser(valeur);
  const prioritaire = (t: TypeTiers) =>
    sens === "sortie" ? t === "prestataire" : t !== "prestataire";
  const proposees = toutes
    .filter((f) => !cherche || normaliser(f.nom).includes(cherche))
    .sort(
      (a, b) =>
        Number(prioritaire(b.type)) - Number(prioritaire(a.type)) ||
        a.nom.localeCompare(b.nom, "fr"),
    )
    .slice(0, MAX_PROPOSEES);
  const exacte = toutes.some((f) => normaliser(f.nom) === cherche);
  const nbOptions = proposees.length + 1;

  const choisir = (nom: string) => {
    onChange(nom);
    setOuvert(false);
    setActif(-1);
    setMessage("");
  };

  const ouvrirAjout = () => {
    setNouvelle({
      nom: exacte ? "" : valeur.trim(),
      type: typeParDefaut,
      nif: "",
      stat: "",
    });
    setErreur("");
    setMessage("");
    setOuvert(false);
    setAjout(true);
  };

  const clavier = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOuvert(true);
      setActif((i) => (i + 1) % nbOptions);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOuvert(true);
      setActif((i) => (i <= 0 ? nbOptions - 1 : i - 1));
    } else if (e.key === "Enter" && ouvert && actif >= 0) {
      e.preventDefault();
      // Option 0 : ajout d’une fiche, puis les fiches proposées
      if (actif === 0) ouvrirAjout();
      else choisir(proposees[actif - 1].nom);
    } else if (e.key === "Escape" && ouvert) {
      e.preventDefault();
      e.stopPropagation();
      setOuvert(false);
    }
  };

  const ajouter = async () => {
    if (!nouvelle.nom.trim()) {
      setErreur("Indiquez le nom de la fiche.");
      return;
    }
    setEnvoi(true);
    setErreur("");
    try {
      const r = await creerFicheRapide(nouvelle);
      if (!r.ok) {
        setErreur(r.erreur);
        return;
      }
      setAjoutees((l) => [...l, { nom: r.nom, type: r.type }]);
      onChange(r.nom);
      setAjout(false);
      setMessage(
        r.existait
          ? `« ${r.nom} » existait déjà, la fiche est choisie.`
          : `Fiche « ${r.nom} » créée dans Membres & prestataires.`,
      );
    } catch {
      setErreur("La fiche n’a pas pu être créée. Réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="relative">
      <label
        htmlFor={id}
        className="block text-[12.3px] font-semibold text-muted mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name="tiers"
          role="combobox"
          aria-expanded={ouvert}
          aria-controls={`${id}-liste`}
          aria-autocomplete="list"
          aria-activedescendant={
            ouvert && actif >= 0 ? `${id}-option-${actif}` : undefined
          }
          value={valeur}
          onChange={(e) => {
            onChange(e.target.value);
            setOuvert(true);
            setActif(-1);
            setMessage("");
          }}
          onFocus={() => setOuvert(true)}
          onClick={() => setOuvert(true)}
          onBlur={() => setOuvert(false)}
          onKeyDown={clavier}
          autoComplete="off"
          placeholder="Membre, client ou prestataire"
          className={`${INPUT} pr-9`}
        />
        <ChevronDown
          size={16}
          aria-hidden
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-faint"
        />
      </div>

      {ouvert ? (
        <ul
          id={`${id}-liste`}
          role="listbox"
          aria-label={label}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 z-30 mt-1 m-0 p-1 list-none max-h-64 overflow-y-auto rounded-[var(--radius-s)] border border-line bg-surface shadow-[0_14px_34px_-14px_rgb(15_29_44/0.4)]"
        >
          <li
            id={`${id}-option-0`}
            role="option"
            aria-selected={actif === 0}
            onClick={ouvrirAjout}
            className={`flex items-center gap-2 min-h-10 mb-1 px-3 py-2 rounded-[6px] border-b border-line cursor-pointer text-[13.4px] font-semibold text-accent ${
              actif === 0 ? "bg-surface-2" : "hover:bg-surface-2"
            }`}
          >
            <Plus size={15} aria-hidden className="shrink-0" />
            <span className="truncate">
              {libelleAjout}
              {valeur.trim() && !exacte ? ` « ${valeur.trim()} »` : ""}
            </span>
          </li>
          {proposees.map((f, i) => (
            <li
              key={f.nom}
              id={`${id}-option-${i + 1}`}
              role="option"
              aria-selected={actif === i + 1}
              onClick={() => choisir(f.nom)}
              className={`flex items-center justify-between gap-3 min-h-10 px-3 py-2 rounded-[6px] cursor-pointer text-[13.4px] text-ink ${
                actif === i + 1 ? "bg-surface-2" : "hover:bg-surface-2"
              }`}
            >
              <span className="truncate">{f.nom}</span>
              <span className="shrink-0 text-[11.5px] text-faint">
                {TYPE_TIERS_LABEL[f.type]}
              </span>
            </li>
          ))}
          {proposees.length ? null : (
            <li
              role="presentation"
              className="px-3 py-2 text-[12.8px] text-faint"
            >
              Aucune fiche ne correspond.
            </li>
          )}
        </ul>
      ) : null}

      {ajout ? (
        <div
          role="group"
          aria-label={libelleAjout}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
              e.preventDefault();
              void ajouter();
            }
          }}
          className="mt-2 flex flex-col gap-2.5 rounded-[var(--radius-s)] border border-line bg-surface-2 p-3"
        >
          <p className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <UserPlus size={14} aria-hidden /> Nouvelle fiche
          </p>
          <Field label="Nom ou raison sociale">
            <input
              autoFocus
              value={nouvelle.nom}
              onChange={(e) => setNouvelle({ ...nouvelle, nom: e.target.value })}
              maxLength={160}
              className={INPUT}
            />
          </Field>
          <Field label="Type">
            <select
              value={nouvelle.type}
              onChange={(e) =>
                setNouvelle({ ...nouvelle, type: e.target.value as TypeTiers })
              }
              className={INPUT}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_TIERS_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-2.5 grid-cols-2">
            <Field label="NIF (facultatif)">
              <input
                value={nouvelle.nif}
                onChange={(e) => setNouvelle({ ...nouvelle, nif: e.target.value })}
                maxLength={40}
                className={INPUT}
              />
            </Field>
            <Field label="STAT (facultatif)">
              <input
                value={nouvelle.stat}
                onChange={(e) => setNouvelle({ ...nouvelle, stat: e.target.value })}
                maxLength={40}
                className={INPUT}
              />
            </Field>
          </div>
          {erreur ? (
            <p role="alert" className="m-0 text-[12.5px] text-bad">
              {erreur}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Btn
              type="button"
              variant="ghost"
              sm
              onClick={() => setAjout(false)}
              className="min-h-10"
            >
              Annuler
            </Btn>
            <Btn
              type="button"
              variant="primary"
              sm
              onClick={() => void ajouter()}
              disabled={envoi}
              className="min-h-10"
            >
              {envoi ? "Ajout…" : "Ajouter la fiche"}
            </Btn>
          </div>
        </div>
      ) : null}

      {message ? (
        <p role="status" className="m-0 mt-1 text-[11.5px] text-success">
          {message}
        </p>
      ) : null}
    </div>
  );
}
