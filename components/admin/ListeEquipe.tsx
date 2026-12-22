"use client";

// Équipe (page « Équipe & accès ») : bandeau dégradé (titre, compteurs, recherche, ajout), puis une carte par personne, super admins d’abord
import { type ReactNode, useMemo, useState } from "react";
import { Plus, Search, Users } from "lucide-react";
import { Modal } from "@/components/Modal";
import { Vide } from "@/components/admin/ui";
import {
  CarteEquipier,
  FormulaireNouvelEquipier,
} from "@/components/forms/EquipeForms";
import { NIVEAU_EQUIPE_LABEL } from "@/lib/enums";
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

  const nombre = (n: NiveauEquipe) =>
    comptes.filter((c) => c.niveau === n).length;
  const seul = comptes.length === 1;

  return (
    <>
      <section className="relative overflow-hidden rounded-[var(--radius-l)] bg-[linear-gradient(120deg,var(--marque-rouge)_0%,#5a0c16_50%,var(--marque-vert)_100%)] px-5 py-6 sm:px-8 sm:py-7 text-white shadow-[0_14px_34px_-18px_rgba(90,12,22,0.7)]">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-end gap-5">
          <div className="min-w-0 flex-1 basis-full sm:basis-0">
            <div className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/70">
              Back-office
            </div>
            <h1 className="m-0 mt-1 text-[clamp(26px,3vw,34px)] leading-tight text-white">
              Équipe &amp; accès
            </h1>
            <p className="m-0 mt-1.5 text-[14px] text-white/80">
              Qui peut entrer dans le back-office, et ce que chacun peut y
              faire.
              {gere ? "" : " Seul un super admin peut ajouter quelqu’un."}
            </p>
          </div>
          <dl className="m-0 flex gap-2.5">
            {GROUPES.map((n) => (
              <div
                key={n}
                className="min-w-[104px] rounded-[12px] border border-white/20 bg-white/10 px-4 py-2.5 backdrop-blur-sm"
              >
                <dd className="m-0 text-[24px] font-extrabold leading-none tabular-nums">
                  {nombre(n)}
                </dd>
                <dt className="mt-1 text-[12px] text-white/75">
                  {NIVEAU_EQUIPE_LABEL[n]}
                </dt>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2.5">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-0">
            <Search
              size={16}
              className="absolute z-10 left-3.5 top-1/2 -translate-y-1/2 text-white/80 pointer-events-none"
              aria-hidden
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Rechercher un nom, un courriel, une fonction…"
              aria-label="Chercher dans l’équipe"
              className="w-full h-11 rounded-[var(--radius-s)] border border-white/25 bg-white/10 text-white placeholder:text-white/65 pl-10 pr-3 text-[14px] outline-none backdrop-blur-sm focus:border-white focus:bg-white/15"
            />
          </div>
          {gere ? (
            <AjoutCollegue
              trigger={(ouvrir) => (
                <button
                  type="button"
                  onClick={ouvrir}
                  aria-haspopup="dialog"
                  className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-s)] border-0 bg-white px-5 text-[13.5px] font-bold text-accent cursor-pointer shadow-sm hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <Plus size={16} aria-hidden /> Ajouter un collègue
                </button>
              )}
            />
          ) : null}
        </div>
      </section>

      {visibles.length || gere ? (
        <ul className="list-none m-0 mt-5 p-0 grid gap-4 grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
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
          {gere && !q.trim() ? (
            <li className={`min-w-0 ${seul ? "sm:[grid-column:2/-1]" : ""}`}>
              <AjoutCollegue
                trigger={(ouvrir) => (
                  <button
                    type="button"
                    onClick={ouvrir}
                    aria-haspopup="dialog"
                    className="w-full h-full min-h-[280px] flex flex-col items-center justify-center gap-2.5 px-6 rounded-[var(--radius-l)] border-[1.5px] border-dashed border-line bg-surface/50 text-muted text-[13.5px] text-center cursor-pointer transition-colors hover:border-accent hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <span className="w-14 h-14 rounded-full bg-accent-soft text-accent flex items-center justify-center">
                      <Plus size={24} aria-hidden />
                    </span>
                    <span className="text-[16px] font-semibold text-ink">
                      {seul
                        ? "Vous êtes seul dans l’équipe"
                        : "Ajouter un collègue"}
                    </span>
                    {seul ? (
                      <>
                        <span className="max-w-[400px]">
                          Invitez un collègue : il reçoit un lien par e-mail
                          pour créer son mot de passe. Prévoyez un second super
                          admin pour ne jamais perdre l’accès.
                        </span>
                        <span className="mt-1.5 inline-flex items-center gap-2 h-10 px-5 rounded-[var(--radius-s)] bg-accent text-white text-[13.5px] font-bold">
                          Inviter un collègue
                        </span>
                      </>
                    ) : (
                      "Super admin ou admin"
                    )}
                  </button>
                )}
              />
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

function AjoutCollegue({
  trigger,
}: {
  trigger: (ouvrir: () => void) => ReactNode;
}) {
  return (
    <Modal title="Ajouter à l’équipe" tiroir trigger={trigger}>
      {(fermer) => (
        <div className="p-5">
          <p className="m-0 mb-4 text-[13.4px] text-muted">
            Un compte de super admin ou d’admin, ouvert par vous. La personne
            reçoit un lien par e-mail pour créer son mot de passe.
          </p>
          <FormulaireNouvelEquipier colonne onEnvoye={fermer} />
        </div>
      )}
    </Modal>
  );
}
