import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canalPapi,
  lireEtatPapi,
  ouvrirLienPapi,
  papiActif,
  papiEncaisse,
  secretPapiConfigure,
  signaturePapiValide,
  statutPapi,
} from "@/lib/papi";

// Vecteur de test publié dans la documentation Papi (vérification des webhooks)
const SECRET =
  "pwhsec_5f1c2b7e9a0d4c3b8e6f1a2d9c7b4e0f3a6d8c1b5e9f2a7d4c0b3e6f9a1d8c2b";
const T = 1757750400;
const CORPS =
  '{"paymentReference":"PAPI-TEST-0001","paymentStatus":"SUCCESS","amount":150000}';
const V1 = "66c446f11f07c733a8ded2580681d7e0430cc490637479178506fd2a66595d53";
const A_L_HEURE = T * 1000;

beforeEach(() => {
  process.env.PAPI_CLE_API = "psk_cle-de-test";
  process.env.PAPI_SECRET_SIGNATURE = SECRET;
  delete process.env.PAPI_BASE;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signature des notifications Papi", () => {
  it("accepte le vecteur de la documentation", () => {
    expect(signaturePapiValide(CORPS, `t=${T},v1=${V1}`, A_L_HEURE)).toBe(true);
  });

  it("accepte la bonne signature parmi deux, pendant un changement de secret", () => {
    const entete = `t=${T},v1=${"0".repeat(64)},v1=${V1}`;
    expect(signaturePapiValide(CORPS, entete, A_L_HEURE)).toBe(true);
  });

  it("refuse un corps modifié", () => {
    const trafique = CORPS.replace("150000", "150001");
    expect(signaturePapiValide(trafique, `t=${T},v1=${V1}`, A_L_HEURE)).toBe(
      false,
    );
  });

  it("refuse une notification trop ancienne ou venue du futur", () => {
    const entete = `t=${T},v1=${V1}`;
    expect(signaturePapiValide(CORPS, entete, (T + 301) * 1000)).toBe(false);
    expect(signaturePapiValide(CORPS, entete, (T - 301) * 1000)).toBe(false);
    expect(signaturePapiValide(CORPS, entete, (T + 299) * 1000)).toBe(true);
  });

  it("refuse un en-tête absent ou incomplet", () => {
    expect(signaturePapiValide(CORPS, null, A_L_HEURE)).toBe(false);
    expect(signaturePapiValide(CORPS, `v1=${V1}`, A_L_HEURE)).toBe(false);
    expect(signaturePapiValide(CORPS, `t=${T}`, A_L_HEURE)).toBe(false);
  });

  it("sans secret, Papi reste actif mais aucune signature n’est tenue pour valide", () => {
    delete process.env.PAPI_SECRET_SIGNATURE;
    expect(papiActif()).toBe(true);
    expect(secretPapiConfigure()).toBe(false);
    expect(signaturePapiValide(CORPS, `t=${T},v1=${V1}`, A_L_HEURE)).toBe(
      false,
    );
  });

  it("sans clé, Papi n’encaisse rien", () => {
    expect(papiEncaisse("mvola")).toBe(true);
    expect(papiEncaisse("virement")).toBe(false);
    delete process.env.PAPI_CLE_API;
    expect(papiActif()).toBe(false);
    expect(papiEncaisse("carte")).toBe(false);
  });
});

describe("lecture de l’état d’un paiement Papi", () => {
  it("lit une notification réussie", () => {
    expect(
      lireEtatPapi({
        merchantPaymentReference: "CC-2026-AB12CD",
        paymentReference: "PAPI-0001",
        paymentStatus: "SUCCESS",
        amount: 150000,
      }),
    ).toEqual({
      reference: "CC-2026-AB12CD",
      reussi: true,
      echoue: false,
      montant: null,
      transaction: "PAPI-0001",
    });
  });

  it("lit un échec et un lien expiré sans paiement", () => {
    expect(
      lireEtatPapi({
        merchantPaymentReference: "CC-1",
        paymentStatus: "FAILED",
      }),
    ).toMatchObject({ reussi: false, echoue: true });
    expect(
      lireEtatPapi({
        merchantPaymentReference: "CC-1",
        linkStatus: "EXPIRED",
        paymentStatus: null,
      }),
    ).toMatchObject({ reussi: false, echoue: true });
  });

  it("laisse en cours un paiement en attente", () => {
    expect(
      lireEtatPapi({
        merchantPaymentReference: "CC-1",
        linkStatus: "ACTIVE",
        paymentStatus: "PENDING",
      }),
    ).toMatchObject({ reussi: false, echoue: false });
  });

  it("préfère la référence Papi de la consultation de statut", () => {
    expect(
      lireEtatPapi({
        merchantPaymentReference: "CC-1",
        papiPaymentReference: "PAPI-9",
        linkStatus: "PAID",
        paymentStatus: "SUCCESS",
      })?.transaction,
    ).toBe("PAPI-9");
  });

  it("ignore une charge sans référence marchande", () => {
    expect(lireEtatPapi({ paymentStatus: "SUCCESS" })).toBeNull();
    expect(lireEtatPapi(null)).toBeNull();
  });
});

