import { tauxCadAffiche } from "@/lib/taux-cad";
import type { Metadata } from "next";
import Image from "next/image";
import {
  CONTENEUR,
  retard,
  TITRE_BLOC,
  TITRE_GRAS,
} from "@/components/public/CadreVitrine";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  MapPin,
} from "lucide-react";
import { CarrouselCartes } from "@/components/public/CarrouselCartes";
import { CarteEvenement } from "@/components/public/CarteEvenement";
import { InscriptionPublique } from "@/components/public/InscriptionPublique";
import { visuelEvenement } from "@/lib/images-publiques";
import { Agrandir } from "@/components/Agrandir";
import { ListeIntervenants } from "@/components/Intervenants";
import { TexteLie } from "@/components/TexteLie";
import { plageHoraire } from "@/lib/agenda";
import { fmtDate } from "@/lib/format";
import { estTermine } from "@/lib/presences";
import { getEvent, getProchainsEvenements } from "@/lib/queries";
import { modesPublics } from "@/lib/reglements";
import {
  billetComplet,
  resumePrix,
  resumePrixCad,
} from "@/lib/billets-evenement";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const e = await getEvent(id);
  if (!e?.public) return { title: "Événement introuvable" };

  return {
    title: e.titre,
    description: `${fmtDate(e.date)} · ${e.lieu} — ${e.desc}`.slice(0, 200),
    alternates: { canonical: `/evenements/${e.id}` },
    openGraph: {
      title: e.titre,
      description: `${fmtDate(e.date)} · ${e.lieu}`,
      type: "article",
      images: e.photo ? [e.photo] : undefined,
    },
  };
}

