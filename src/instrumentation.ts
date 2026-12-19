// בעליית השרת: הורדה מוקדמת של מאגרי data.gov.il (תחבורה, חינוך, אנטנות, דלק) כדי שהתדריך הראשון יהיה מהיר.
// הייבוא חייב להיות בתוך התנאי על NEXT_RUNTIME — אחרת Next מנסה לארוז את קוד השרת גם ל-Edge ונכשל (node:fs).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.DEMO_MODE !== "true") {
    const { warmDatasets } = await import("./lib/sources/live");
    warmDatasets();
  }
}
