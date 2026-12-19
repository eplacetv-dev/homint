import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "הומינט — מודיעין לבית · כל מה שהמוכר יודע, לפני שאתם חותמים",
  description: "תדריך מודיעין על כל דירה בישראל: מחיר אמת מול עסקאות, תוכניות בנייה סביב הבית, מצב משפטי, מיגון, רעש, עלות כוללת ומשכנתא. ליד כל ממצא — המקור.",
  openGraph: { title: "הומינט — מודיעין לבית", description: "לפני שחותמים על העסקה הגדולה בחיים — תדעו מה המוכר יודע.", locale: "he_IL", type: "website" },
};
export const viewport: Viewport = { themeColor: "#0a2540" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400..900&family=IBM+Plex+Sans+Hebrew:wght@300;400;500;600;700&display=swap"
        />
        <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M16 3 L29 13 V29 H3 V13 Z' fill='%23060a13' stroke='%233be8ff' stroke-width='2.6'/%3E%3Ccircle cx='16' cy='19' r='3' fill='%235cffb0'/%3E%3C/svg%3E" />
      </head>
      <body>
        <a href="#main" className="sr-only">דלגו לתוכן</a>
        {children}
      </body>
    </html>
  );
}
