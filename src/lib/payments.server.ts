/**
 * Mobile money + card payment adapters for Tanzanian aggregators.
 * Server-only: never import from client code.
 *
 * Choose the provider with PAYMENTS_PROVIDER = clickpesa | selcom | azampay.
 */

export type ChargeRequest = {
  reference: string;
  amountTzs: number;
  method: string;
  phone?: string;
  email?: string;
  name?: string;
  description: string;
  callbackUrl: string;
  returnUrl: string;
};

export type ChargeResult = {
  provider: string;
  providerRef: string | null;
  status: "pending" | "processing" | "paid" | "failed";
  checkoutUrl: string | null;
  raw: unknown;
};

const MOBILE_CHANNELS: Record<string, string> = {
  mpesa: "MPESA",
  airtel_money: "AIRTEL",
  mixx: "TIGO",
  halopesa: "HALOPESA",
};

export function activeProvider() {
  return (process.env["PAYMENTS_PROVIDER"] ?? "clickpesa").toLowerCase();
}

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Payments are not fully configured yet (${name} is missing). Add the credentials to go live.`,
    );
  }
  return value;
}

function normalisePhone(phone?: string) {
  if (!phone) throw new Error("A mobile money phone number is required");
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("255")) return digits;
  if (digits.startsWith("0")) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  throw new Error("Enter a valid Tanzanian phone number, e.g. 0754 000 000");
}

async function parse(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text } as Record<string, unknown>;
  }
}

/* ------------------------------- ClickPesa ------------------------------- */

async function clickpesaToken() {
  const response = await fetch("https://api.clickpesa.com/third-parties/generate-token", {
    method: "POST",
    headers: {
      "client-id": requireEnv("CLICKPESA_CLIENT_ID"),
      "api-key": requireEnv("CLICKPESA_API_KEY"),
    },
  });
  const body = await parse(response);
  if (!response.ok) throw new Error(`ClickPesa auth failed [${response.status}]: ${JSON.stringify(body)}`);
  const token = (body["token"] ?? body["access_token"]) as string | undefined;
  if (!token) throw new Error("ClickPesa did not return an access token");
  return token.startsWith("Bearer ") ? token : `Bearer ${token}`;
}

async function clickpesaCharge(request: ChargeRequest): Promise<ChargeResult> {
  const token = await clickpesaToken();
  const isMobile = request.method in MOBILE_CHANNELS;
  const endpoint = isMobile
    ? "https://api.clickpesa.com/third-parties/payments/initiate-ussd-push-request"
    : "https://api.clickpesa.com/third-parties/checkout-link/generate-checkout-url";

  const payload: Record<string, unknown> = isMobile
    ? {
        amount: String(request.amountTzs),
        currency: "TZS",
        orderReference: request.reference,
        phoneNumber: normalisePhone(request.phone),
      }
    : {
        totalPrice: String(request.amountTzs),
        orderReference: request.reference,
        orderCurrency: "TZS",
        customerName: request.name ?? "LogisLink customer",
        customerEmail: request.email ?? "",
        customerPhone: request.phone ? normalisePhone(request.phone) : "",
      };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await parse(response);
  if (!response.ok) {
    throw new Error(`ClickPesa request failed [${response.status}]: ${JSON.stringify(body)}`);
  }
  const status = String(body["status"] ?? "PENDING").toUpperCase();
  return {
    provider: "clickpesa",
    providerRef: (body["id"] as string) ?? (body["paymentReference"] as string) ?? null,
    status: status === "SUCCESS" ? "paid" : status === "FAILED" ? "failed" : "processing",
    checkoutUrl: (body["checkoutLink"] as string) ?? (body["checkoutUrl"] as string) ?? null,
    raw: body,
  };
}

/* --------------------------------- Selcom -------------------------------- */

async function selcomCharge(request: ChargeRequest): Promise<ChargeResult> {
  const base = process.env["SELCOM_BASE_URL"] ?? "https://apigw.selcommobile.com/v1";
  const apiKey = requireEnv("SELCOM_API_KEY");
  const apiSecret = requireEnv("SELCOM_API_SECRET");
  const vendor = requireEnv("SELCOM_VENDOR_ID");

  const payload = {
    vendor,
    order_id: request.reference,
    buyer_email: request.email ?? "customer@logislink.co.tz",
    buyer_name: request.name ?? "LogisLink customer",
    buyer_phone: normalisePhone(request.phone),
    amount: request.amountTzs,
    currency: "TZS",
    redirect_url: Buffer.from(request.returnUrl).toString("base64"),
    webhook: Buffer.from(request.callbackUrl).toString("base64"),
    no_of_items: 1,
  };

  const timestamp = new Date().toISOString();
  const signedFields = Object.keys(payload).join(",");
  const { createHmac } = await import("node:crypto");
  const signData =
    `timestamp=${timestamp}` +
    Object.entries(payload)
      .map(([key, value]) => `&${key}=${value}`)
      .join("");
  const digest = createHmac("sha256", apiSecret).update(signData).digest("base64");

  const response = await fetch(`${base}/checkout/create-order-minimal`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SELCOM ${Buffer.from(apiKey).toString("base64")}`,
      Digest: digest,
      "Digest-Method": "HS256",
      Timestamp: timestamp,
      "Signed-Fields": signedFields,
    },
    body: JSON.stringify(payload),
  });
  const body = await parse(response);
  if (!response.ok) {
    throw new Error(`Selcom request failed [${response.status}]: ${JSON.stringify(body)}`);
  }
  const data = (body["data"] as Array<Record<string, string>> | undefined)?.[0];
  const link = data?.["payment_gateway_url"];
  return {
    provider: "selcom",
    providerRef: (body["reference"] as string) ?? request.reference,
    status: "processing",
    checkoutUrl: link ? Buffer.from(link, "base64").toString("utf8") : null,
    raw: body,
  };
}

