import { CheckoutButton } from "@/components/checkout-button";
import { Footer, Nav, ScoreRing } from "@/components/brand";
import { SearchForm } from "./search-form";

// "*" בתחילת פריט = נבדק אוטומטית מנתוני אמת לכתובת. בלי כוכבית = מודרך בצ'קליסט / במסמכים הרשמיים.
const CHECKS: { icon: string; title: string; q: string; items: string[] }[] = [
  { icon: "₪", title: "מחיר ושווי", q: "האם המחיר הוגן?", items: ["*שווי שוק מעסקאות אמת של רשות המסים", "*מחיר למ\"ר מנורמל לקומה ולמועד", "*טווח הצעה ונקודת עצירה", "*מדד מחירי הדירות במחוז (הלמ\"ס)", "*מס רכישה, עלות כוללת ומשכנתא"] },
  { icon: "§", title: "רישום ומשפט", q: "האם הנכס נקי?", items: ["נסח טאבו: בעלות, משכנתאות, הערות אזהרה", "רשם המשכונות ועיקולים", "בעלות וחכירה ברמ\"י", "הצמדות: חניה, מחסן, גג", "*רשימת המסמכים ומאיפה משיגים"] },
  { icon: "▦", title: "תכנון ובנייה", q: "מה ייבנה ליד הבית?", items: ["*תוכניות מינהל התכנון ברדיוס 500 מ'", "*התחדשות עירונית ותוספת יח\"ד", "*מטרו, רכבת קלה ותוכניות ארציות", "*מבנים ומתחמים לשימור", "*ייעודי הקרקע סביב הבית", "*חשיפה להיטל השבחה", "היתרים וחריגות בתיק הבניין"] },
  { icon: "☢", title: "סביבה ובריאות", q: "מה יש סביב הבית?", items: ["*אנטנות סלולר ורמת הקרינה שנמדדה", "*תחנות דלק סמוכות", "*קווי מתח, כבישים ראשיים ומסילות", "*איכות אוויר מול הנחיות WHO", "*אתרים חשודים בזיהום קרקע", "*קווי גז טבעי וגובה מעל הים", "*תקן רעידות אדמה לפי שנת בנייה"] },
  { icon: "⛨", title: "ביטחון ומיגון", q: "לאן רצים באזעקה?", items: ["*זמן התגוננות באזור", "*ממ\"ד לפי שנת בנייה", "*מקלטים ציבוריים במפה", "*פשיעה בשכונה מול העיר (משטרת ישראל)", "חיזוק הבניין — בבדק הבית"] },
  { icon: "⌂", title: "חיים בשכונה", q: "איך זה לגור שם?", items: ["*בתי ספר וגנים במרחק הליכה", "*תחנות אוטובוס ותחבורה ציבורית", "*רכבת, רכבת קלה ו-BRT", "*פארקים, מרפאות ובתי מרקחת", "*ציון שכונה מנתונים רשמיים"] },
  { icon: "⚒", title: "הבית עצמו", q: "מה בודק הבית צריך לבדוק?", items: ["*תוכנית בדק בית לפי גיל הבניין", "*סיכונים נסתרים לפי שנת בנייה", "*תקציב תיקונים צפוי"] },
  { icon: "✎", title: "החלטה ומשא ומתן", q: "כמה להציע, ומתי לעצור?", items: ["*הצעת פתיחה, יעד ונקודת עצירה", "*טיעונים מגובים במקורות", "*שאלות למוכר", "*צ'קליסט לפני חתימה", "*PDF ממותג לסוכן או ללקוח"] },
];
const CHECK_COUNT = CHECKS.reduce((s, c) => s + c.items.length, 0);

// מסונכרן עם התדריך לדוגמה (/api/sample) — לעדכן אם משנים את מחולל הדמו
const SAMPLE = {
  score: 72, issues: 2, attention: 8, ok: 17, value: "3,340,000 ₪", gap: "+4.4%",
  lines: [["x", "חשיפה להיטל השבחה"], ["x", "אין ממ\"ד בדירה"], ["!", "בקשה להיתר בנייה במגרש הסמוך"], ["✓", "ללא עיקולים, הוצאה לפועל או כינוס נכסים"]] as [string, string][],
};

