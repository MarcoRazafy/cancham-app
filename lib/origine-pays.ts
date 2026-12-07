import type { FormuleId } from "@/lib/membership";

export type OriginePays = "madagascar" | "canada" | "autres";

export type RepartitionPays = Record<OriginePays, number>;

export function originePays(
  pays: string | null,
  formule: FormuleId | null,
): OriginePays {
  const declare = pays?.trim().toLowerCase() ?? "";
  if (declare === "madagascar") return "madagascar";
  if (declare === "canada") return "canada";
  if (declare) return "autres";
  if (formule?.startsWith("mg_")) return "madagascar";
  if (formule?.startsWith("ca_")) return "canada";
  return "autres";
}

export function partsEntieres(valeurs: number[]): number[] {
  const total = valeurs.reduce((s, v) => s + v, 0);
  if (total <= 0) return valeurs.map(() => 0);
  const brutes = valeurs.map((v) => (v / total) * 100);
  const parts = brutes.map(Math.floor);
  let reste = 100 - parts.reduce((s, p) => s + p, 0);
  const ordre = brutes
    .map((b, i) => ({ i, decimale: b - Math.floor(b) }))
    .sort((a, b) => b.decimale - a.decimale);
  for (const { i } of ordre) {
    if (reste <= 0) break;
    parts[i] += 1;
    reste -= 1;
  }
  return parts;
}
