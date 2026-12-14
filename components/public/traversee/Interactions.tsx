"use client";

import { useEffect } from "react";
import { decompte, EVENEMENT } from "@/lib/traversee";

const PHOTO = (nom: string) => `/traversee/${nom}.jpg`;

const deux = (n: number) => String(n).padStart(2, "0");

function qr(): string {
  let s = "";
  for (let q = 0; q < 81; q++) {
    const l = Math.floor(q / 9);
    const c = q % 9;
    const coin = (l < 3 && c < 3) || (l < 3 && c > 5) || (l > 5 && c < 3);
    s += `<i${coin || (q * 7 + l * 3) % 5 < 2 ? "" : ' class="v"'}></i>`;
  }
  return s;
}

function mini(photo: string, titre: string, lot: string, action: string) {
  return `<div class="mini"><div class="v"><img src="${PHOTO(photo)}" alt="" style="position:absolute;inset:0"></div><div><strong>${titre}</strong><b>${lot}</b><span>${action}</span></div></div>`;
}

const LOT = EVENEMENT.lotTombola.toLocaleString("fr-FR") + " Ar";

const VUES: Record<string, string> = {
  Défis: `<h3>Vos deux défis</h3><p class="etape-m">Étape 2 sur 3 · Remplissez votre profil pour être éligible</p>${mini("oratrice", "Pitch MECC 2027", "1 mois au Canada", "Suivre le guide")}${mini("equipe", "Tombola « J’y serai »", LOT, "Suivre le guide")}`,
  Réseau:
    '<h3>Qui sera là ?</h3><div class="rang"><i></i><div><strong>Dirigeants et entrepreneurs</strong><small>Voir les profils</small></div></div><div class="rang"><i></i><div><strong>Banques et financement</strong><small>Prendre rendez-vous</small></div></div><div class="rang"><i></i><div><strong>Experts du marché canadien</strong><small>Poser une question</small></div></div>',
  Infos:
    '<h3>Le programme</h3><div class="ligne-p"><em>9 h 00</em>Forum entreprises et entrepreneurs</div><div class="ligne-p"><em>10 h 30</em>Écosystème de financement</div><div class="ligne-p"><em>14 h 00</em>Cap sur le Canada</div><div class="ligne-p"><em>19 h 00</em>Gala des 10 ans</div>',
  Billet: `<h3>Votre billet</h3><div class="qr">${qr()}</div><p class="billet-m">${EVENEMENT.nom} · ${EVENEMENT.dateSansJour}<small>${EVENEMENT.lieu}</small></p>`,
};

export function Interactions() {
  useEffect(() => {
    const racine = document.querySelector<HTMLElement>(".page-traversee");
    if (!racine) return;
    const $ = <T extends Element = HTMLElement>(
      s: string,
      r: Element = racine,
    ) => r.querySelector<T>(s);
    const $$ = <T extends Element = HTMLElement>(
      s: string,
      r: Element = racine,
    ) => Array.from(r.querySelectorAll<T>(s));
    const calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const nettoyage: (() => void)[] = [];
    const ecoute = <K extends keyof HTMLElementEventMap>(
      el: Element | Window | Document,
      type: K | string,
      fn: EventListenerOrEventListenerObject,
      options?: AddEventListenerOptions,
    ) => {
      el.addEventListener(type, fn, options);
      nettoyage.push(() => el.removeEventListener(type, fn, options));
    };

    const maj = () => {
      const d = decompte();
      const v: Record<string, string> = {
        j: String(d.j),
        h: deux(d.h),
        m: deux(d.m),
        s: deux(d.s),
      };
      $$("[data-cd]").forEach((el) => {
        const t = v[el.dataset.cd ?? "s"];
        if (el.textContent !== t) el.textContent = t;
      });
      const m = $("[data-cd-mini]");
      if (m) m.textContent = `${d.j} j ${v.h} h ${v.m} min`;
    };
    maj();
    const horloge = window.setInterval(maj, 1000);
    nettoyage.push(() => window.clearInterval(horloge));

    const blocs = $$(".la-traversee");

    const fonds = $$<HTMLImageElement>("[data-fonds] img");
    if (!calme && fonds.length > 1) {
      let actif = 0;
      const diaporama = window.setInterval(() => {
        const suivant = (actif + 1) % fonds.length;
        if (!fonds[suivant].naturalWidth) return;
        fonds[actif].classList.remove("actif");
        fonds[suivant].classList.add("actif");
        actif = suivant;
      }, 6000);
      nettoyage.push(() => window.clearInterval(diaporama));
    }

    $$(".atouts div").forEach((c) => {
      ecoute(c, "pointermove", (e) => {
        const ev = e as PointerEvent;
        const b = c.getBoundingClientRect();
        c.style.setProperty("--x", `${ev.clientX - b.left}px`);
        c.style.setProperty("--y", `${ev.clientY - b.top}px`);
      });
    });

    if (!calme && "IntersectionObserver" in window) {
      blocs.forEach((b) => b.classList.add("js"));
      const io = new IntersectionObserver(
        (es) => {
          es.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add("vu");
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.12 },
      );
      $$("[data-r]").forEach((n) => io.observe(n));
      nettoyage.push(() => io.disconnect());
    }

    if (!calme) {
      const plat = $(".plateforme");
      const tel = $(".tel");
      const ecr = $("[data-dedans]");
      if (plat && tel && ecr) {
        const tabs = $$(".onglets > *");
        const atouts = $$(".atouts div");
        const vues: Record<string, string> = {
          Accueil: ecr.innerHTML,
          ...VUES,
        };
        let vueC = "Accueil";
        const vue = (n: string) => {
          if (vueC === n) return;
          vueC = n;
          ecr.classList.remove("entre");
          ecr.innerHTML = vues[n];
          void ecr.offsetWidth;
          ecr.classList.add("entre");
          tabs.forEach((t) => t.classList.toggle("ici", t.textContent === n));
        };
        tabs.forEach((t) => {
          if (t.textContent === "Accueil") t.classList.add("ici");
          ecoute(t, "click", () => vue(t.textContent ?? "Accueil"));
        });
        const carteVue = ["Réseau", "Défis", "Infos", "Billet"];
        atouts.forEach((a, i) => {
          const montrer = () => {
            if (!ecr.style.minHeight && ecr.offsetHeight)
              ecr.style.minHeight = `${ecr.offsetHeight}px`;
            atouts.forEach((x) => x.classList.toggle("on", x === a));
            vue(carteVue[i]);
          };
          ecoute(a, "pointerenter", montrer);
          ecoute(a, "click", montrer);
        });
        ecoute(plat, "pointermove", (e) => {
          const ev = e as PointerEvent;
          if (ev.pointerType === "touch") return;
          const r = plat.getBoundingClientRect();
          const x = (ev.clientX - r.left) / r.width - 0.5;
          const y = (ev.clientY - r.top) / r.height - 0.5;
          tel.style.transform = `perspective(1000px) rotateY(${x * 18}deg) rotateX(${-y * 10}deg)`;
        });
        ecoute(plat, "pointerleave", () => {
          tel.style.transform = "";
          atouts.forEach((x) => x.classList.remove("on"));
          vue("Accueil");
        });
      }

      blocs.forEach((b) => b.classList.add("fx-tel"));
      nettoyage.push(() =>
        blocs.forEach((b) => b.classList.remove("js", "fx-tel")),
      );
    }

    return () => nettoyage.forEach((f) => f());
  }, []);

  return null;
}