const REVEALS: [string, string][] = [
  ["4 חד׳, 96 מ\"ר, מרפסת שמש סגורה", "המרפסת נסגרה בלי היתר. שמאי הבנק לא יחשב אותה — והמשכנתא תהיה נמוכה מהצפוי."],
  ["מחיר: 3,490,000 ₪", "עסקאות דומות באזור מצביעות על שווי של כ-3,340,000 ₪. פער של 4.4% — 150 אלף ₪."],
  ["רחוב שקט וירוק", "הרחבת דרך ל-4 נתיבים בתכנון, 35 מטר מחלון הסלון."],
  ["בניין עם פוטנציאל", "פינוי-בינוי בהפקדה — וחשיפה להיטל השבחה של עד 180 אלף ₪ אם ההסכם לא מגן עליכם."],
];

const FAQ: [string, string][] = [
  ["מאיפה מגיע המידע?", "בזמן אמת, לכל כתובת: איתור מ-GovMap, תוכניות ומבנים לשימור ממינהל התכנון, תחנות תחבורה ציבורית (משרד התחבורה), מוסדות חינוך (משרד החינוך), אנטנות סלולר, מדידות קרינה וזיהום קרקע (המשרד להגנת הסביבה), תחנות דלק, אזורי התרעה של פיקוד העורף, תיקי פשיעה (משטרת ישראל), מדד מחירי הדירות (הלמ\"ס), איכות אוויר וגובה (Open-Meteo / Copernicus) ו-OpenStreetMap — 17 מקורות ציבוריים וחינמיים. רשימה מלאה עם בדיקת זמינות חיה בעמוד \"מקורות הנתונים\". עסקאות ההשוואה נלקחות מאתר העסקאות של רשות המסים (מודבקות בלחיצה, כי המאגר מוגן ב-reCAPTCHA). ליד כל ממצא מופיע המקור ותאריך האיסוף."],
  ["זה מחליף שמאי או עורך דין?", "לא, וגם לא מתיימר. התדריך עונה על השאלה \"האם בכלל להתקדם, ובאיזה מחיר?\" לפני שמוציאים אלפי שקלים על אנשי מקצוע — ומכין לכם רשימת שאלות ובדיקות מדויקת לעורך הדין, לשמאי ולבודק הבית."],
  ["כמה זמן לוקח?", "כ-30 שניות. הציון, ההמלצה והדגלים האדומים מוצגים מיד ובחינם. התדריך המלא נפתח מיד אחרי התשלום."],
  ["מה ההבדל בין הסיכום החינמי לתדריך המלא?", "בחינם: ציון כולל, ציון לכל שכבה וכותרות הדגלים האדומים. בתדריך המלא: שווי שוק וטווח הצעה, עסקאות השוואה, מפת תוכניות, כל הממצאים עם הסבר ומה לעשות, עלות כוללת ומשכנתא מותאמת, שאלות למוכר, צ'קליסט לפני חתימה, צ'אט עם התדריך ומעקב ל-90 יום."],
  ["איך מחושב מס הרכישה והמשכנתא?", "לפי מדרגות מס הרכישה שבתוקף (הוקפאו עד 2028), לפי מטרת הרכישה שלכם, ולפי מגבלות המימון של בנק ישראל: 75% לדירה יחידה, 70% למשפרי דיור ו-50% לדירה להשקעה. אפשר לשנות כל פרמטר במחשבון."],
  ["מה כלול במסלול \"תדריך + מסמכים\"?", "התדריך המלא, ובנוסף אנחנו מפיקים עבורכם את המסמכים הרשמיים שעורך הדין והבנק יבקשו: נסח טאבו, נסח מרשם המשכונות, תשריט בית משותף, והיתר הבנייה ותיק הבניין מהעירייה (כשהם זמינים). המסמכים נשלחים למייל תוך 24 שעות בימי עסקים. אגרות רשמיות כלולות."],
  ["התדריך מחליף בדק בית?", "לא. בדק בית בודק את הדירה מבפנים: רטיבות, חשמל, אינסטלציה, איטום וסדקים. התדריך מכין לכם תוכנית בדיקה מותאמת לגיל הבניין ולקומה, טווח מחיר לבדיקה, תוספות שכדאי להזמין ותקציב תיקונים צפוי. מזמינים את הבדיקה אחרי שמסכמים מחיר ולפני החתימה, וכך אפשר לנהל משא ומתן על הממצאים."],
  ["ומה עם בדיקת הנכס במרשם רשות המסים?", "זו בדיקה חינמית באתר gov.il שמראה אם הנכס רשום כנדרש במרשם מס שבח ומס רכישה. היא דורשת הזדהות ממשלתית, לכן אנחנו לא מבצעים אותה בשמכם, אבל היא מופיעה בצ'קליסט עם קישור ישיר."],
  ["אפשר לראות דוגמה לפני שמשלמים?", "כן — תדריך מלא לדוגמה פתוח לכולם, בלי הרשמה."],
];

