import { Nav } from "@/components/brand";
import { store } from "@/lib/store";
import { PaymentPoller } from "./poller";

export default async function Success({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const purchase = p ? await store.getPurchase(p) : null;
  return (
    <>
      <Nav cta={false} />
      <main id="main" className="grid-bg" style={{ minHeight: "80vh", display: "grid", placeItems: "center", padding: 20 }}>
        <div className="panel glow stack" style={{ "--gap": "14px", maxWidth: 520, textAlign: "center", alignItems: "center" } as React.CSSProperties}>
          {purchase ? <PaymentPoller purchaseId={purchase.id} /> : <><h1 style={{ fontSize: 26 }}>הרכישה לא נמצאה</h1><a href="/" className="btn">לדף הבית</a></>}
        </div>
      </main>
    </>
  );
}
