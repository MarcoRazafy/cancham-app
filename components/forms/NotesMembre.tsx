"use client";

import { Lock, Send, Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";
import {
  CancelButton,
  INPUT,
  ModalBody,
  ModalFooter,
  SubmitButton,
} from "@/components/form-bits";
import { ilYa } from "@/components/admin/LigneJournal";
import { TexteLie } from "@/components/TexteLie";
import { Card } from "@/components/ui";
import { ajouterNoteMembre, supprimerNoteMembre } from "@/lib/actions/members";
import { initialesDe } from "@/lib/avatars";
import type { NoteMembre } from "@/lib/types";

export function NotesMembre({
  memberId,
  notes,
  fil = false,
}: {
  memberId: string;
  notes: NoteMembre[];
  /** Barre d’écriture compacte et notes en bulles, sans carte autour. */
  fil?: boolean;
}) {
  if (fil)
    return (
      <div>
        <form
          action={ajouterNoteMembre}
          className="flex items-center gap-2 rounded-[14px] border border-line bg-surface pl-3.5 pr-1.5 py-1.5 focus-within:border-accent"
        >
          <input type="hidden" name="memberId" value={memberId} />
          <input
            name="texte"
            required
            maxLength={2000}
            autoComplete="off"
            aria-label="Nouvelle note pour l’équipe"
            placeholder="Écrire une note pour l’équipe…"
            className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-[13.6px] text-ink outline-none placeholder:text-faint"
          />
          <SubmitButton sm pendingLabel="…" aria-label="Ajouter la note">
            <Send size={14} />
          </SubmitButton>
        </form>
        <p className="m-0 mt-2 flex items-center gap-1.5 text-[12px] text-faint">
          <Lock size={12} className="shrink-0" /> Visible du back-office
          seulement, jamais du membre.
        </p>
        {notes.length ? (
          <ul className="m-0 mt-4 flex list-none flex-col gap-3 p-0">
            {notes.map((n) => (
              <li key={n.id} className="flex items-start gap-2.5">
                <span
                  aria-hidden
                  className="w-8 h-8 rounded-full bg-navy-soft text-navy text-[11px] font-bold flex items-center justify-center shrink-0"
                >
                  {initialesDe(n.auteur)}
                </span>
                <div className="min-w-0 flex-1 rounded-[4px_14px_14px_14px] bg-surface-2 px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="m-0 text-[13.6px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">
                      <TexteLie texte={n.texte} />
                    </p>
                    <SupprimerNote note={n} />
                  </div>
                  <div className="mt-0.5 text-[11.8px] text-faint">
                    {n.moi ? "Vous" : n.auteur} · {ilYa(n.date)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5">
        <div className="w-[3px] self-stretch min-h-[18px] rounded-sm bg-accent" />
        <h2 className="m-0 text-[17px] font-semibold">
          Commentaires de l’équipe
        </h2>
      </div>

      <p className="m-0 mt-2 flex items-start gap-1.5 text-[12.6px] text-muted">
        <Lock size={13} className="mt-px shrink-0" />
        <span>
          Visibles du back-office seulement. Le membre ne les voit jamais, et
          ils ne partent dans aucun courriel.
        </span>
      </p>

      <form action={ajouterNoteMembre} className="mt-4 flex flex-col gap-2.5">
        <input type="hidden" name="memberId" value={memberId} />
        <textarea
          name="texte"
          rows={3}
          required
          maxLength={2000}
          aria-label="Nouveau commentaire"
          placeholder="Ce qu’il faut savoir sur ce membre, pour l’équipe…"
          className={INPUT}
        />
        <div className="flex justify-end">
          <SubmitButton sm pendingLabel="Enregistrement…">
            <Send size={13} /> Ajouter le commentaire
          </SubmitButton>
        </div>
      </form>

      {notes.length ? (
        <ul className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
          {notes.map((n) => (
            <li
              key={n.id}
              className="rounded-[var(--radius-m)] border border-line bg-surface-2 px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="m-0 text-[13.6px] leading-relaxed whitespace-pre-line">
                  <TexteLie texte={n.texte} />
                </p>
                <SupprimerNote note={n} />
              </div>
              <div className="mt-2 text-[12.2px] text-faint">
                {n.moi ? "Vous" : n.auteur} · {ilYa(n.date)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 mt-5 rounded-[var(--radius-m)] border border-dashed border-line px-4 py-6 text-center text-[13.2px] text-muted">
          Aucun commentaire sur ce membre.
        </p>
      )}
    </Card>
  );
}

function SupprimerNote({ note }: { note: NoteMembre }) {
  return (
    <Modal
      title="Retirer le commentaire"
      trigger={(ouvrir) => (
        <button
          type="button"
          onClick={ouvrir}
          aria-label="Retirer ce commentaire"
          title="Retirer"
          className="shrink-0 cursor-pointer border-0 bg-transparent p-1 text-faint hover:text-accent"
        >
          <Trash2 size={14} />
        </button>
      )}
    >
      {(fermer) => (
        <form action={supprimerNoteMembre}>
          <input type="hidden" name="noteId" value={note.id} />
          <ModalBody>
            <p className="m-0 text-[13.8px] text-muted">
              Ce commentaire sera effacé. Il n’apparaîtra plus pour personne, et
              rien n’en garde la trace.
            </p>
            <blockquote className="m-0 rounded-[var(--radius-m)] border border-line bg-surface-2 px-4 py-3 text-[13.4px] whitespace-pre-line">
              {note.texte}
            </blockquote>
          </ModalBody>
          <ModalFooter>
            <CancelButton onClick={fermer} />
            <SubmitButton variant="danger" pendingLabel="Retrait…">
              <Trash2 size={14} /> Retirer
            </SubmitButton>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
