import "server-only";
import { cookies } from "next/headers";
import { estCodeInscription } from "@/lib/codes-accueil";

// Inscriptions publiques payantes faites depuis ce navigateur. Celui qui y revient
// sans avoir payé retrouve directement sa page de paiement ; ailleurs, le lien part
// par e-mail. Le code suffit déjà à ouvrir la page de paiement : le cookie ne donne
// rien de plus que ce que ce navigateur a déjà vu.
const COOKIE = "cancham_inscriptions";
const GARDEES = 10;
const DUREE_JOURS = 30;

async function lire(): Promise<string[]> {
  const brut = (await cookies()).get(COOKIE)?.value;
  if (!brut) return [];
  try {
    const v: unknown = JSON.parse(brut);
    return Array.isArray(v)
      ? v.filter(
          (c): c is string => typeof c === "string" && estCodeInscription(c),
        )
      : [];
  } catch {
    return [];
  }
}

export async function inscriptionDuNavigateur(code: string): Promise<boolean> {
  return (await lire()).includes(code);
}

export async function retenirInscription(code: string): Promise<void> {
  const codes = [code, ...(await lire()).filter((c) => c !== code)].slice(
    0,
    GARDEES,
  );
  (await cookies()).set(COOKIE, JSON.stringify(codes), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DUREE_JOURS * 24 * 60 * 60,
  });
}
