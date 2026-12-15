import crosswalkFile from "../../data/dot-soc-crosswalk.json";
import { primarySoc, socsForDot } from "../labor-market";
import type { FetchLike } from "./bls";
import { makeSource, type Cited, type SourceRecord } from "./source";

const BUNDLED_RELEASE = "O*NET-SOC 2019";
const DATABASE_URL = "https://www.onetcenter.org/database.html";

export type OnetSkill = { name: string; importance: number | null };
export type OnetCrosswalk = { dot: string; soc: string; title: string };

export type OnetOccupation = {
  soc: string;
  title: string | null;
  description: string | null;
  tasks: string[];
  skills: OnetSkill[];
  crosswalk: OnetCrosswalk[];
  release: string | null;
  source: SourceRecord;
};

export type OnetAuth =
  | { mode: "api-key"; key: string }
  | { mode: "basic"; username: string; password: string }
  | { mode: "missing" };

export function onetAuth(env: { ONET_API_KEY?: string; ONET_USERNAME?: string; ONET_PASSWORD?: string }): OnetAuth {
  if (env.ONET_API_KEY) return { mode: "api-key", key: env.ONET_API_KEY };
  if (env.ONET_USERNAME && env.ONET_PASSWORD) return { mode: "basic", username: env.ONET_USERNAME, password: env.ONET_PASSWORD };
  return { mode: "missing" };
}

export function onetOnlineUrl(soc: string): string {
  return `https://www.onetonline.org/link/summary/${soc}`;
}

export function parseTasks(body: unknown): string[] {
  const record = body as { task?: { statement?: string }[]; element?: { name?: string }[] } | null;
  const fromTasks = (record?.task ?? []).map((item) => item.statement).filter((item): item is string => Boolean(item));
  if (fromTasks.length) return fromTasks;
  return (record?.element ?? []).map((item) => item.name).filter((item): item is string => Boolean(item));
}

export function parseSkills(body: unknown): OnetSkill[] {
  const record = body as { element?: { name?: string; importance?: number }[]; skill?: { name?: string; scale?: { id?: string; value?: number }[] }[] } | null;
  if (record?.element?.length) {
    return record.element
      .filter((item) => item.name)
      .map((item) => ({ name: item.name as string, importance: typeof item.importance === "number" ? item.importance : null }));
  }
  return (record?.skill ?? [])
    .filter((item) => item.name)
    .map((item) => ({
      name: item.name as string,
      importance: item.scale?.find((scale) => scale.id === "IM")?.value ?? null,
    }));
}

export function parseCrosswalk(body: unknown, dot: string): OnetCrosswalk[] {
  const record = body as { match?: { code?: string; occupation?: { code?: string; title?: string }[] }[] } | null;
  const matches = record?.match ?? [];
  const found: OnetCrosswalk[] = [];
  for (const match of matches) {
    if (dot && match.code && match.code !== dot) continue;
    for (const occupation of match.occupation ?? []) {
      if (!occupation.code) continue;
      found.push({ dot: match.code || dot, soc: occupation.code, title: occupation.title || occupation.code });
    }
  }
  return found;
}

export function bundledCrosswalk(dots: string[]): OnetCrosswalk[] {
  const found: OnetCrosswalk[] = [];
  for (const dot of dots) {
    for (const link of socsForDot(dot)) found.push({ dot, soc: link.soc, title: link.title });
  }
  return found;
}

