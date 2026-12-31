import { z } from "zod";
import B from "../data/brands.json";
import P from "../data/plans.json";
import site from "../data/site.json";
import clients from "../data/clients.json";
export { site, clients };
export const brands = z
  .array(
    z
      .object({
        name: z.string(),
        id: z.string(),
        affiliateUrl: z.string().url(),
        featured: z.boolean(),
      })
      .passthrough(),
  )
  .length(34)
  .parse(B) as typeof B;
export const plans = z
  .array(
    z
      .object({
        id: z.string(),
        brand: z.string(),
        name: z.string(),
        price: z.number().positive(),
        gb: z.number().positive(),
        period: z.enum(["y", "q", "m", "o"]),
        pending: z.boolean(),
        priceNote: z.string(),
        quotaPending: z.boolean(),
      })
      .passthrough(),
  )
  .parse(P);
export type Plan = (typeof plans)[number];
export const featured = brands.filter((b) => b.featured);
export const brandName = (id: string) => brands.find((b) => b.id === id)!.name;
export const period = { y: "年付", q: "季付", m: "月付", o: "一次性" };
export const fmt = (p: Plan) =>
  p.period === "o"
    ? "整包 " + (p.quotaPending ? "约" : "") + p.rawTraffic
    : "每月 " + (p.quotaPending ? "约" : "") + p.rawTraffic;
export const unit = (p: Plan) =>
  p.price / (p.gb * (p.period === "y" ? 12 : p.period === "q" ? 3 : 1));
