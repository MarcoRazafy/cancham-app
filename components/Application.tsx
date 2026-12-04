"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Share, SquarePlus, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { ModalBody } from "@/components/form-bits";
import { Btn } from "@/components/ui";

const EN_APPLICATION = "(display-mode: standalone)";

function suivreMode(rappel: () => void) {
  const requete = window.matchMedia(EN_APPLICATION);
  requete.addEventListener("change", rappel);
  return () => requete.removeEventListener("change", rappel);
}

export function lireMode(): boolean {
  return (
    window.matchMedia(EN_APPLICATION).matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

export function useDansApplication(): boolean {
  return useSyncExternalStore(suivreMode, lireMode, () => false);
}

interface InvitationInstallation extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let invitation: InvitationInstallation | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((rappel) => rappel());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (evenement) => {
    evenement.preventDefault();
    invitation = evenement as InvitationInstallation;
    prevenir();
  });
  window.addEventListener("appinstalled", () => {
    invitation = null;
    prevenir();
  });
}

function suivreInvitation(rappel: () => void) {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

type Consigne = "ios" | "mac" | null;

export function lireConsigne(): Consigne {
  const ua = navigator.userAgent;
  const ipad =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || ipad) return "ios";
  if (
    /macintosh/i.test(ua) &&
    /safari/i.test(ua) &&
    !/chrome|chromium|edg|firefox/i.test(ua)
  ) {
    return "mac";
  }
  return null;
}

export function EnregistrementApplication() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {});
  }, []);
  return null;
}

const CLE_FERMETURE = "cancham-installation-fermee";
const PAUSE_APRES_FERMETURE = 30 * 24 * 60 * 60 * 1000;
const fermetures = new Set<() => void>();
let fermeeEnMemoire = "";

function suivreFermeture(rappel: () => void) {
  fermetures.add(rappel);
  window.addEventListener("storage", rappel);
  return () => {
    fermetures.delete(rappel);
    window.removeEventListener("storage", rappel);
  };
}

function lireFermee(): boolean {
  let brut = fermeeEnMemoire;
  try {
    brut = localStorage.getItem(CLE_FERMETURE) ?? fermeeEnMemoire;
  } catch {}
  const quand = Number(brut);
  return quand > 0 && Date.now() - quand < PAUSE_APRES_FERMETURE;
}

function fermerInvitation() {
  fermeeEnMemoire = String(Date.now());
  try {
    localStorage.setItem(CLE_FERMETURE, fermeeEnMemoire);
  } catch {}
  fermetures.forEach((rappel) => rappel());
}

export function FenetreInstallation() {
  const dansApplication = useDansApplication();
  const inv = useSyncExternalStore(
    suivreInvitation,
    () => invitation,
    () => null,
  );
  const consigne = useSyncExternalStore(
    () => () => {},
    lireConsigne,
    () => null,
  );
  const fermee = useSyncExternalStore(suivreFermeture, lireFermee, () => true);
  const [aide, setAide] = useState(false);

  if (dansApplication || (!inv && !consigne)) return null;

  const installer = async () => {
    if (!inv) {
      setAide(true);
      return;
    }
    await inv.prompt();
    const { outcome } = await inv.userChoice;
    invitation = null;
    if (outcome === "dismissed") fermerInvitation();
    prevenir();
  };

  return (
    <>
      {fermee ? null : (
        <aside
          aria-label="Installer l’application CanCham"
          className="anim-glisse print:hidden fixed z-[55] inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:w-max sm:-translate-x-1/2 lg:left-[calc(50%+137px)] flex items-center gap-3 rounded-[var(--radius-l)] border border-line bg-surface p-3 text-ink shadow-[0_22px_60px_-14px_rgba(15,29,44,0.5)]"
        >
          <Image
            src="/icones/icone-192.png"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-[12px] border border-line bg-white object-contain p-0.5"
          />
          <p className="m-0 min-w-0 flex-1 text-[14.5px] font-bold leading-tight sm:whitespace-nowrap">
            <span className="sm:hidden">Application CanCham</span>
            <span className="hidden sm:inline">
              Installez l’application CanCham
            </span>
          </p>
          <Btn
            variant="primary"
            sm
            onClick={installer}
            className="shrink-0"
          >
            Installer
          </Btn>
          <button
            type="button"
            onClick={fermerInvitation}
            aria-label="Fermer"
            title="Fermer"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X size={18} aria-hidden />
          </button>
        </aside>
      )}

      {consigne ? (
        <Modal
          title="Installer l’application"
          ouvert={aide}
          onFermer={() => setAide(false)}
        >
          {() => (
            <ModalBody>
              <p className="m-0 text-[14px] text-muted">
                L’application CanCham s’ajoute à vos applications, avec son
                icône : elle s’ouvre directement sur votre espace.
              </p>
              {consigne === "ios" ? (
                <ol className="m-0 flex list-none flex-col gap-3 p-0">
                  <Etape n={1}>
                    Touchez le bouton{" "}
                    <b className="inline-flex items-center gap-1">
                      Partager <Share size={15} aria-hidden />
                    </b>{" "}
                    de Safari — en bas de l’écran sur iPhone, en haut sur iPad.
                  </Etape>
                  <Etape n={2}>
                    Choisissez{" "}
                    <b className="inline-flex items-center gap-1">
                      Sur l’écran d’accueil <SquarePlus size={15} aria-hidden />
                    </b>
                    .
                  </Etape>
                  <Etape n={3}>
                    Touchez <b>Ajouter</b> : l’icône CanCham rejoint vos
                    applications.
                  </Etape>
                </ol>
              ) : (
                <ol className="m-0 flex list-none flex-col gap-3 p-0">
                  <Etape n={1}>
                    Dans la barre des menus de Safari, ouvrez <b>Fichier</b>.
                  </Etape>
                  <Etape n={2}>
                    Choisissez <b>Ajouter au Dock</b>, puis confirmez.
                  </Etape>
                </ol>
              )}
            </ModalBody>
          )}
        </Modal>
      ) : null}
    </>
  );
}

function Etape({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3 text-[14.5px] leading-snug text-ink">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-bold text-accent">
        {n}
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}

export function LienSite({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const dansApplication = useDansApplication();
  if (dansApplication) return <span className={className}>{children}</span>;
  return (
    <Link href="/" aria-label="CanCham Connect" className={className}>
      {children}
    </Link>
  );
}

export function RenvoiApplication() {
  const dansApplication = useDansApplication();
  const chemin = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!dansApplication) return;
    const evenement = chemin.match(/^\/evenements\/([^/]+)/);
    const actualite = chemin.match(/^\/actualites\/([^/]+)/);
    router.replace(
      evenement
        ? `/membre/evenements/${evenement[1]}`
        : actualite
          ? `/membre/actualites/${actualite[1]}`
          : "/auth",
    );
  }, [dansApplication, chemin, router]);

  return null;
}
