// מפרק כתובת חופשית: "הרצל 50 דירה 7 קומה 3, חיפה" → כתובת נקייה לאיתור + פרטי הדירה.
// הגיאוקודר מקבל רק רחוב, מספר ועיר. דירה, קומה וכניסה נשמרים בנפרד ומשמשים את התדריך.
export interface ParsedAddress { address: string; apartment?: string; floor?: number; entrance?: string }

const RX = {
  apartment: /(?:^|[\s,])(?:דירה|דיר'|apt\.?)\s*(?:מס(?:פר|')?\s*)?(\d{1,4}[א-ת]?)/i,
  floor: /(?:^|[\s,])קומה\s*(קרקע|מרתף|-?\d{1,3})/,
  entrance: /(?:^|[\s,])כניסה\s*([א-ת]|\d{1,2})(?=$|[\s,])/,
};

export function parseAddress(raw: string): ParsedAddress {
  let s = ` ${raw} `;
  const take = (rx: RegExp) => {
    const m = s.match(rx);
    if (!m) return undefined;
    s = s.replace(m[0], " ");
    return m[1];
  };
  const apartment = take(RX.apartment);
  const fl = take(RX.floor);
  const entrance = take(RX.entrance);
  const floor = fl == null ? undefined : fl === "קרקע" ? 0 : fl === "מרתף" ? -1 : Number(fl);
  const address = s
    .replace(/\s*,\s*(,\s*)+/g, ", ") // פסיקים כפולים שנשארו
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "")
    .replace(/\s+,/g, ",");
  return { address, apartment, floor, entrance };
}