/* -------------------------------- AzamPay -------------------------------- */

async function azampayToken() {
  const authBase = process.env["AZAMPAY_AUTH_URL"] ?? "https://authenticator.azampay.co.tz";
  const response = await fetch(`${authBase}/AppRegistration/GenerateToken`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      appName: requireEnv("AZAMPAY_APP_NAME"),
      clientId: requireEnv("AZAMPAY_CLIENT_ID"),
      clientSecret: requireEnv("AZAMPAY_CLIENT_SECRET"),
    }),
  });
  const body = await parse(response);
  if (!response.ok) throw new Error(`AzamPay auth failed [${response.status}]: ${JSON.stringify(body)}`);
  const data = body["data"] as { accessToken?: string } | undefined;
  const token = data?.accessToken;
  if (!token) throw new Error("AzamPay did not return an access token");
  return token;
}

async function azampayCharge(request: ChargeRequest): Promise<ChargeResult> {
  const base = process.env["AZAMPAY_BASE_URL"] ?? "https://checkout.azampay.co.tz";
  const token = await azampayToken();
  const response = await fetch(`${base}/azampay/mno/checkout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-API-Key": requireEnv("AZAMPAY_API_KEY"),
    },
    body: JSON.stringify({
      accountNumber: normalisePhone(request.phone),
      amount: String(request.amountTzs),
      currency: "TZS",
      externalId: request.reference,
      provider: MOBILE_CHANNELS[request.method] ?? "MPESA",
    }),
  });
  const body = await parse(response);
  if (!response.ok) {
    throw new Error(`AzamPay request failed [${response.status}]: ${JSON.stringify(body)}`);
  }
  return {
    provider: "azampay",
    providerRef: (body["transactionId"] as string) ?? request.reference,
    status: body["success"] === false ? "failed" : "processing",
    checkoutUrl: null,
    raw: body,
  };
}

/** True when the active provider has its merchant credentials. Otherwise payments run in simulation mode. */
export function providerConfigured() {
  const need: Record<string, string[]> = {
    clickpesa: ["CLICKPESA_CLIENT_ID", "CLICKPESA_API_KEY"],
    selcom: ["SELCOM_API_KEY", "SELCOM_API_SECRET", "SELCOM_VENDOR"],
    azampay: ["AZAMPAY_CLIENT_ID", "AZAMPAY_CLIENT_SECRET", "AZAMPAY_APP_NAME"],
  };
  return (need[activeProvider()] ?? need["clickpesa"]!).every((key) => Boolean(process.env[key]));
}

export async function chargeCustomer(request: ChargeRequest): Promise<ChargeResult> {
  switch (activeProvider()) {
    case "selcom":
      return selcomCharge(request);
    case "azampay":
      return azampayCharge(request);
    default:
      return clickpesaCharge(request);
  }
}

/** Normalises a provider webhook body into a reference + status. */
export function parseWebhook(provider: string, body: Record<string, unknown>) {
  const reference =
    (body["orderReference"] as string) ??
    (body["order_id"] as string) ??
    (body["externalId"] as string) ??
    (body["utilityref"] as string) ??
    null;
  const rawStatus = String(
    body["status"] ?? body["payment_status"] ?? body["transactionstatus"] ?? "",
  ).toUpperCase();
  const paid = ["SUCCESS", "COMPLETED", "SETTLED", "PAID", "USSDPUSHACCEPTED_SUCCESS"].some((s) =>
    rawStatus.includes(s),
  );
  const failed = ["FAIL", "CANCEL", "REJECT", "EXPIRED"].some((s) => rawStatus.includes(s));
  return {
    provider,
    reference,
    status: paid ? ("paid" as const) : failed ? ("failed" as const) : ("processing" as const),
  };
}
