import { CheckCircle2, MailCheck, MailX, UserX } from "lucide-react";
import { AccederButton } from "@/components/forms/MemberForms";
import { Pill } from "@/components/ui";
import type { AccesMembre } from "@/lib/acces-membres";
import { fmtDate } from "@/lib/format";

export function EtatAcces({
  acces,
  memberId,
  nom,
  candidature,
  retour,
  large = false,
}: {
  acces: AccesMembre;
  memberId: string;
  nom: string;
  candidature: boolean;
  retour: string;
  large?: boolean;
}) {
  const bouton = (renvoi: boolean) => (
    <AccederButton
      memberId={memberId}
      nom={nom}
      candidature={candidature}
      renvoi={renvoi}
      retour={retour}
      large={large}
    />
  );

  if (candidature && acces.contact) return bouton(false);

  switch (acces.etat) {
    case "actif":
      return (
        <Pill tone="ok" icon={<CheckCircle2 size={11} />}>
          Accès actif
        </Pill>
      );
    case "invite":
      return (
        <span
          className={`flex gap-2 ${large ? "flex-col" : "items-center flex-wrap"}`}
        >
          <Pill tone="warn" icon={<MailCheck size={11} />}>
            Lien envoyé le{" "}
            {fmtDate(acces.inviteLe!, { day: "numeric", month: "short" })}
          </Pill>
          {bouton(true)}
        </span>
      );
    case "a_envoyer":
      // Lien envoyé mais pas utilisé dans les 7 jours : il est périmé, on le dit et on le renvoie
      if (acces.lienExpire && acces.inviteLe) {
        return (
          <span
            className={`flex gap-2 ${large ? "flex-col" : "items-center flex-wrap"}`}
          >
            <Pill tone="bad" icon={<MailX size={11} />}>
              Lien expiré · envoyé le{" "}
              {fmtDate(acces.inviteLe, { day: "numeric", month: "short" })}
            </Pill>
            {bouton(true)}
          </span>
        );
      }
      return bouton(false);
    case "sans_contact":
      return <Pill icon={<UserX size={11} />}>Sans contact</Pill>;
  }
}
