// ספק סליקה מדומה — לדמו ולפיתוח בלבד. "התשלום" מאושר מיד כדי שכל המשפך יעבוד מקצה לקצה.
// פעיל רק כשלא הוגדר ספק אמיתי, ולעולם לא כש-DISABLE_MOCK_PAYMENTS=true.
import type { PaymentProvider } from "./types";

export const mock: PaymentProvider = {
  id: "mock",
  async createCheckout(req) {
    return { kind: "redirect", provider: "mock", url: `/api/checkout/mock?p=${req.purchaseId}` };
  },
  async handleWebhook() {
    throw new Error("mock provider has no webhooks");
  },
};