export async function loadOnet(input: {
  soc: string | null;
  dots: string[];
  fetchImpl: FetchLike;
  auth: OnetAuth;
  now: number;
}): Promise<{ occupation: OnetOccupation | null; sources: SourceRecord[]; messages: string[] }> {
  const messages: string[] = [];
  const soc = input.soc ?? (input.dots[0] ? primarySoc(input.dots[0])?.soc ?? null : null);
  const bundled = bundledCrosswalk(input.dots);
  if (!soc) {
    return { occupation: null, sources: [], messages: ["No O*NET-SOC code was available."] };
  }
  if (input.auth.mode === "missing") {
    messages.push("O*NET credentials are not set. Showing the bundled O*NET-SOC 2019 crosswalk. Set ONET_API_KEY, or ONET_USERNAME and ONET_PASSWORD.");
    const source = bundledSource(soc);
    return {
      occupation: {
        soc,
        title: bundled.find((item) => item.soc === soc)?.title ?? null,
        description: null,
        tasks: [],
        skills: [],
        crosswalk: bundled,
        release: BUNDLED_RELEASE,
        source,
      },
      sources: [source],
      messages,
    };
  }
  const retrievedAt = new Date(input.now).toISOString();
  try {
    const [summary, tasksBody, skillsBody, crossBody] = await Promise.all([
      onetGet(input, `/online/occupations/${encodeURIComponent(soc)}/`),
      onetGet(input, `/online/occupations/${encodeURIComponent(soc)}/details/tasks?end=8`),
      onetGet(input, `/online/occupations/${encodeURIComponent(soc)}/details/skills?end=8`),
      input.dots[0]
        ? onetGet(input, `/online/crosswalks/DOT?keyword=${encodeURIComponent(input.dots[0])}`)
        : Promise.resolve(null),
    ]);
    const summaryRecord = summary as { title?: string; description?: string; code?: string } | null;
    const liveCross = crossBody ? parseCrosswalk(crossBody, input.dots[0] ?? "") : [];
    const source = makeSource({
      agency: "O*NET OnLine",
      dataset: "O*NET Web Services",
      detail: `${summaryRecord?.title || soc} (${soc})`,
      referencePeriod: null,
      url: onetOnlineUrl(soc),
      retrievedAt,
      origin: "live",
      cached: false,
      group: `onet|${soc}`,
    });
    return {
      occupation: {
        soc,
        title: summaryRecord?.title ?? null,
        description: summaryRecord?.description ?? null,
        tasks: parseTasks(tasksBody),
        skills: parseSkills(skillsBody),
        crosswalk: liveCross.length ? liveCross : bundled,
        release: null,
        source,
      },
      sources: [source],
      messages: liveCross.length ? messages : [...messages, "The live DOT crosswalk was empty, so the bundled O*NET-SOC 2019 links are shown."],
    };
  } catch {
    messages.push("O*NET Web Services could not be reached. Showing the bundled O*NET-SOC 2019 crosswalk.");
    const source = bundledSource(soc);
    return {
      occupation: {
        soc,
        title: bundled.find((item) => item.soc === soc)?.title ?? null,
        description: null,
        tasks: [],
        skills: [],
        crosswalk: bundled,
        release: BUNDLED_RELEASE,
        source,
      },
      sources: [source],
      messages,
    };
  }
}

function bundledSource(soc: string): SourceRecord {
  return makeSource({
    agency: "O*NET OnLine",
    dataset: "O*NET-SOC to DOT crosswalk",
    detail: `${soc}, ${crosswalkFile.source}`,
    referencePeriod: BUNDLED_RELEASE,
    url: `https://www.onetonline.org/crosswalk/DOT?s=${encodeURIComponent(soc)}`,
    retrievedAt: null,
    origin: "fallback",
    cached: false,
    group: `onet|${soc}|bundled`,
  });
}

async function onetGet(input: { fetchImpl: FetchLike; auth: OnetAuth }, path: string): Promise<unknown> {
  const version2 = input.auth.mode === "api-key";
  const base = version2 ? "https://api-v2.onetcenter.org" : "https://services.onetcenter.org/ws";
  const headers: Record<string, string> = version2
    ? { "X-API-Key": input.auth.mode === "api-key" ? input.auth.key : "" }
    : {
        Accept: "application/json",
        Authorization: `Basic ${Buffer.from(`${input.auth.mode === "basic" ? input.auth.username : ""}:${input.auth.mode === "basic" ? input.auth.password : ""}`).toString("base64")}`,
      };
  const response = await input.fetchImpl(`${base}${path}`, { method: "GET", headers });
  if (!response.ok) throw new Error(`onet-${response.status}`);
  return response.json();
}

export const ONET_DATABASE_URL = DATABASE_URL;
