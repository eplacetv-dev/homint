import { grow } from "./grow";
import { mock } from "./mock";
import { paddle } from "./paddle";
import type { PaymentProvider } from "./types";

/** תשלום מדומה מותר כל עוד לא הוגדר ספק אמיתי — כדי שאפשר לבדוק את המוצר מקצה לקצה.
 *  לפני עלייה לאוויר: להגדיר ספק ו-DISABLE_MOCK_PAYMENTS=true. */
const mockAllowed = () => process.env.DISABLE_MOCK_PAYMENTS !== "true";
const configured = (id: string) =>
  id === "grow" ? !!(process.env.GROW_USER_ID && process.env.GROW_PAGE_CODE) : !!(process.env.PADDLE_CLIENT_TOKEN && process.env.PADDLE_PRICE_REPORT);

/** ספק הסליקה נבחר במשתנה סביבה אחד — מעבר בין ספקים בלי לגעת בקוד.
 *  אם הספק לא הוגדר, עוברים לתשלום מדומה (מסומן בבירור בממשק). */
export function paymentProvider(id = process.env.PAYMENT_PROVIDER ?? "paddle"): PaymentProvider {
  if (mockAllowed() && (id === "mock" || !configured(id))) return mock;
  return id === "grow" ? grow : paddle;
}

export const isMockPayments = () => paymentProvider().id === "mock";

export * from "./types";
