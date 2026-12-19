import { z } from "zod";
import { parseAddress } from "./address-parse";

const num = (max: number) => z.number().positive().max(max).optional();
export const PropertyFields = {
  address: z.string().trim().min(4, "כתובת קצרה מדי").max(200),
  askingPrice: z.number().min(100_000).max(200_000_000).optional(),
  areaSqm: num(2000),
  rooms: num(20),
  floor: z.number().int().min(-2).max(120).optional(),
  totalFloors: z.number().int().min(1).max(150).optional(),
  apartment: z.string().trim().max(12).optional(),
  propertyType: z.enum(["apartment", "garden", "penthouse", "duplex", "cottage", "studio"]).optional(),
  renovation: z.enum(["new", "renovated", "fair", "needs"]).optional(),
  balcony: z.boolean().optional(),
  storage: z.boolean().optional(),
  mamad: z.boolean().optional(),
  airDirections: z.number().int().min(1).max(4).optional(),
  areaSource: z.enum(["listing", "arnona", "permit", "tabu"]).optional(),
  entrance: z.string().trim().max(6).optional(),
  buildYear: z.number().int().min(1900).max(2030).optional(),
  purpose: z.enum(["residence", "upgrade", "investment"]).optional(),
  equity: z.number().min(0).max(200_000_000).optional(),
  monthlyIncome: z.number().min(0).max(10_000_000).optional(),
  parking: z.boolean().optional(),
  elevator: z.boolean().optional(),
};
// מי שהקליד "דירה 7 קומה 3" בתוך שורת הכתובת מקבל את אותו תדריך כמו מי שמילא שדות נפרדים
export const ReportBody = z.object(PropertyFields).transform((b) => {
  const p = parseAddress(b.address);
  return {
    ...b,
    address: p.address.length >= 4 ? p.address : b.address,
    apartment: b.apartment || p.apartment,
    entrance: b.entrance || p.entrance,
    floor: b.floor ?? p.floor,
  };
});