export default function Home() {
  return (
    <>
      <Nav />
      <main id="main">
        {/* ───── Hero ───── */}
        <section className="hero dark" id="scan">
          <div className="grid-bg hero-grid-bg" aria-hidden="true" />
          <div className="radar" aria-hidden="true" />
          <div className="wrap hero-grid">
            <div className="stack" style={{ "--gap": "22px", position: "relative" } as React.CSSProperties}>
              <span className="eyebrow">● מודיעין לבית · לפני שחותמים</span>
              <h1>המוכר יודע.<br />המתווך יודע.<br /><span className="grad-text">עכשיו גם אתם.</span></h1>
              <p className="soft" style={{ fontSize: 19, lineHeight: 1.65, maxWidth: 560 }}>
                דירה היא הכסף הגדול ביותר שתוציאו בחיים. בתוך 30 שניות תדעו אם המחיר הוגן, מה ייבנה מול החלון, מה יש סביב הבית, לאן רצים באזעקה ומה לבדוק בטאבו —
                <b style={{ color: "var(--text)" }}> וכמה העסקה באמת תעלה לכם.</b>
              </p>
              <SearchForm />
            </div>
            <div className="preview-col" aria-hidden="true">
              <div className="panel glow preview report-card stack" style={{ "--gap": "14px" } as React.CSSProperties}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
                    <span className="mono muted" style={{ fontSize: 11 }}>תדריך נכס · לדוגמה</span>
                    <b style={{ fontSize: 20, fontFamily: "var(--display)" }}>ביאליק 24, רמת גן</b>
                    <span className="muted" style={{ fontSize: 13 }}>4 חד׳ · 96 מ&quot;ר · קומה 3 · 1972</span>
                  </div>
                  <ScoreRing score={SAMPLE.score} size={90} label="ציון" />
                </div>
                <div className="status-row" style={{ justifyContent: "space-between" }}>
                  <div className="status" style={{ flex: 1 }}><b style={{ color: "var(--bad)" }}>{SAMPLE.issues}</b><span>בעיות</span></div>
                  <div className="status" style={{ flex: 1 }}><b style={{ color: "var(--warn)" }}>{SAMPLE.attention}</b><span>לתשומת לב</span></div>
                  <div className="status" style={{ flex: 1 }}><b style={{ color: "var(--good)" }}>{SAMPLE.ok}</b><span>תקין</span></div>
                </div>
                <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                  {SAMPLE.lines.map(([k, t]) => (
                    <div key={t} className="row" style={{ "--gap": "10px", fontSize: 14, flexWrap: "nowrap" } as React.CSSProperties}>
                      <span className="sicon" style={{ color: k === "x" ? "var(--bad)" : k === "!" ? "var(--warn)" : "var(--good)" }}>{k === "x" ? "✕" : k === "!" ? "!" : "✓"}</span>
                      <span>{t}</span>
                    </div>
                  ))}
                </div>
                <div className="value-box">
                  <span className="muted" style={{ fontSize: 12 }}>שווי שוק מוערך</span>
                  <b style={{ fontFamily: "var(--display)", fontSize: 24 }}>{SAMPLE.value}</b>
                  <span style={{ fontSize: 13, color: "var(--warn)" }}>המחיר המבוקש גבוה ב-<span className="ltr">{SAMPLE.gap}</span></span>
                </div>
              </div>
            </div>
          </div>
          <div className="wrap">
            <div className="stats">
              {[[`${CHECK_COUNT}+`, "בדיקות בכל תדריך"], ["17", "מקורות ציבוריים חיים"], ["30 שנ׳", "עד ציון והמלצה"], ["0 ₪", "לסריקה, בלי הרשמה"]].map(([n, l]) => (
                <div key={l}><b>{n}</b><span>{l}</span></div>
              ))}
            </div>
          </div>
        </section>

        {/* ───── מקורות ───── */}
        <section className="wrap" style={{ padding: "36px 20px 40px" }}>
          <div className="trust">
            <span className="mono" style={{ fontSize: 12 }}>נשען על מקורות רשמיים:</span>
            {["מינהל התכנון", "GovMap", "data.gov.il", "משרד התחבורה", "משרד החינוך", "המשרד להגנת הסביבה", "פיקוד העורף", "רשות המסים · עסקאות", "OpenStreetMap"].map((s) => <span key={s}>{s}</span>)}
          </div>
        </section>

        {/* ───── מה המודעה לא תספר ───── */}
        <section className="wrap stack" style={{ "--gap": "26px", padding: "40px 20px 72px" } as React.CSSProperties}>
          <div className="stack" style={{ "--gap": "10px", maxWidth: 700 } as React.CSSProperties}>
            <span className="eyebrow">פער המידע</span>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 42px)" }}>מה כתוב במודעה. <span className="grad-text">מה כתוב בתדריך.</span></h2>
            <p className="section-sub">המוכר מכיר את הדירה שנים. המתווך מכיר את השוק. אתם מקבלים שעה בסיור ותמונות בזווית רחבה. הומינט סוגר את הפער.</p>
          </div>
          <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
            {REVEALS.map(([ad, truth]) => (
              <div key={ad} className="vs">
                <div className="panel tight row" style={{ "--gap": "12px", opacity: 0.85 } as React.CSSProperties}><span className="mono muted" style={{ fontSize: 11 }}>במודעה</span><span style={{ fontSize: 16 }}>{ad}</span></div>
                <div className="panel tight row" style={{ "--gap": "12px", borderColor: "rgba(var(--accent-rgb), .3)" } as React.CSSProperties}><span className="mono" style={{ fontSize: 11, color: "var(--accent)" }}>בתדריך</span><span style={{ fontSize: 16 }}>{truth}</span></div>
              </div>
            ))}
          </div>
        </section>

        {/* ───── איך זה עובד ───── */}
        <section id="how" className="wrap stack" style={{ "--gap": "26px", padding: "40px 20px 72px" } as React.CSSProperties}>
          <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
            <span className="eyebrow">איך זה עובד</span>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 42px)" }}>מכתובת להחלטה. בשלושה צעדים.</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 14 }}>
            {[
              ["מזינים כתובת", "ואם יש — מחיר מבוקש, שטח ומטרת הרכישה. בלי הרשמה."],
              ["אנחנו סורקים", "עשרות שכבות מידע ממאגרים רשמיים, מצליבים ומנרמלים — וכל ממצא מקבל מקור."],
              ["אתם מחליטים", "ציון, המלצה, מחיר הוגן, עלות כוללת, משכנתא, שאלות למוכר וצ'קליסט לפני חתימה."],
            ].map(([t, d], i) => (
              <div key={t} className="panel stack" style={{ "--gap": "12px" } as React.CSSProperties}>
                <span className="step-num">{i + 1}</span>
                <h3 style={{ fontSize: 20 }}>{t}</h3>
                <p className="soft" style={{ lineHeight: 1.65 }}>{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ───── מה בודקים ───── */}
        <section id="layers" className="wrap stack" style={{ "--gap": "26px", padding: "40px 20px 72px" } as React.CSSProperties}>
          <div className="stack" style={{ "--gap": "10px", maxWidth: 760 } as React.CSSProperties}>
            <span className="eyebrow">{CHECK_COUNT} בדיקות · 8 תחומים</span>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 42px)" }}>כל השאלות ששואלים אחרי החתימה. <span className="grad-text">לפני החתימה.</span></h2>
            <p className="section-sub">כל בדיקה מקבלת סטטוס ברור: <span className="ok-inline">✓ תקין</span>, <span className="warn-inline">! לתשומת לב</span> או <span className="bad-inline">✕ בעיה</span>, עם המקור, ההשפעה הכספית ומה לעשות. מה שאי אפשר לבדוק ממאגר פתוח (כמו נסח טאבו) — מסומן, ומקבל הנחיה מדויקת בצ&apos;קליסט.</p>
          </div>
          <div className="checks">
            {CHECKS.map((c) => (
              <div key={c.title} className="panel stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                <div className="row" style={{ "--gap": "10px" } as React.CSSProperties}>
                  <span className="check-icon" aria-hidden="true">{c.icon}</span>
                  <div className="stack" style={{ "--gap": "2px" } as React.CSSProperties}>
                    <h3 style={{ fontSize: 19 }}>{c.title}</h3>
                    <span className="muted" style={{ fontSize: 14 }}>{c.q}</span>
                  </div>
                </div>
                <ul className="ticks">{c.items.map((i) => i.startsWith("*")
                  ? <li key={i}>{i.slice(1)}</li>
                  : <li key={i} className="manual">{i} <span className="tag-manual">בצ&apos;קליסט</span></li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        {/* ───── החשבון ───── */}
        <section className="wrap" style={{ padding: "24px 20px 72px" }}>
          <div className="panel glow" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 28, alignItems: "center", padding: 36 }}>
            <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
              <span className="eyebrow">החשבון פשוט</span>
              <h2 style={{ fontSize: "clamp(26px, 3.4vw, 38px)" }}>הנחה של 1% על דירה של 2.5 מיליון<br /><span className="grad-text">= 25,000 ₪ בכיס.</span></h2>
              <p className="soft" style={{ lineHeight: 1.7 }}>התדריך עולה 199 ₪, ונותן לכם מספרים מגובים במקורות לשולחן המשא ומתן. וזה עוד לפני הבעיות שלא תקנו.</p>
            </div>
            <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
              {[["היטל השבחה שנפל על הקונה", "עד 180,000 ₪"], ["חריגת בנייה שהבנק לא מממן", "20,000–120,000 ₪"], ["רטיבות ואיטום שהתגלו אחרי הכניסה", "15,000–60,000 ₪"], ["תשלום מעל שווי השוק", "5%–8% מהמחיר"], ["תדריך הומינט", "199 ₪"]].map(([k, v], i, a) => (
                <div key={k} className="row" style={{ justifyContent: "space-between", borderBottom: i < a.length - 1 ? "1px solid var(--line)" : 0, paddingBottom: 10 }}>
                  <span className={i === a.length - 1 ? "" : "soft"}>{k}</span>
                  <b style={{ fontFamily: "var(--display)", color: i === a.length - 1 ? "var(--good)" : "var(--text)" }}>{v}</b>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───── למי ───── */}
        <section className="wrap stack" style={{ "--gap": "26px", padding: "24px 20px 72px" } as React.CSSProperties}>
          <h2 style={{ fontSize: "clamp(26px, 3.4vw, 38px)" }}>נבנה בשביל מי שהולך לחתום.</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: 14 }}>
            {[
              ["🏠", "קונים דירה ראשונה", "מבינים מה אפשר להרשות לעצמכם, כמה הון עצמי צריך, ואיפה המלכודות."],
              ["🔁", "משפרי דיור", "משווים בין כמה דירות באותו סטנדרט, ומתכננים את מס הרכישה ואת לוח הזמנים למכירה."],
              ["📈", "משקיעים", "תשואה, נזילות, פוטנציאל השבחה ומס רכישה לדירה נוספת — בתדריך אחד."],
              ["🤝", "מתווכים ושמאים", "תדריך ממותג ללקוח שמקצר את הדרך לעסקה ובונה אמון."],
            ].map(([i, t, d]) => (
              <div key={t} className="panel stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                <span style={{ fontSize: 28 }} aria-hidden="true">{i}</span>
                <h3 style={{ fontSize: 19 }}>{t}</h3>
                <p className="soft" style={{ fontSize: 15, lineHeight: 1.6 }}>{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ───── לסוכנים ───── */}
        <section id="agents" className="wrap" style={{ padding: "8px 20px 56px" }}>
          <div className="dark band grid-bg agent-band">
            <div className="stack" style={{ "--gap": "14px" } as React.CSSProperties}>
              <span className="eyebrow">לסוכני ומשרדי תיווך</span>
              <h2 style={{ fontSize: "clamp(26px, 3.6vw, 38px)" }}>תדריך עם הלוגו שלכם — <span className="grad-text">בכל פגישה עם קונה.</span></h2>
              <p className="soft" style={{ fontSize: 17, lineHeight: 1.7 }}>הקלידו כתובת, הדביקו עסקאות מהרחוב, וייצאו PDF עם שם המשרד, הטלפון ומספר הרישיון שלכם בעמוד השער ובכל עמוד. הקונה מקבל תמונה מלאה ומגובה במקורות רשמיים, ואתם נראים כמו המקצוענים בחדר.</p>
              <ul className="ticks">
                <li>עמוד שער ממותג: לוגו, פרטי קשר, &quot;הוכן עבור&quot; והערה אישית ללקוח</li>
                <li>שווי שוק מעסקאות אמת שאתם בוחרים — שקיפות מלאה מול הקונה</li>
                <li>תכנון, תחבורה, חינוך, קרינה ומיגון — אוטומטית לכל כתובת בארץ</li>
              </ul>
              <div className="row" style={{ "--gap": "10px" } as React.CSSProperties}><a href="#scan" className="btn">נסו על נכס שאתם משווקים</a><a href="/agents" className="btn ghost">איך זה עובד לסוכנים</a></div>
            </div>
            <div className="pdf-mock stack" style={{ "--gap": "10px" } as React.CSSProperties} aria-hidden="true">
              <div className="row" style={{ justifyContent: "space-between", borderBottom: "2px solid #0b7f78", paddingBottom: 8 }}>
                <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}><span style={{ width: 34, height: 34, borderRadius: 8, background: "linear-gradient(135deg,#0b7f78,#0a5f99)", display: "inline-block" }} /><div className="stack" style={{ "--gap": "0" } as React.CSSProperties}><b style={{ fontSize: 14 }}>לוי נכסים</b><span style={{ fontSize: 11, color: "#61758f" }}>דנה לוי · 050-0000000</span></div></div>
                <span style={{ fontSize: 10, color: "#61758f", fontFamily: "inherit" }}>PDF · A4</span>
              </div>
              <span style={{ fontSize: 11, color: "#0b7f78", fontWeight: 700 }}>תדריך נכס לפני קנייה</span>
              <b style={{ fontSize: 24, lineHeight: 1.1 }}>ביאליק 24</b>
              <span style={{ fontSize: 14, color: "#33475e" }}>רמת גן · הוכן עבור משפחת כהן</span>
              <div className="row" style={{ "--gap": "12px", background: "#f4f7fb", borderRadius: 10, padding: 10 } as React.CSSProperties}>
                <span style={{ width: 54, height: 54, borderRadius: "50%", border: "5px solid #0b7f78", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 18 }}>72</span>
                <div className="stack" style={{ "--gap": "2px", fontSize: 12, color: "#61758f" } as React.CSSProperties}><span>ההמלצה</span><b style={{ fontSize: 14, color: "#0b1f33" }}>להמשיך — עם משא ומתן</b></div>
              </div>
            </div>
          </div>
        </section>

        {/* ───── מחירים ───── */}
        <section id="pricing" className="wrap stack" style={{ "--gap": "26px", padding: "40px 20px 72px" } as React.CSSProperties}>
          <div className="stack" style={{ "--gap": "10px", textAlign: "center", alignItems: "center" } as React.CSSProperties}>
            <span className="eyebrow">מחירים</span>
            <h2 style={{ fontSize: "clamp(28px, 4vw, 42px)" }}>מתחילים בחינם. משלמים רק כשרוצים את כל התמונה.</h2>
            <p className="section-sub">תשלום חד-פעמי לנכס · בלי מנוי · חשבונית במייל</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(270px, 100%), 1fr))", gap: 14, alignItems: "stretch" }}>
            <div className="panel price-card">
              <b style={{ fontSize: 18 }}>סריקה</b>
              <div className="amount">0 ₪</div>
              <span className="muted" style={{ fontSize: 14 }}>להבין אם בכלל להתקדם</span>
              <ul><li>ציון כולל והמלצה</li><li>מספר הבעיות, נקודות לתשומת לב והבדיקות התקינות</li><li>כותרות הדגלים האדומים</li><li>ציוני שכונה: חינוך, תחבורה, סביבה, ביטחון</li><li>רשימת המסמכים הרשמיים להשגה</li><li>מחשבון עלות ומשכנתא</li></ul>
              <a href="#scan" className="btn ghost" style={{ marginTop: "auto" }}>לסריקה חינם</a>
            </div>
            <div className="panel price-card glow" style={{ position: "relative" }}>
              <span className="badge" style={{ position: "absolute", top: -12, insetInlineStart: 20, background: "var(--panel-solid)", color: "var(--accent)" }}>הכי נבחר</span>
              <b style={{ fontSize: 18 }}>תדריך מלא</b>
              <div className="amount">199 ₪ <span className="muted" style={{ fontSize: 15, fontWeight: 400 }}>לנכס</span></div>
              <span className="muted" style={{ fontSize: 14 }}>מיידי · להחליט ולנהל משא ומתן</span>
              <ul><li>שווי שוק, טווח הצעה ועסקאות השוואה</li><li>כל {CHECK_COUNT} הבדיקות, עם הסבר ומה לעשות</li><li>מפת תוכניות בנייה סביב הבית</li><li>תוכנית בדק בית ותקציב תיקונים</li><li>טיעונים ושאלות למוכר</li><li>צ&apos;קליסט לפני חתימה · צ&apos;אט · מעקב 90 יום</li></ul>
              <a href="#scan" className="btn" style={{ marginTop: "auto" }}>סרקו נכס</a>
            </div>
            <div className="panel price-card">
              <b style={{ fontSize: 18 }}>תדריך + מסמכים</b>
              <div className="amount">449 ₪ <span className="muted" style={{ fontSize: 15, fontWeight: 400 }}>לנכס</span></div>
              <span className="muted" style={{ fontSize: 14 }}>תוך 24 שעות · מוכן לעורך הדין</span>
              <ul><li>כל מה שבתדריך המלא</li><li>נסח טאבו עדכני</li><li>נסח מרשם המשכונות</li><li>תשריט בית משותף</li><li>היתר בנייה ותיק בניין (כשזמינים)</li><li>אגרות רשמיות כלולות</li></ul>
              <a href="#scan" className="btn ghost" style={{ marginTop: "auto" }}>סרקו ובחרו בסוף</a>
            </div>
          </div>
          <div className="panel tight row" style={{ "--gap": "18px", justifyContent: "space-between" } as React.CSSProperties}>
            <div className="stack" style={{ "--gap": "4px", flex: "1 1 320px" } as React.CSSProperties}>
              <b>בודקים הרבה נכסים?</b>
              <span className="soft" style={{ fontSize: 15 }}>משקיע — 349 ₪ לחודש: 10 תדריכים, השוואה והתראות. מקצוענים — 790 ₪ לחודש: תדריכים ממותגים ללקוחות ומכסה מורחבת. ביטול בכל עת.</span>
            </div>
            <div className="row" style={{ "--gap": "10px", alignItems: "flex-start" } as React.CSSProperties}>
              <CheckoutButton plan="investor" label="משקיע · 349 ₪" compact />
              <CheckoutButton plan="pro" label="מקצוענים · 790 ₪" compact />
            </div>
          </div>
        </section>

        {/* ───── שאלות ───── */}
        <section id="faq" className="wrap" style={{ padding: "40px 20px 72px", maxWidth: 860 }}>
          <h2 style={{ fontSize: "clamp(28px, 4vw, 40px)", marginBottom: 12 }}>שאלות נפוצות</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq"><summary>{q}</summary><p>{a}</p></details>
          ))}
        </section>

        {/* ───── CTA ───── */}
        <section className="wrap" style={{ padding: "24px 20px 40px" }}>
          <div className="panel dark grid-bg stack" style={{ "--gap": "18px", alignItems: "center", textAlign: "center", padding: "56px 24px", border: 0 } as React.CSSProperties}>
            <h2 style={{ fontSize: "clamp(28px, 4.4vw, 48px)" }}>לפני שאתם חותמים — <span className="grad-text">תדעו.</span></h2>
            <p className="soft" style={{ fontSize: 18 }}>30 שניות. בלי הרשמה. הציון וההמלצה בחינם.</p>
            <div className="row" style={{ justifyContent: "center" }}>
              <a href="#scan" className="btn lg">סרקו נכס עכשיו</a>
              <a href="/api/sample" className="btn ghost lg">צפו בתדריך לדוגמה</a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
