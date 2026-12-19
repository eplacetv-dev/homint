import { Nav } from "@/components/brand";
import { store } from "@/lib/store";

export default async function Cancel({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const purchase = p ? await store.getPurchase(p) : null;
  return (
    <>
      <Nav cta={false} />
      <main id="main" className="grid-bg" style={{ minHeight: "80vh", display: "grid", placeItems: "center", padding: 20 }}>
        <div className="panel stack" style={{ "--gap": "14px", maxWidth: 520, textAlign: "center", alignItems: "center" } as React.CSSProperties}>
          <h1 style={{ fontSize: 26 }}>התשלום לא הושלם</h1>
          <p className="soft">לא חויבתם. הסיכום החינמי של התדריך עדיין זמין.</p>
          {purchase?.reportId ? <a className="btn" href={`/report/${purchase.reportId}#unlock`}>חזרה לתדריך</a> : <a className="btn" href="/">לדף הבית</a>}
        </div>
      </main>
    </>
  );
}
