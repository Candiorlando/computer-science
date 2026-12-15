// Local labor-market lookup from public BLS OEWS series and the
// 2018 SOC bridge from DOT titles. Missing BLS values stay blank.

import crosswalkFile from "../data/dot-soc-crosswalk.json";
import { jobs, type JobRow, type PastWork } from "./hypo-filter";

export type SocLink = { soc: string; title: string };

export type WageSlice = {
  employment: number | null;
  p10: number | null;
  p25: number | null;
  median: number | null;
  p75: number | null;
  p90: number | null;
};

export type GeoKind = "national" | "state" | "metropolitan";

export type AreaWages = {
  areaType: GeoKind;
  areaCode: string;
  areaName: string;
  referenceYear: string | null;
  source: string;
  bySoc: Record<string, WageSlice>;
  missing: string[];
};

const DATATYPE = {
  employment: "01",
  p10: "11",
  p25: "12",
  median: "13",
  p75: "14",
  p90: "15",
} as const;

export const STATE_FIPS: Record<string, string> = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10",
  DC: "11", FL: "12", GA: "13", HI: "15", ID: "16", IL: "17", IN: "18", IA: "19",
  KS: "20", KY: "21", LA: "22", ME: "23", MD: "24", MA: "25", MI: "26", MN: "27",
  MS: "28", MO: "29", MT: "30", NE: "31", NV: "32", NH: "33", NJ: "34", NM: "35",
  NY: "36", NC: "37", ND: "38", OH: "39", OK: "40", OR: "41", PA: "42", RI: "44",
  SC: "45", SD: "46", TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53",
  WV: "54", WI: "55", WY: "56",
};

const byDot = crosswalkFile.byDot as Record<string, SocLink[]>;

export function socsForDot(dot: string): SocLink[] {
  return byDot[dot.trim()] ?? [];
}

export function primarySoc(dot: string): SocLink | null {
  return socsForDot(dot)[0] ?? null;
}

export function socSeriesCode(soc: string): string | null {
  const match = soc.match(/^(\d{2})-(\d{4})/);
  if (!match) return null;
  return match[1] + match[2];
}

export function oewsSeriesId(
  areaType: "N" | "S" | "M",
  area7: string,
  soc6: string,
  datatype: string,
): string {
  return `OEU${areaType}${area7}000000${soc6}${datatype}`;
}

export function nationalArea7(): string {
  return "0000000";
}

export function stateArea7(stateFips: string): string {
  return stateFips.padStart(2, "0").slice(0, 2) + "00000";
}

export function metroArea7(cbsa: string): string {
  return "00" + cbsa.padStart(5, "0").slice(0, 5);
}

export function transferableOccupations(past: PastWork[]): { note: string; jobs: JobRow[] } {
  const skilled = past.filter((work) => work.svp >= 3);
  if (!skilled.length) {
    return {
      note: "Unskilled past work (SVP 1 or 2) does not produce transferable skills. No transferable-skill occupations are listed.",
      jobs: [],
    };
  }
  const found: JobRow[] = [];
  const seen = new Set(skilled.map((work) => work.dot));
  for (const source of skilled) {
    const soc = primarySoc(source.dot);
    if (!soc) continue;
    const major = soc.soc.slice(0, 2);
    const ceiling = source.svp;
    for (const job of jobs) {
      if (seen.has(job.dot) || job.svp < 3 || job.svp > ceiling) continue;
      const jobSoc = primarySoc(job.dot);
      if (!jobSoc || jobSoc.soc.slice(0, 2) !== major) continue;
      seen.add(job.dot);
      found.push(job);
    }
  }
  return {
    note: found.length
      ? "Transferable-skill candidates are other workbook occupations in the same SOC major group, with SVP 3 up to the source SVP. This is not a SkillTRAN transferability run."
      : "No other workbook occupation shares the source SOC major group at SVP 3 through the source SVP.",
    jobs: found,
  };
}

export type SeriesPlan = { seriesId: string; soc: string; measure: keyof typeof DATATYPE; area: GeoKind };

export function planSeries(socs: string[], stateFips: string, cbsa: string | null): SeriesPlan[] {
  const plans: SeriesPlan[] = [];
  for (const soc of socs) {
    const soc6 = socSeriesCode(soc);
    if (!soc6) continue;
    const areas: { kind: GeoKind; type: "N" | "S" | "M"; code: string }[] = [
      { kind: "national", type: "N", code: nationalArea7() },
      { kind: "state", type: "S", code: stateArea7(stateFips) },
    ];
    if (cbsa) areas.push({ kind: "metropolitan", type: "M", code: metroArea7(cbsa) });
    for (const area of areas) {
      for (const measure of Object.keys(DATATYPE) as (keyof typeof DATATYPE)[]) {
        plans.push({
          seriesId: oewsSeriesId(area.type, area.code, soc6, DATATYPE[measure]),
          soc,
          measure,
          area: area.kind,
        });
      }
    }
  }
  return plans;
}

export function emptySlice(): WageSlice {
  return { employment: null, p10: null, p25: null, median: null, p75: null, p90: null };
}

export function applyObservation(slice: WageSlice, measure: keyof WageSlice, raw: string | null) {
  if (raw == null || raw === "" || raw === "-") return;
  const value = Number(raw);
  if (!Number.isFinite(value)) return;
  slice[measure] = value;
}
