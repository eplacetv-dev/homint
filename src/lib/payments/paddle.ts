// Paddle Billing — ללא דמי מנוי חודשיים, 5% + 50¢ לעסקה.
// Paddle הוא Merchant of Record: גובה ומדווח מע"מ ומנפיק חשבונית ללקוח.
// מסמכים: https://developer.paddle.com
import { createHmac, timingSafeEqual } from "node:crypto";
import type { CheckoutRequest, CheckoutResult, PaymentProvider, WebhookOutcome } from "./types";

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`חסר משתנה סביבה ${k}`);
  return v;
};

const PRICE_ENV: Record<CheckoutRequest["plan"], string> = {
  report: "PADDLE_PRICE_REPORT",
  docs: "PADDLE_PRICE_DOCS",
  investor: "PADDLE_PRICE_INVESTOR",
  pro: "PADDLE_PRICE_PRO",
};

export const paddle: PaymentProvider = {
  id: "paddle",

  async createCheckout(req): Promise<CheckoutResult> {
    return {
      kind: "client",
      provider: "paddle",
      clientToken: env("PADDLE_CLIENT_TOKEN"),
      environment: process.env.PADDLE_ENV === "production" ? "production" : "sandbox",
      priceId: env(PRICE_ENV[req.plan]),
      email: req.email,
      customData: { purchaseId: req.purchaseId, reportId: req.reportId ?? "" },
    };
  },

  /** אימות חתימה: Paddle-Signature: ts=...;h1=...  ‏HMAC-SHA256 על `${ts}:${rawBody}` */
  async handleWebhook(rawBody, headers): Promise<WebhookOutcome> {
    const sig = headers.get("paddle-signature") ?? "";
    const parts = Object.fromEntries(sig.split(";").map((p) => p.split("=") as [string, string]));
    const ts = parts.ts, h1 = parts.h1;
    if (!ts || !h1) throw new Error("חתימת Paddle חסרה");
    if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) throw new Error("חתימת Paddle ישנה מדי");

    const expected = createHmac("sha256", env("PADDLE_WEBHOOK_SECRET")).update(`${ts}:${rawBody}`).digest("hex");
    const a = Buffer.from(expected, "hex"), b = Buffer.from(h1, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("חתימת Paddle שגויה");

    const evt = JSON.parse(rawBody) as {
      event_type: string;
      data: { id: string; custom_data?: { purchaseId?: string } | null; status?: string };
    };
    const purchaseId = evt.data.custom_data?.purchaseId ?? null;

    switch (evt.event_type) {
      case "transaction.completed":
        return { purchaseId, providerRef: evt.data.id, status: "paid" };
      case "subscription.canceled":
        return { purchaseId, providerRef: evt.data.id, status: "canceled" };
      case "adjustment.updated":
        return { purchaseId, providerRef: evt.data.id, status: evt.data.status === "approved" ? "refunded" : "ignored" };
      default:
        return { purchaseId, providerRef: evt.data.id, status: "ignored" };
    }
  },
};
