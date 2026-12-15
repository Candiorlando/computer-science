import { NextResponse } from "next/server";
import { z } from "zod";
import { countyArea, stateName } from "@/lib/labor-market-areas";
import { loadHypoSources } from "@/lib/live-data/load";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  street: z.string().max(120).optional().default(""),
  zip: z.string().max(10),
  city: z.string().max(80),
  state: z.string().max(2),
  stateFips: z.string().regex(/^\d{2}$/),
  cbsa: z.string().max(5),
  areaName: z.string().max(120),
  socs: z.array(z.string()).max(12),
  dots: z.array(z.string()).max(12).optional().default([]),
  refresh: z.boolean().optional().default(false),
  dataYear: z.string().regex(/^\d{4}$/).nullable().optional().default(null),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Send a state, an optional metro code, and up to 12 SOC codes." }, { status: 400 });
  }
  const resolved = await resolveArea(parsed.data);
  const report = await loadHypoSources(
    {
      stateFips: parsed.data.stateFips,
      cbsa: resolved.cbsa || null,
      areaName: resolved.areaName,
      socs: parsed.data.socs,
      dots: parsed.data.dots,
      refresh: parsed.data.refresh,
      dataYear: parsed.data.dataYear,
    },
    {
      fetchImpl: (url, init) => fetch(url, init),
      now: Date.now(),
      env: {
        BLS_API_KEY: process.env.BLS_API_KEY,
        CENSUS_API_KEY: process.env.CENSUS_API_KEY,
      },
    },
  );
  if (resolved.note) report.notes.unshift(resolved.note);
  return NextResponse.json({
    ...report,
    place: { cbsa: resolved.cbsa, areaName: resolved.areaName, county: resolved.county ?? "", stateName: stateName(parsed.data.stateFips) },
  });
}

async function resolveArea(input: z.infer<typeof Body>) {
  let cbsa = input.cbsa;
  let areaName = input.areaName;
  const fallback = {
    cbsa,
    areaName,
    county: "",
    note: input.street
      ? ""
      : "No street was entered, so the ZIP was not geocoded. Metropolitan figures use the CBSA already on the case. A county outside a metro returns state figures only.",
  };
  if (!input.street || !input.zip || !input.city || !input.state) return fallback;
  try {
    const url = `https://geocoding.geo.census.gov/geocoder/geographies/address?street=${encodeURIComponent(input.street)}&city=${encodeURIComponent(input.city)}&state=${encodeURIComponent(input.state)}&zip=${encodeURIComponent(input.zip)}&benchmark=4&vintage=4&format=json`;
    const response = await fetch(url);
    if (!response.ok) {
      return { ...fallback, note: "The Census geocoder did not respond. Metropolitan figures use the CBSA already on the case." };
    }
    const body = await response.json();
    const geos = body?.result?.addressMatches?.[0]?.geographies;
    const county = geos?.Counties?.[0];
    if (!county?.STATE || !county?.COUNTY) {
      return { ...fallback, note: "The Census geocoder did not match that street. Metropolitan figures use the CBSA already on the case." };
    }
    const area = countyArea(county.STATE, county.COUNTY);
    if (area?.metro) return { cbsa: area.cbsa, areaName: area.title, county: county.BASENAME ?? "", note: "" };
    return { cbsa: "", areaName: `${county.NAME} is not in a metropolitan area in the July 2023 OMB list`, county: county.BASENAME ?? "", note: "This county is not metropolitan, so only state OEWS figures are shown." };
  } catch {
    return fallback;
  }
}