export default async function EvenementPublic({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [e, prochains, tauxCad] = await Promise.all([
    getEvent(id),
    getProchainsEvenements(8),
    tauxCadAffiche(),
  ]);
  if (!e || !e.public) notFound();

  const index = Math.max(
    0,
    prochains.findIndex((p) => p.id === e.id),
  );

  const autres = prochains
    .map((evenement, rang) => ({ evenement, rang }))
    .filter(({ evenement }) => evenement.id !== e.id);
  const visuel = e.photo
    ? { url: e.photo, alt: "" }
    : visuelEvenement(e.id, index);
  const restantes = Math.max(0, e.cap - e.inscrits);
  const termine = estTermine({ date: e.date, fin: e.fin ?? null });
  const horaire = plageHoraire(e.debut, e.fin);

  const billets = e.billets?.public ?? [];
  const prixCad = resumePrixCad(billets, e.prixPublic, tauxCad);
  // Il reste de la place dans l'événement et dans au moins un billet, pour toutes ses personnes
  const ouvert = billets.some(
    (b) => !billetComplet(b) && b.personnes <= restantes,
  );
  // Billets payants réglables en ligne : leur prix atteint le minimum et un moyen de paiement est actif
  const enLigne = (
    await Promise.all(
      billets
        .filter((b) => b.prix > 0)
        .map(async (b) =>
          (await modesPublics(b.prix)).length > 0 ? b.id : null,
        ),
    )
  ).filter((id): id is string => id !== null);

  return (
    <>
      <main className="vitrine-claire w-full flex-1">
        <div className={`${CONTENEUR} py-10`}>
          <Link
            href="/evenements"
            className="inline-flex items-center gap-2 text-[13.5px] text-muted hover:text-ink no-underline mb-6"
          >
            <ArrowLeft size={15} /> Tous les rendez-vous
          </Link>

          {visuel ? (
            <Agrandir
              src={visuel.url}
              alt={e.titre}
              legende={e.titre}
              className="mb-8"
            >
              <div className="relative aspect-[16/9] md:aspect-[21/8] rounded-xl overflow-hidden border border-line bg-surface-3">
                <Image
                  src={visuel.url}
                  alt={visuel.alt}
                  fill
                  priority
                  sizes="(max-width: 1120px) 100vw, 1080px"
                  className="object-cover"
                />
              </div>
            </Agrandir>
          ) : null}

          <div className="grid gap-x-10 gap-y-7 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
            <div className="lg:col-start-1 lg:row-start-1 min-w-0">
              <span className="surtitre text-marque-rouge">{e.format}</span>
              <h1
                className={`${TITRE_GRAS} text-[clamp(28px,4vw,42px)] m-0 mt-2.5`}
              >
                {e.titre}
              </h1>

              <div className="flex gap-x-5 gap-y-2.5 flex-wrap text-[14px] text-muted mt-5">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays size={16} /> {fmtDate(e.date)}
                </span>
                {horaire ? (
                  <span className="inline-flex items-center gap-2">
                    <Clock size={16} /> {horaire}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2">
                  <MapPin size={16} /> {e.lieu}
                </span>
              </div>
            </div>

            <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24 rounded-xl border border-line bg-surface shadow-[var(--shadow)] p-6">
              <div className="surtitre text-faint">Participation</div>
              <div className="titre text-[30px] mt-1.5">
                {resumePrix(billets, e.prixPublic)}
              </div>
              {prixCad ? (
                <div className="text-[14px] font-semibold text-muted mt-1 tabular-nums">
                  {prixCad}
                </div>
              ) : null}
              <p className="text-[13px] text-muted mt-1.5 mb-5">
                {!ouvert
                  ? "Événement complet"
                  : e.placesPubliques
                    ? `${restantes} place${restantes > 1 ? "s" : ""} restante${restantes > 1 ? "s" : ""}`
                    : "Inscriptions ouvertes"}
              </p>

              {termine ? (
                <p className="text-[13.5px] text-muted m-0">
                  Cet événement est terminé.
                </p>
              ) : ouvert ? (
                <InscriptionPublique
                  tauxCad={tauxCad}
                  event={{
                    id: e.id,
                    titre: e.titre,
                    lieu: e.lieu,
                    restantes,
                    afficherPlaces: e.placesPubliques,
                    billets,
                    enLigne,
                  }}
                />
              ) : (
                <p className="text-[13.5px] text-muted m-0">
                  Plus de place disponible.
                </p>
              )}

              <p className="text-[12.5px] text-muted mt-3.5 mb-0">
                Membre de la chambre ?{" "}
                <Link
                  href={`/membre/evenements/${e.id}`}
                  className="text-ink font-semibold underline underline-offset-2"
                >
                  Inscrivez-vous depuis votre espace
                </Link>
                , où vos contacts sont déjà enregistrés.
              </p>

              <Link
                href="/auth/inscription"
                className="flex items-center justify-between gap-3 mt-4 pt-4 border-t border-line text-[13px] text-marque-vert font-semibold no-underline hover:underline"
              >
                Pas encore membre ? Rejoindre la chambre
                <ArrowRight size={15} className="shrink-0" />
              </Link>
            </aside>

            <div className="lg:col-start-1 lg:row-start-2 min-w-0">
              <div className="max-w-[62ch] flex flex-col gap-4">
                {/* Un texte saisi dans un formulaire sépare ses lignes par \r\n */}
                {e.desc.split(/\s*\n\s*\n\s*/).map((para, i) => (
                  <p
                    key={i}
                    className="m-0 text-[16px] leading-[1.75] text-muted whitespace-pre-line"
                  >
                    <TexteLie
                      texte={para}
                      classeLien="text-marque-vert underline underline-offset-2 decoration-marque-vert/40 hover:decoration-marque-vert [overflow-wrap:anywhere]"
                    />
                  </p>
                ))}
              </div>

              {e.programme?.length ? (
                <div className="mt-10">
                  <span className="surtitre text-marque-rouge">
                    Au programme
                  </span>
                  <h2 className={`${TITRE_BLOC} mt-2 mb-5`}>
                    Le déroulé de la séance
                  </h2>
                  <ol className="list-none m-0 p-0 flex flex-col">
                    {e.programme.map((etape, i) => {
                      const derniere = i === e.programme!.length - 1;
                      return (
                        <li key={i} className="flex gap-4">
                          <div className="flex flex-col items-center shrink-0 w-[72px]">
                            <span className="text-[13px] font-bold text-marque-rouge whitespace-nowrap tabular-nums">
                              {etape.heure}
                            </span>
                            {derniere ? null : (
                              <span className="w-px flex-1 bg-line my-1.5" />
                            )}
                          </div>
                          <div className={`min-w-0 ${derniere ? "" : "pb-5"}`}>
                            <div className="text-[15px] font-semibold text-ink">
                              {etape.titre}
                            </div>
                            {etape.detail ? (
                              <p className="m-0 mt-1 text-[14px] text-muted leading-relaxed">
                                <TexteLie texte={etape.detail} />
                              </p>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : null}

              {e.intervenants?.length ? (
                <div className="mt-10">
                  <span className="surtitre text-marque-rouge">
                    {e.intervenants.length > 1
                      ? "Les intervenants"
                      : "L’intervenant"}
                  </span>
                  <h2 className={`${TITRE_BLOC} mt-2 mb-5`}>
                    Qui{" "}
                    {e.intervenants.length > 1 ? "interviennent" : "intervient"}{" "}
                    pendant la séance
                  </h2>
                  <ListeIntervenants intervenants={e.intervenants} />
                </div>
              ) : null}

              {e.pourQui ? (
                <div className="mt-10 rounded-xl border border-line bg-surface-2 px-5 py-4">
                  <span className="surtitre text-marque-vert">Pour qui</span>
                  <p className="m-0 mt-2 text-[15px] text-ink leading-relaxed whitespace-pre-line">
                    <TexteLie texte={e.pourQui} />
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {autres.length ? (
            <section className="scene mt-14">
              <div>
                <div className="reveler flex items-end justify-between gap-6 flex-wrap mb-7">
                  <div>
                    <span className="surtitre text-marque-rouge">
                      Ne manquez rien
                    </span>
                    <h2 className={`${TITRE_BLOC} mt-2`}>
                      Les autres rendez-vous
                    </h2>
                  </div>
                  <span className="text-[13px] text-faint">
                    {autres.length} à venir
                  </span>
                </div>

                <CarrouselCartes debord="" libelle="Autres rendez-vous">
                  {autres.map(({ evenement, rang }, i) => (
                    <CarteEvenement
                      key={evenement.id}
                      evenement={evenement}
                      index={rang}
                      className="reveler reveler-zoom"
                      style={retard(100 + i * 70)}
                    />
                  ))}
                </CarrouselCartes>
              </div>
            </section>
          ) : null}
        </div>
      </main>
    </>
  );
}
