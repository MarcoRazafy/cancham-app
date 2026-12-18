import { Check, RotateCcw, Send } from "lucide-react";
import { EnTeteAdmin, Panneau } from "@/components/admin/ui";
import { EditeurBlocs } from "@/components/newsletter/EditeurBlocs";
import { Saillant } from "@/components/ui";
import { enregistrerCourrielBillet, retablirCourrielBillet } from "@/lib/actions/courriel-billet";
import { exigerEquipe } from "@/lib/autorisations";
import { CLE_BILLET, RESEAUX_BILLET } from "@/lib/billet-courriel";
import { billetParDefaut, blocBillets, MENTION_BILLET, SUJET_BILLET, VARIABLES_BILLET } from "@/lib/billet-modele";
import { prisma } from "@/lib/db";
import { hex, lireDoc } from "@/lib/lettre-blocs";
import { pngQr } from "@/lib/qr";

const CHAMP = "w-full rounded-[var(--radius-s)] border border-line bg-surface text-ink px-3 py-2.5 text-[13.6px] outline-none focus:border-accent";

export default async function ConfirmationInscription() {
  await exigerEquipe();
  const modele = await prisma.modeleCourriel.findUnique({ where: { cle: CLE_BILLET } });
  const personnalise = !!modele;
  const initial = lireDoc(modele?.contenu ?? "", RESEAUX_BILLET) ?? billetParDefaut(RESEAUX_BILLET);
  const qr = `data:image/png;base64,${(await pngQr("EXEMPLE-0000")).toString("base64")}`;
  const exemple = blocBillets([{ nom: "Nom de l’inscrit", code: "EXEMPLE-0000" }], "#", hex("rouge")).replace("cid:qr-EXEMPLE-0000", qr);

  return (
    <>
      <EnTeteAdmin surtitre="Communication" titre={<>Confirmation d’inscription <Saillant>à l’événement</Saillant></>} />

      <form action={enregistrerCourrielBillet} className="grid gap-4 items-start grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panneau titre="Le courriel" teinte="degrade">
          <div className="flex flex-col gap-3">
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-muted mb-1">Objet du courriel</span>
              <input name="sujet" required maxLength={200} defaultValue={modele?.sujet || SUJET_BILLET} className={CHAMP} />
            </label>
            <EditeurBlocs key={modele?.contenu ?? ""} initial={initial} reseaux={RESEAUX_BILLET} variables={VARIABLES_BILLET} insertion={exemple} mention={MENTION_BILLET} />
          </div>
        </Panneau>

        <div className="flex flex-col gap-4 lg:sticky lg:top-[88px]">
          <Panneau titre="Envoi" teinte="rouge" sousTitre={personnalise ? "Votre version" : "Texte d’origine"}>
            <div className="flex flex-col gap-2">
              <button type="submit" name="intention" value="enregistrer" className="btn-action btn-action-sm"><Check size={14} /> Enregistrer</button>
              <button type="submit" name="intention" value="essai" className="btn-contour btn-contour-sm text-ink"><Send size={14} /> M’envoyer un essai</button>
              {personnalise ? (
                <button type="submit" formAction={retablirCourrielBillet} formNoValidate className="btn-contour btn-contour-sm text-ink"><RotateCcw size={14} /> Revenir au texte d’origine</button>
              ) : null}
            </div>
          </Panneau>
        </div>
      </form>
    </>
  );
}
