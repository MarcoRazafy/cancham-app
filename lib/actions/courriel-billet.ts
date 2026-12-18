"use server";

import { revalidatePath } from "next/cache";
import { exigerEquipe } from "@/lib/autorisations";
import { CLE_BILLET, courrielBillet } from "@/lib/billet-courriel";
import { courrielsActifs, envoyerCourriel, urlPublique } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { redirectWithErreur, redirectWithFlash } from "@/lib/flash";
import { lireDoc } from "@/lib/lettre-blocs";

const PAGE = "/admin/confirmation-inscription";

export async function enregistrerCourrielBillet(formData: FormData) {
  const moi = await exigerEquipe();
  const sujet = String(formData.get("sujet") ?? "").trim().slice(0, 200);
  const doc = lireDoc(String(formData.get("contenu") ?? "").slice(0, 200_000));
  if (!sujet || !doc?.sections.length) redirectWithErreur(PAGE, "Indiquez l’objet et le texte du courriel.");
  const data = { sujet, contenu: JSON.stringify(doc) };
  await prisma.modeleCourriel.upsert({ where: { cle: CLE_BILLET }, create: { cle: CLE_BILLET, ...data }, update: data });
  revalidatePath(PAGE);
  if (formData.get("intention") !== "essai") redirectWithFlash(PAGE, "Confirmation d’inscription à l’événement enregistrée");

  if (!courrielsActifs()) redirectWithErreur(PAGE, "Courriel enregistré, mais l’envoi n’est pas configuré : l’essai n’est pas parti.");
  const essai = await courrielBillet(
    moi.email,
    {
      evenement: "Événement d’essai",
      quand: "Jeudi à 18 h",
      lieu: "Lieu de l’événement",
      participants: [{ nom: moi.nom, code: "ESSAI-0000" }],
      lien: await urlPublique(PAGE),
    },
    { sujet: `[Essai] ${sujet}`, contenu: data.contenu },
  );
  if (!(await envoyerCourriel(essai))) redirectWithErreur(PAGE, "Courriel enregistré, mais l’essai n’est pas parti. Réessayez dans un instant.");
  redirectWithFlash(PAGE, `Essai envoyé à ${moi.email}`);
}

export async function retablirCourrielBillet() {
  await exigerEquipe();
  await prisma.modeleCourriel.deleteMany({ where: { cle: CLE_BILLET } });
  revalidatePath(PAGE);
  redirectWithFlash(PAGE, "Texte d’origine rétabli");
}
