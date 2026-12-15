import { NextResponse } from "next/server";
import { z } from "zod";
import {
  applyObservation,
  emptySlice,
  planSeries,
  type WageSlice,
} from "@/lib/labor-market";
import { countyArea, stateName } from "@/lib/labor-market-areas";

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
});

type BlsPoint = { year?: string; period?: string; value?: string };
type BlsSeries = { seriesID: string; data?: BlsPoint[] };

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Send a state, an optional metro code, and up to 12 SOC codes." }, { status: 400 });
  }
  const resolved = await resolveArea(parsed.data);
  const { stateFips, cbsa, socs } = { ...parsed.data, ...resolved };
  const plans = planSeries(socs, stateFips, cbsa || null);
  const observations = new Map<string, { value: string | null; year: string | null }>();
  const notes: string[] = [];
  if (resolved.note) notes.push(resolved.note);
  try {
    for (let i = 0; i < plans.length; i += 24) {
      const chunk = plans.slice(i, i + 24);
      const response = await fetch("https://api.bls.gov/publicAPI/v2/timeseries/data/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seriesid: chunk.map((item) => item.seriesId),
          startyear: "2024",
          endyear: "2025",
          ...(process.env.BLS_API_KEY ? { registrationkey: process.env.BLS_API_KEY } : {}),
        }),
      });
      if (!response.ok) {
        notes.push(`BLS responded ${response.status}. Figures that were not returned are left blank.`);
        break;
      }
      const body = (await response.json()) as { Results?: { series?: BlsSeries[] }; message?: string[] };
      for (const message of body.message ?? []) {
        if (/limit|error|invalid/i.test(message)) notes.push(message);
      }
      for (const series of body.Results?.series ?? []) {
        const point = series.data?.find((item) => item.period === "A01") ?? series.data?.[0];
        observations.set(series.seriesID, {
          value: point?.value ?? null,
          year: point?.year ?? null,
        });
      }
    }
  } catch {
    notes.push("The BLS public API could not be reached. No local figures were filled in.");
  }

  const areas = {
    national: buildArea("national", "0000000", "United States", plans, observations),
    state: buildArea("state", stateFips, stateName(stateFips), plans, observations),
    metropolitan: cbsa
      ? buildArea("metropolitan", cbsa, resolved.areaName || `CBSA ${cbsa}`, plans, observations)
      : null,
  };
  const year = areas.national.referenceYear ?? areas.state.referenceYear ?? areas.metropolitan?.referenceYear ?? null;
  return NextResponse.json({
    source: "BLS Occupational Employment and Wage Statistics, public API, all industries",
    referenceYear: year,
    period: year ? `${year} annual` : null,
    notes,
    place: { cbsa, areaName: resolved.areaName, county: resolved.county ?? "" },
    national: areas.national,
    state: areas.state,
    metropolitan: areas.metropolitan,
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

function buildArea(
  kind: "national" | "state" | "metropolitan",
  code: string,
  name: string,
  plans: ReturnType<typeof planSeries>,
  observations: Map<string, { value: string | null; year: string | null }>,
) {
  const bySoc: Record<string, WageSlice> = {};
  const missing: string[] = [];
  let referenceYear: string | null = null;
  for (const plan of plans) {
    if (plan.area !== kind) continue;
    const slice = bySoc[plan.soc] ?? emptySlice();
    const found = observations.get(plan.seriesId);
    if (!found || found.value == null || found.value === "-" || found.value === "") {
      missing.push(`${plan.soc} ${plan.measure}`);
    } else {
      applyObservation(slice, plan.measure, found.value);
      if (found.year) referenceYear = found.year;
    }
    bySoc[plan.soc] = slice;
  }
  return { areaType: kind, areaCode: code, areaName: name, referenceYear, bySoc, missing };
}
