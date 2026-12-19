import { govDataset } from "@/lib/sources/live";

export const dynamic = "force-dynamic";

// השלמה אוטומטית לטופס הראשי: רשימת היישובים, ורחובות היישוב שנבחר.
// מקור: data.gov.il — "רשימת יישובים" ו"רשימת רחובות" של משרד הפנים (נשמרים במטמון לשבוע).
const CITIES = "5c78e9fa-c2e2-4771-93ff-7f400a12f7ba";
const STREETS = "9ad3862c-8391-4b2f-84a4-2d4c68625f4b";
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const SKIP = /^(לא ידוע|\d+)$|^\s*$/;

export async function GET(req: Request) {
  const city = clean(new URL(req.url).searchParams.get("city"));
  const head = { "cache-control": "public, max-age=86400" };
  try {
    if (!city) {
      const rows = await govDataset("cities", CITIES, ["סמל_ישוב", "שם_ישוב", "שם_נפה"]);
      const names = [...new Set(rows.map((r) => clean(r["שם_ישוב"])).filter((n) => n && !SKIP.test(n)))];
      return Response.json({ cities: names.sort((a, b) => a.localeCompare(b, "he")) }, { headers: head });
    }
    const rows = await govDataset("streets", STREETS, ["סמל_ישוב", "שם_ישוב", "שם_רחוב"]);
    const names = [...new Set(rows.filter((r) => clean(r["שם_ישוב"]) === city).map((r) => clean(r["שם_רחוב"])).filter((n) => n && n !== city && !SKIP.test(n)))];
    return Response.json({ city, streets: names.sort((a, b) => a.localeCompare(b, "he")) }, { headers: head });
  } catch {
    return Response.json({ cities: [], streets: [], error: "המאגר לא זמין כרגע — אפשר להקליד ידנית" }, { status: 200 });
  }
}