describe("consultation de l’état chez Papi", () => {
  it("interroge le lien par la référence marchande, avec la clé", async () => {
    const appel = vi.fn(async () =>
      Response.json({
        data: {
          linkStatus: "PAID",
          paymentStatus: "SUCCESS",
          papiPaymentReference: "PAPI-77",
        },
      }),
    );
    vi.stubGlobal("fetch", appel);

    expect(await statutPapi("CC-2026-AB12CD")).toEqual({
      reference: "CC-2026-AB12CD",
      reussi: true,
      echoue: false,
      montant: null,
      transaction: "PAPI-77",
    });
    const [url, init] = appel.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://app.papi.mg/engine/api/payment-links/CC-2026-AB12CD",
    );
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>).Token).toBe(
      "psk_cle-de-test",
    );
  });

  it("rend null quand le lien est inconnu de Papi", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "CORE_404", message: "Not found" } },
          { status: 404 },
        ),
      ),
    );
    expect(await statutPapi("CC-INCONNUE")).toBeNull();
  });
});

describe("ouverture d’un lien de paiement Papi", () => {
  const demande = {
    montant: 50000,
    reference: "CC-2026-AB12CD",
    client: "Rakoto Jean",
    description: "CanCham Madagascar · facture F-2026-001",
    retour: "https://cancham.test/api/paiements/retour?vers=%2Fmembre",
    notification: "https://cancham.test/api/paiements/papi",
    canal: canalPapi("mvola"),
  };

  it("envoie la clé dans l’en-tête Token et rend le lien et le jeton", async () => {
    const appel = vi.fn(async () =>
      Response.json({
        data: {
          paymentLink: "https://pay.papi.mg/l/abc",
          notificationToken: "jeton-123",
          paymentReference: "CC-2026-AB12CD",
        },
      }),
    );
    vi.stubGlobal("fetch", appel);

    const ouverture = await ouvrirLienPapi(demande);
    expect(ouverture).toEqual({
      url: "https://pay.papi.mg/l/abc",
      jeton: "jeton-123",
    });

    const [url, init] = appel.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://app.papi.mg/engine/api/payment-links");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Token).toBe(
      "psk_cle-de-test",
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      amount: 50000,
      reference: "CC-2026-AB12CD",
      clientName: "Rakoto Jean",
      provider: "MVOLA",
      successUrl: demande.retour,
      failureUrl: demande.retour,
      notificationUrl: demande.notification,
      currency: "MGA",
    });
  });

  it("n’envoie pas d’adresse de notification quand il n’y en a pas", async () => {
    const appel = vi.fn(async () =>
      Response.json({ data: { paymentLink: "https://pay.papi.mg/l/abc" } }),
    );
    vi.stubGlobal("fetch", appel);

    await ouvrirLienPapi({ ...demande, notification: null, canal: null });
    const corps = JSON.parse(
      String((appel.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(corps).not.toHaveProperty("notificationUrl");
    expect(corps).not.toHaveProperty("provider");
  });

  it("rend une raison lisible quand Papi refuse la clé", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "CORE_PERM_0001", message: "Invalid token" } },
          { status: 401 },
        ),
      ),
    );
    const ouverture = await ouvrirLienPapi(demande);
    expect(ouverture).toHaveProperty("raison");
    expect("raison" in ouverture && ouverture.raison).toMatch(/Papi/);
  });

  it("ne contacte personne quand Papi n’est pas configuré", async () => {
    delete process.env.PAPI_CLE_API;
    const appel = vi.fn();
    vi.stubGlobal("fetch", appel);
    expect(await ouvrirLienPapi(demande)).toHaveProperty("raison");
    expect(appel).not.toHaveBeenCalled();
  });
});
