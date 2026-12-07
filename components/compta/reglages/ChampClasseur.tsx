"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";

/** Zone de dépôt du classeur Excel : affiche le fichier choisi */
export function ChampClasseur() {
  const [nom, setNom] = useState("");
  return (
    <label className="relative flex flex-col items-center justify-center gap-2 text-center rounded-[var(--radius-m)] border-2 border-dashed border-line bg-surface-2 px-4 py-6 cursor-pointer transition-colors hover:border-success has-[:focus-visible]:border-success has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-success">
      <FileSpreadsheet size={26} aria-hidden className="text-success" />
      {nom ? (
        <span className="text-[13.6px] font-semibold text-ink break-all">
          {nom}
        </span>
      ) : (
        <span className="text-[13.6px] text-muted">
          <b className="text-ink">Choisissez le classeur</b> ou déposez-le
          ici
        </span>
      )}
      <span className="text-[12px] text-faint">Fichier Excel .xlsx</span>
      <input
        type="file"
        name="classeur"
        required
        accept=".xlsx,.xlsm,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        onChange={(e) => setNom(e.currentTarget.files?.[0]?.name ?? "")}
        className="absolute inset-0 opacity-0 cursor-pointer"
      />
    </label>
  );
}
