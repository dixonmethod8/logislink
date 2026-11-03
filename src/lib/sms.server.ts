/** SMS delivery for LogisLink alerts. Beem Africa is used when credentials are configured. */

export type SmsResult = { ok: boolean; error?: string };

export function smsConfigured() {
  return Boolean(process.env["BEEM_API_KEY"] && process.env["BEEM_SECRET_KEY"]);
}

/** Normalises Tanzanian numbers to msisdn format (255XXXXXXXXX). */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `255${digits.slice(1)}`;
  if (digits.length === 9) return `255${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const apiKey = process.env["BEEM_API_KEY"];
  const secret = process.env["BEEM_SECRET_KEY"];
  const sender = process.env["BEEM_SENDER_ID"] ?? "INFO";
  if (!apiKey || !secret) return { ok: false, error: "SMS provider not configured" };

  const msisdn = normalizePhone(to);
  if (!msisdn) return { ok: false, error: "Invalid phone number" };

  const response = await fetch("https://apisms.beem.africa/v1/send", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${apiKey}:${secret}`)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source_addr: sender,
      schedule_time: "",
      encoding: 0,
      message,
      recipients: [{ recipient_id: 1, dest_addr: msisdn }],
    }),
  });

  const text = await response.text();
  if (!response.ok) return { ok: false, error: `[${response.status}] ${text.slice(0, 200)}` };
  return { ok: true };
}
