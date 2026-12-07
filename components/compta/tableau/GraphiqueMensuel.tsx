// Encaissements et décaissements par mois : barres groupées en SVG, rendues
// côté serveur. Couleurs de la marque (vert et rouge CanCham), libellés et
// tableau de données pour les lecteurs d’écran : la couleur n’est jamais
// la seule information.

import { abrege, grandeurRonde, type Mois } from "@/lib/compta/calculs";
import { fmtCompta, MOIS_COURTS, MOIS_LONGS } from "@/lib/compta/format";

const L = 640;
const H = 250;
const GAUCHE = 54;
const DROITE = 8;
const HAUT = 12;
const BAS = 28;

const VERT = "var(--marque-vert)";
const ROUGE = "var(--marque-rouge)";

function barre(x: number, y0: number, h: number, l: number, couleur: string) {
  if (h <= 0) return null;
  const r = Math.min(4, h, l / 2);
  return (
    <path
      d={`M${x},${y0} v${-(h - r)} q0,${-r} ${r},${-r} h${l - 2 * r} q${r},0 ${r},${r} v${h - r} z`}
      fill={couleur}
    />
  );
}

export function GraphiqueMensuel({
  mois,
  annee,
}: {
  mois: Mois[];
  annee: number;
}) {
  const max = grandeurRonde(
    Math.max(1, ...mois.map((m) => Math.max(m.encaissements, m.decaissements))),
  );
  const y = (v: number) => HAUT + (H - HAUT - BAS) * (1 - v / max);
  const zero = y(0);
  const largeurGroupe = (L - GAUCHE - DROITE) / mois.length;
  const largeurBarre = Math.min(20, largeurGroupe / 2 - 5);
  const graduations = [0, 1, 2, 3, 4].map((i) => (max * i) / 4);
  const totalEnc = mois.reduce((s, m) => s + m.encaissements, 0);
  const totalDec = mois.reduce((s, m) => s + m.decaissements, 0);

  return (
    <figure className="m-0">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mb-3 text-[12.8px] text-muted">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="h-2.5 w-2.5 rounded-[3px]"
            style={{ background: VERT }}
          />
          Encaissements
          <b className="text-ink tabular-nums font-semibold">
            {fmtCompta(totalEnc)}
          </b>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="h-2.5 w-2.5 rounded-[3px]"
            style={{ background: ROUGE }}
          />
          Décaissements
          <b className="text-ink tabular-nums font-semibold">
            {fmtCompta(totalDec)}
          </b>
        </span>
      </div>

      <div className="overflow-x-auto -mx-1 px-1">
        <svg
          viewBox={`0 0 ${L} ${H}`}
          role="img"
          aria-label={`Encaissements et décaissements par mois en ${annee}, en ariary. Le détail est dans le tableau qui suit.`}
          className="block w-full min-w-[560px] h-auto"
        >
          {graduations.map((v) => (
            <g key={v}>
              <line
                x1={GAUCHE}
                x2={L - DROITE}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={GAUCHE - 8}
                y={y(v) + 4}
                textAnchor="end"
                fontSize={11}
                fill="var(--text-faint)"
              >
                {abrege(v)}
              </text>
            </g>
          ))}
          {mois.map((m, i) => {
            const cx = GAUCHE + largeurGroupe * i + largeurGroupe / 2;
            return (
              <g key={m.mois}>
                <title>
                  {`${MOIS_LONGS[m.mois]} ${annee} : encaissements ${fmtCompta(m.encaissements)}, décaissements ${fmtCompta(m.decaissements)}`}
                </title>
                <rect
                  x={GAUCHE + largeurGroupe * i}
                  y={HAUT}
                  width={largeurGroupe}
                  height={H - HAUT - BAS}
                  fill="transparent"
                />
                {barre(
                  cx - largeurBarre - 1.5,
                  zero,
                  zero - y(m.encaissements),
                  largeurBarre,
                  VERT,
                )}
                {barre(
                  cx + 1.5,
                  zero,
                  zero - y(m.decaissements),
                  largeurBarre,
                  ROUGE,
                )}
                <text
                  x={cx}
                  y={H - 9}
                  textAnchor="middle"
                  fontSize={11.5}
                  fill="var(--text-muted)"
                >
                  {MOIS_COURTS[m.mois]}
                </text>
              </g>
            );
          })}
          <line
            x1={GAUCHE}
            x2={L - DROITE}
            y1={zero}
            y2={zero}
            stroke="var(--text-faint)"
            strokeWidth={1}
          />
        </svg>
      </div>

      <figcaption className="text-[12.3px] text-faint mt-2">
        Tous les comptes de trésorerie, en ariary, hors virements internes.
        Les frais sont comptés dans les décaissements.
      </figcaption>

      <table className="sr-only">
        <caption>
          Encaissements et décaissements par mois en {annee}
        </caption>
        <thead>
          <tr>
            <th scope="col">Mois</th>
            <th scope="col">Encaissements</th>
            <th scope="col">Décaissements</th>
          </tr>
        </thead>
        <tbody>
          {mois.map((m) => (
            <tr key={m.mois}>
              <th scope="row">{MOIS_LONGS[m.mois]}</th>
              <td>{fmtCompta(m.encaissements)}</td>
              <td>{fmtCompta(m.decaissements)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
