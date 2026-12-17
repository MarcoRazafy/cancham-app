export function codeRepresentant(code: string, rang: number): string {
  return rang === 0 ? code : `${code}-${rang + 1}`;
}

export function codeInscription(code: string): string {
  return code.replace(/-\d{1,2}$/, "");
}

// Rang d'une personne dans son inscription : 1 pour le code de base, puis 2, 3… 10
// (le tri alphabétique placerait « -10 » avant « -2 »)
export function rangCode(code: string): number {
  return Number(/-(\d{1,2})$/.exec(code)?.[1] ?? 1);
}

export function estCodeInscription(code: string): boolean {
  return /^CC-[A-Z0-9]+-[A-Z0-9]{4,8}$/.test(code);
}

export function extraireCode(lu: string): string {
  return (
    /CC-[A-Z0-9]+-[A-Z0-9]{4,8}(?:-\d{1,2})?/i.exec(lu)?.[0].toUpperCase() ??
    lu.trim()
  );
}
