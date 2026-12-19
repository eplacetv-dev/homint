// Grow (משולם) — Light API. עמלה נמוכה לעסקה + ביט/Apple Pay/תשלומים, אבל עם דמי מנוי חודשיים.
// כדאי לעבור אליו כשהנפח עובר את נקודת האיזון (ראו README).
// מסמכים: https://grow-il.readme.io — לאמת שמות שדות וכתובות מול החשבון שלכם לפני עלייה לאוויר.
import type { CheckoutRequest, CheckoutResult, PaymentProvider, WebhookOutcome } from "./types";
import { PLANS } from "./types";

const base = () =>
  process.env.GROW_ENV === "production"
    ? "https://secure.meshulam.co.il/api/light/server/1.0"
    : "https://sandbox.meshulam.co.il/api/light/server/1.0";

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`חסר משתנה סביבה ${k}`);
  return v;
};

async function call(path: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await fetch(`${base()}/${path}`, { method: "POST", body: form });
  const json = (await res.json()) as { status: number; err?: { message?: string }; data?: Record<string, string> };
  if (json.status !== 1) throw new Error(`Grow ${path}: ${json.err?.message ?? "שגיאה"}`);
  return json.data ?? {};
}

export const grow: PaymentProvider = {
  id: "grow",

  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    const plan = PLANS[req.plan];
    const app = env("APP_URL");
    const data = await call("createPaymentProcess", {
      pageCode: env("GROW_PAGE_CODE"),
      userId: env("GROW_USER_ID"),
      ...(process.env.GROW_API_KEY ? { apiKey: process.env.GROW_API_KEY } : {}),
      sum: String(plan.priceIls),
      description: `הומינט · ${plan.name}`,
      successUrl: `${app}/checkout/complete?p=${req.purchaseId}`,
      cancelUrl: `${app}/checkout/cancel?p=${req.purchaseId}`,
      notifyUrl: `${app}/api/webhooks/grow`,
      "pageField[fullName]": req.fullName ?? "",
      "pageField[phone]": req.phone ?? "",
      "pageField[email]": req.email,
      cField1: req.purchaseId,
      cField2: req.reportId ?? "",
      // מנוי: Grow תומך בהוראת קבע/טוקן — שומרים טוקן ומחייבים חודשית בשרת (createTransactionWithToken)
      ...(plan.recurring ? { saveCardToken: "1" } : {}),
    });
    return { kind: "redirect", provider: "grow", url: data.url };
  },

  async handleWebhook(rawBody: string): Promise<WebhookOutcome> {
    // Grow שולח form-urlencoded. אחרי קבלת ההודעה חובה לאשר את העסקה (approveTransaction).
    const p = new URLSearchParams(rawBody);
    const purchaseId = p.get("data[customFields][cField1]") ?? p.get("cField1");
    const transactionId = p.get("data[transactionId]") ?? p.get("transactionId") ?? "";
    const statusCode = p.get("data[statusCode]") ?? p.get("statusCode");

    if (statusCode !== "2") return { purchaseId, providerRef: transactionId, status: "ignored" };

    // אימות מול Grow במקום לסמוך על ההודעה — מונע זיוף webhook
    await call("approveTransaction", {
      pageCode: env("GROW_PAGE_CODE"),
      transactionId,
      transactionToken: p.get("data[transactionToken]") ?? "",
      transactionTypeId: p.get("data[transactionTypeId]") ?? "",
      paymentType: p.get("data[paymentType]") ?? "",
      sum: p.get("data[sum]") ?? "",
      firstPaymentSum: p.get("data[firstPaymentSum]") ?? "",
      periodicalPaymentSum: p.get("data[periodicalPaymentSum]") ?? "",
      paymentsNum: p.get("data[paymentsNum]") ?? "",
      allPaymentsNum: p.get("data[allPaymentsNum]") ?? "",
      paymentDate: p.get("data[paymentDate]") ?? "",
      asmachta: p.get("data[asmachta]") ?? "",
      description: p.get("data[description]") ?? "",
      fullName: p.get("data[fullName]") ?? "",
      payerPhone: p.get("data[payerPhone]") ?? "",
      payerEmail: p.get("data[payerEmail]") ?? "",
      cardSuffix: p.get("data[cardSuffix]") ?? "",
      cardType: p.get("data[cardType]") ?? "",
      cardTypeCode: p.get("data[cardTypeCode]") ?? "",
      cardBrand: p.get("data[cardBrand]") ?? "",
      cardBrandCode: p.get("data[cardBrandCode]") ?? "",
      cardExp: p.get("data[cardExp]") ?? "",
      processId: p.get("data[processId]") ?? "",
      processToken: p.get("data[processToken]") ?? "",
    });
    return { purchaseId, providerRef: transactionId, status: "paid" };
  },
};
