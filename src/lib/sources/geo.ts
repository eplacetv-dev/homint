// עזרי גיאוגרפיה: מרחקים והמרות קואורדינטות (WGS84 / רשת ישראל החדשה ITM / Web Mercator).
import proj4 from "proj4";

proj4.defs(
  "EPSG:2039",
  "+proj=tmerc +lat_0=31.7343936111111 +lon_0=35.2045169444444 +k=1.0000067 +x_0=219529.584 +y_0=626907.39 +ellps=GRS80 +towgs84=-24.0024,-17.1032,-17.8444,-0.33077,-1.85269,1.66969,5.4248 +units=m +no_defs",
);

/** ITM (רשת ישראל החדשה) → [lat, lng] */
export function itmToWgs(x: number, y: number): [number, number] {
  const [lng, lat] = proj4("EPSG:2039", "EPSG:4326", [x, y]);
  return [lat, lng];
}

/** Web Mercator (EPSG:3857) → [lat, lng] */
export function mercToWgs(x: number, y: number): [number, number] {
  const lng = (x / 6378137) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / 6378137)) - Math.PI / 2) * (180 / Math.PI);
  return [lat, lng];
}

/** מרחק במטרים בין שתי נקודות */
export function distM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** מרחק מנקודה לפוליגון ([lat,lng][]) — 0 אם בתוכו */
export function distToPolygonM(lat: number, lng: number, ring: [number, number][]): number {
  if (!ring.length) return Infinity;
  if (pointInRing(lat, lng, ring)) return 0;
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) best = Math.min(best, distToSegmentM(lat, lng, ring[i], ring[i + 1]));
  return Math.round(best);
}

function pointInRing(lat: number, lng: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegmentM(lat: number, lng: number, a: [number, number], b: [number, number]): number {
  // הקרנה מקומית שטוחה — מדויקת מספיק למרחקים של עד כמה ק"מ
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 110540;
  const px = lng * kx, py = lat * ky, ax = a[1] * kx, ay = a[0] * ky, bx = b[1] * kx, by = b[0] * ky;
  const dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
