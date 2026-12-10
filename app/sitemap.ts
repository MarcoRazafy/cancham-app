import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getActualitesPubliques, getEvenementsPublics } from "@/lib/queries";
import { baseSite } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const base = baseSite();
  const [actualites, { aVenir, passes }] = await Promise.all([
    getActualitesPubliques(null),
    getEvenementsPublics(),
  ]);
  const evenements = [...aVenir, ...passes];

  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    {
      url: `${base}/auth/inscription`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    { url: `${base}/la-traversee`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/a-propos`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/evenements`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/actualites`, changeFrequency: "weekly", priority: 0.7 },
    ...evenements.map((e) => ({
      url: `${base}/evenements/${e.id}`,
      lastModified: new Date(e.date),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...actualites.map((a) => ({
      url: `${base}/actualites/${a.id}`,
      lastModified: new Date(a.date),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
