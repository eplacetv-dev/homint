export type PlanId = "report" | "docs" | "investor" | "pro";

export const PLANS: Record<PlanId, { name: string; priceIls: number; recurring: boolean }> = {
  report: { name: "תדריך מלא", priceIls: 199, recurring: false },
  docs: { name: "תדריך מלא + מסמכים רשמיים", priceIls: 449, recurring: false },
  investor: { name: "מנוי משקיע · 10 תדריכים בחודש", priceIls: 349, recurring: true },
  pro: { name: "מנוי מקצוענים · תדריכים ממותגים", priceIls: 790, recurring: true },
};

export const isSubscription = (p: PlanId) => PLANS[p].recurring;

export interface CheckoutRequest {
  purchaseId: string;
  plan: PlanId;
  email: string;
  fullName?: string;
  phone?: string;
  reportId?: string;
}

/** Paddle: הצ'קאאוט נפתח בדפדפן (overlay) — מחזירים פרמטרים ל-Paddle.js.
 *  Grow:   השרת יוצר דף תשלום — מחזירים URL להפניה. */
export type CheckoutResult =
  | { kind: "client"; provider: "paddle"; clientToken: string; environment: "sandbox" | "production"; priceId: string; customData: Record<string, string>; email: string }
  | { kind: "redirect"; provider: "grow" | "mock"; url: string };

export interface WebhookOutcome {
  purchaseId: string | null;
  providerRef: string;
  status: "paid" | "refunded" | "canceled" | "ignored";
}

export interface PaymentProvider {
  id: "paddle" | "grow" | "mock";
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  handleWebhook(rawBody: string, headers: Headers): Promise<WebhookOutcome>;
}
