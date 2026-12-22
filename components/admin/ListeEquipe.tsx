"use client";

// Équipe (page « Équipe & accès ») : une carte par personne, super admins d’abord, avec une recherche et une carte d’ajout
import { useMemo, useState } from "react";
import { Plus, Search, Users } from "lucide-react";
import { Modal } from "@/components/Modal";
import { Vide } from "@/components/admin/ui";
import {
  CarteEquipier,
  FormulaireNouvelEquipier,
} from "@/components/forms/EquipeForms";
import type { CompteEquipe } from "@/lib/queries-admin";
import type { NiveauEquipe } from "@/lib/types";

const sansAccents = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const GROUPES: NiveauEquipe[] = ["administrateur", "manager"];

export function ListeEquipe({
  comptes,
  moiId,
  gere,
}: {
  comptes: CompteEquipe[];
  moiId: string;
  gere: boolean;
}) {
  const [q, setQ] = useState("");

  const visibles = useMemo(() => {
    const mots = sansAccents(q.trim()).split(/\s+/).filter(Boolean);
    return comptes.filter((c) => {
      const texte = sansAccents(
        `${c.nom} ${c.email} ${c.fonction ?? ""} ${c.tel ?? ""}`,
      );
      return mots.every((m) => texte.includes(m));
    });
  }, [comptes, q]);

  return (
    <>
      <div className="flex justify-end pb-3">
        <div className="relative w-full sm:w-[280px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, courriel, fonction…"
            aria-label="Chercher dans l’équipe"
            className="w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink pl-9 pr-3 py-2 text-[13.5px] outline-none focus:border-accent"
          />
        </div>
      </div>

      {visibles.length || gere ? (
        <ul className="list-none m-0 p-0 grid gap-4 grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
          {GROUPES.flatMap((niveau) =>
            visibles
              .filter((c) => c.niveau === niveau)
              .map((a) => (
                <li key={a.id} className="min-w-0">
                  <CarteEquipier
                    compte={a}
                    cestMoi={a.id === moiId}
                    gere={gere}
                    enCarte
                  />
                </li>
              )),
          )}
          {gere ? (
            <li className="min-w-0">
              <Modal
                title="Ajouter à l’équipe"
                tiroir
                trigger={(ouvrir) => (
                  <button
                    type="button"
                    onClick={ouvrir}
                    aria-haspopup="dialog"
                    className="w-full h-full min-h-[280px] flex flex-col items-center justify-center gap-2.5 rounded-[var(--radius-l)] border-[1.5px] border-dashed border-line bg-surface/50 text-muted text-[13.5px] cursor-pointer transition-colors hover:border-accent hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <span className="w-14 h-14 rounded-full bg-accent-soft text-accent flex items-center justify-center">
                      <Plus size={24} aria-hidden />
                    </span>
                    <span className="text-[15px] font-semibold text-ink">
                      Ajouter un collègue
                    </span>
                    Super admin ou admin
                  </button>
                )}
              >
                {(fermer) => (
                  <div className="p-5">
                    <p className="m-0 mb-4 text-[13.4px] text-muted">
                      Un compte de super admin ou d’admin, ouvert par vous.
                    </p>
                    <FormulaireNouvelEquipier colonne onEnvoye={fermer} />
                  </div>
                )}
              </Modal>
            </li>
          ) : null}
        </ul>
      ) : null}
      {!visibles.length && q.trim() ? (
        <div className="py-4">
          <Vide icone={<Users size={24} />}>
            Personne ne correspond à « {q.trim()} ».
          </Vide>
        </div>
      ) : null}
    </>
  );
}
