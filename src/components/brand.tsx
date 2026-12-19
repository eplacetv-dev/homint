import Link from "next/link";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#0b7f78" /><stop offset="1" stopColor="#10b981" /></linearGradient>
      </defs>
      <path d="M16 3 L29 13 V28 a1 1 0 0 1-1 1 H4 a1 1 0 0 1-1-1 V13 Z" fill="none" stroke="url(#lg)" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="16" cy="19" r="6.5" fill="none" stroke="url(#lg)" strokeWidth="1.6" opacity=".6" />
      <circle cx="16" cy="19" r="2.6" fill="url(#lg)" />
      <path d="M16 19 L21.5 14.5" stroke="url(#lg)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Nav({ cta = true }: { cta?: boolean }) {
  return (
    <header className="nav">
      <div className="wrap">
        <Link href="/" className="logo" aria-label="הומינט — לדף הבית"><LogoMark /> הומינט</Link>
        <nav className="nav-links" aria-label="ניווט ראשי">
          <Link href="/#how">איך זה עובד</Link>
          <Link href="/sources">מקורות הנתונים</Link>
          <Link href="/agents">לסוכנים</Link>
          <Link href="/#pricing">מחירים</Link>
          <Link href="/reports">התדריכים שלי</Link>
          <Link href="/compare">השוואה</Link>
        </nav>
        {cta && <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
          <a href="/api/sample" className="btn ghost sm">תדריך לדוגמה</a>
          <Link href="/#scan" className="btn sm">סריקה חינם</Link>
        </div>}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer style={{ borderTop: "1px solid var(--line)", marginTop: 40 }}>
      <div className="wrap" style={{ padding: "36px 20px 48px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 24, color: "var(--muted)", fontSize: 14, lineHeight: 1.7 }}>
        <div className="stack">
          <span className="logo"><LogoMark size={24} /> הומינט</span>
          <span>מודיעין לבית. כל מה שהמוכר יודע — לפני שאתם חותמים.</span>
        </div>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <b style={{ color: "var(--soft)" }}>מוצר</b>
          <Link href="/#layers">מה בודקים</Link>
          <Link href="/sources">מקורות הנתונים · בדיקה חיה</Link>
          <a href="/api/sample">תדריך לדוגמה</a>
          <Link href="/agents">לסוכני נדל&quot;ן</Link>
          <Link href="/reports">התדריכים שלי</Link>
          <Link href="/compare">השוואה</Link>
          <Link href="/#pricing">מחירים</Link>
          <Link href="/#faq">שאלות נפוצות</Link>
        </div>
        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
          <b style={{ color: "var(--soft)" }}>מידע</b>
          <Link href="/legal#terms">תנאי שימוש</Link>
          <Link href="/legal#privacy">מדיניות פרטיות</Link>
          <Link href="/legal#accessibility">הצהרת נגישות</Link>
        </div>
        <p style={{ gridColumn: "1 / -1", fontSize: 13 }}>
          התדריך מבוסס על מקורות מידע גלויים ומוצג כפי שהוא. הוא אינו שומת מקרקעין, חוות דעת משפטית, ייעוץ השקעות או בדיקה הנדסית, ואינו מחליף עורך דין, שמאי ומהנדס.
        </p>
      </div>
    </footer>
  );
}

const ringColor = (s: number) => (s >= 80 ? "var(--good)" : s >= 68 ? "var(--accent)" : s >= 55 ? "var(--warn)" : "var(--bad)");

/** ציון כולל — מספר גדול בתוך טבעת התקדמות. התווית בצבע טקסט, הטבעת נושאת את הסטטוס. */
export function ScoreRing({ score, size = 150, label = "ציון הומינט", color }: { score: number; size?: number; label?: string; color?: string }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size }} role="img" aria-label={`${label}: ${score} מתוך 100`}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(var(--line-rgb), .16)" strokeWidth="7" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color ?? ringColor(score)} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: size * 0.3, lineHeight: 1 }}>{score}</div>
          <div className="mono" style={{ fontSize: Math.max(10, size * 0.07), color: "var(--muted)", marginTop: 4 }}>{label}</div>
        </div>
      </div>
    </div>
  );
}
