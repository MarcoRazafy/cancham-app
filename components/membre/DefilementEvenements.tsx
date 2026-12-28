"use client";

// Vue d’ensemble du membre : les événements défilent toutes les 5 s (fondu et glissé).
// Pause au survol ou au clavier ; points et flèches pour choisir soi-même.
import { type ReactNode, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function DefilementEvenements({
  diapos,
  titres,
  intervalle = 5000,
}: {
  diapos: ReactNode[];
  /** Titre de chaque diapo, pour les points de navigation */
  titres: string[];
  intervalle?: number;
}) {
  const [actif, setActif] = useState(0);
  const [pause, setPause] = useState(false);
  const n = diapos.length;

  useEffect(() => {
    if (n < 2 || pause) return;
    const t = setTimeout(() => setActif((i) => (i + 1) % n), intervalle);
    return () => clearTimeout(t);
  }, [actif, n, pause, intervalle]);

  if (n === 1) return <>{diapos[0]}</>;

  const aller = (i: number) => setActif((i + n) % n);

  return (
    <div
      role="region"
      aria-roledescription="carrousel"
      aria-label="Événements"
      onMouseEnter={() => setPause(true)}
      onMouseLeave={() => setPause(false)}
      onFocus={() => setPause(true)}
      onBlur={() => setPause(false)}
    >
      <div className="grid grid-cols-1">
        {diapos.map((d, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${n} : ${titres[i]}`}
            inert={i !== actif}
            className={`[grid-area:1/1] min-w-0 transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${
              i === actif
                ? "opacity-100 translate-x-0"
                : `opacity-0 pointer-events-none ${i < actif ? "-translate-x-6" : "translate-x-6"}`
            }`}
          >
            {d}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pb-5">
        <div className="flex items-center gap-1.5">
          {diapos.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => aller(i)}
              aria-label={`Voir ${titres[i]}`}
              aria-current={i === actif}
              className={`h-2 rounded-full border-0 p-0 cursor-pointer transition-all duration-300 ${
                i === actif ? "w-6 bg-accent" : "w-2 bg-line hover:bg-faint"
              }`}
            />
          ))}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => aller(actif - 1)}
            aria-label="Événement précédent"
            className="w-9 h-9 rounded-full border border-line bg-surface text-muted flex items-center justify-center cursor-pointer hover:text-ink hover:border-faint"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            onClick={() => aller(actif + 1)}
            aria-label="Événement suivant"
            className="w-9 h-9 rounded-full border border-line bg-surface text-muted flex items-center justify-center cursor-pointer hover:text-ink hover:border-faint"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
