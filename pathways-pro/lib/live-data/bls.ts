export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export type AnnualPoint = { year: string; value: number; period?: string };

type BlsPoint = { year?: string; period?: string; value?: string };
type BlsSeries = { seriesID?: string; data?: BlsPoint[] };

export function latestAnnual(data: BlsPoint[] | undefined): AnnualPoint | null {
  return pickPoint(data, (point) => point.period === "A01");
}

export function annualForYear(data: BlsPoint[] | undefined, year: string | null | undefined): AnnualPoint | null {
  if (!year) return latestAnnual(data);
  const row = (data ?? []).find((point) => point.period === "A01" && point.year === year && point.value && point.value !== "-");
  if (!row?.year || row.value == null) return null;
  const value = Number(row.value);
  if (!Number.isFinite(value)) return null;
  return { year: row.year, value };
}

export function latestMonth(data: BlsPoint[] | undefined): AnnualPoint | null {
  const rows = (data ?? [])
    .filter((point) => /^M(0[1-9]|1[0-2])$/.test(point.period ?? "") && point.year && point.value && point.value !== "-")
    .sort((a, b) => Number(b.year) - Number(a.year) || Number((b.period ?? "").slice(1)) - Number((a.period ?? "").slice(1)));
  const top = rows[0];
  if (!top?.year || !top.period || top.value == null) return null;
  const value = Number(top.value);
  if (!Number.isFinite(value)) return null;
  return { year: top.year, period: top.period, value };
}

function pickPoint(data: BlsPoint[] | undefined, accept: (point: BlsPoint) => boolean): AnnualPoint | null {
  const rows = (data ?? [])
    .filter((point) => accept(point) && point.year && point.value && point.value !== "-")
    .sort((a, b) => Number(b.year) - Number(a.year) || String(b.period).localeCompare(String(a.period)));
  const top = rows[0];
  if (!top?.year || top.value == null) return null;
  const value = Number(top.value);
  if (!Number.isFinite(value)) return null;
  return { year: top.year, value };
}

export async function fetchBlsAnnual(
  seriesIds: string[],
  options: {
    fetchImpl: FetchLike;
    apiKey?: string;
    startYear: number;
    endYear: number;
    monthly?: boolean;
    year?: string | null;
  },
): Promise<{ points: Map<string, AnnualPoint | null>; messages: string[]; ok: boolean }> {
  const points = new Map<string, AnnualPoint | null>();
  const messages: string[] = [];
  if (!seriesIds.length) return { points, messages, ok: true };
  const version = options.apiKey ? "v2" : "v1";
  let ok = true;
  for (let index = 0; index < seriesIds.length; index += 25) {
    const chunk = seriesIds.slice(index, index + 25);
    const payload: Record<string, unknown> = {
      seriesid: chunk,
      startyear: String(options.startYear),
      endyear: String(options.endYear),
    };
    if (options.apiKey) payload.registrationkey = options.apiKey;
    let body: { status?: string; message?: string[]; Results?: { series?: BlsSeries[] } };
    try {
      const response = await options.fetchImpl(`https://api.bls.gov/publicAPI/${version}/timeseries/data/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        ok = false;
        messages.push(`BLS ${version} responded ${response.status}.`);
        break;
      }
      body = (await response.json()) as typeof body;
    } catch {
      ok = false;
      messages.push("The BLS public API could not be reached.");
      break;
    }
    if (body.status && body.status !== "REQUEST_SUCCEEDED") {
      ok = false;
      messages.push(body.status);
    }
    for (const message of body.message ?? []) {
      if (/does not exist|limit|error|invalid/i.test(message)) messages.push(message);
    }
    for (const series of body.Results?.series ?? []) {
      if (!series.seriesID) continue;
      points.set(series.seriesID, options.monthly ? latestMonth(series.data) : annualForYear(series.data, options.year));
    }
  }
  return { points, messages, ok };
}
