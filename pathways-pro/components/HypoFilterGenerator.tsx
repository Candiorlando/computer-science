"use client";

import { useEffect, useMemo, useState } from "react";
import { findClientByCaseId } from "@/lib/users";
import { profileForClient } from "@/lib/new-case";
import { LocalLaborMarket } from "@/components/LocalLaborMarket";
import type { LiveReport } from "@/lib/live-data/load";
import { bibliography, formatReferences, staticFilterSources } from "@/lib/live-data/source";
import { transferableOccupations } from "@/lib/labor-market";
import { cloneHypothetical, comparisonText, compareHypotheticals, loadProfileVersions, saveProfileVersion, type CompareColumn } from "@/lib/claimant-profile";
import {
  AGE_LABEL,
  CASE_TYPE_LABEL,
  EDUCATION_LABEL,
  EXERTION_LABEL,
  EXERTION_ORDER,
  EXPLAIN_BEFORE_CITING,
  FREQ_LABEL,
  SKILL_ORDER,
  SVP_LEVELS,
  MILITARY_TASK_EXAMPLE,
  demoProfile,
  filterHypothetical,
  searchJobs,
  skillFromSvp,
  standardSequence,
  type SkillLevel,
  type CaseType,
  type Exertion,
  type Freq,
  type Hypothetical,
  type PastWork,
  type RfcLimits,
  type VocationalProfile,
  openRfc,
} from "@/lib/hypo-filter";

const STORAGE_KEY = "pathways-pro:hypo-filters-v1";
const TEMPLATE_KEY = "pathways-pro:hypo-templates-v1";

const EXERTIONS = Object.keys(EXERTION_LABEL) as Exertion[];
const FREQS = Object.keys(FREQ_LABEL) as Freq[];

type SavedSet = {
  id: string;
  savedAt: string;
  generatedAt?: string;
  profile: VocationalProfile;
  hypotheticals: Hypothetical[];
  references?: LiveReport["references"];
};

function loadSaved(caseId: string): SavedSet[] {
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, SavedSet[]>;
    return all[caseId] ?? [];
  } catch {
    return [];
  }
}

function saveSet(entry: SavedSet) {
  const all = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, SavedSet[]>;
  const list = all[entry.profile.caseId] ?? [];
  all[entry.profile.caseId] = [entry, ...list].slice(0, 12);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

function blankWork(): PastWork {
  return {
    id: `pw-${Math.random().toString(36).slice(2, 8)}`,
    military: false,
    branch: "",
    title: "",
    dot: "",
    svp: 2,
    skill: "unskilled",
    exertionGenerally: "light",
    exertionActually: "light",
    tasks: "",
    acquiredSkills: "",
  };
}

export function HypoFilterGenerator() {
  const [profile, setProfile] = useState<VocationalProfile>(demoProfile);
  const [rfc, setRfc] = useState<RfcLimits>(openRfc("light"));
  const [hypotheticals, setHypotheticals] = useState<Hypothetical[]>([]);
  const [saved, setSaved] = useState<SavedSet[]>([]);
  const [jobQuery, setJobQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [report, setReport] = useState<LiveReport | null>(null);
  const [savedReferences, setSavedReferences] = useState<LiveReport["references"] | null>(null);
  const [generatedAt, setGeneratedAt] = useState("");
  const [versions, setVersions] = useState<{ id: string; savedAt: string }[]>([]);
  const [dataYear, setDataYear] = useState<string | null>(null);
  const [ssaMode, setSsaMode] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    setSaved(loadSaved(profile.caseId));
    setVersions(loadProfileVersions(profile.caseId).map((item) => ({ id: item.id, savedAt: item.savedAt })));
  }, [profile.caseId]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("case");
    if (!requested) return;
    const savedProfile = loadProfileVersions(requested)[0];
    if (savedProfile) {
      setProfile(savedProfile.profile);
      setRfc(savedProfile.rfc);
      setSsaMode(savedProfile.profile.caseType === "ssa-disability");
      setNotice(`Loaded the claimant profile saved ${savedProfile.savedAt}.`);
      return;
    }
    const match = findClientByCaseId(requested);
    if (!match) return;
    const next = profileForClient(match);
    setProfile(next);
    setSsaMode(next.caseType === "ssa-disability");
    setHypotheticals([]);
    setNotice(`Loaded ${match.name}, ${match.caseId}. Location is the ZIP on the case. No client email was sent.`);
  }, []);

  const client = useMemo(
    () => findClientByCaseId(profile.caseId),
    [profile.caseId],
  );
  const matches = searchJobs(jobQuery);
  const results = hypotheticals.map((item) => filterHypothetical(profile, item));

  function useDemoCase() {
    const next = demoProfile();
    setProfile(next);
    setRfc(openRfc("light"));
    setHypotheticals([]);
    setNotice("Loaded the demo vocational profile for Avery Chen, VR-DEMO-0002.");
  }

  function generate() {
    const sequence = standardSequence(profile, rfc);
    const stored = readTemplate(profile.caseType);
    setHypotheticals(stored ?? sequence);
    setNotice(stored ? "Loaded the saved template for this case type." : "Generated a four-step sequence.");
  }

  function saveClaimant() {
    const version = saveProfileVersion(profile, rfc);
    setVersions(loadProfileVersions(profile.caseId).map((item) => ({ id: item.id, savedAt: item.savedAt })));
    setNotice(`Saved claimant profile ${version.savedAt}. It stays on ${version.caseId}.`);
  }

  function persist() {
    if (!hypotheticals.length) return;
    const entry: SavedSet = {
      id: `hf-${Date.now()}`,
      savedAt: new Date().toISOString(),
      generatedAt: generatedAt || new Date().toISOString(),
      profile,
      hypotheticals,
      references: report?.references ?? savedReferences ?? staticFilterSources(),
    };
    saveSet(entry);
    const templates = JSON.parse(window.localStorage.getItem(TEMPLATE_KEY) || "{}");
    templates[profile.caseType] = hypotheticals;
    window.localStorage.setItem(TEMPLATE_KEY, JSON.stringify(templates));
    setSaved(loadSaved(profile.caseId));
    setNotice("Saved to this case and stored the wording as the template for this case type.");
  }

  function download() {
    const references = bibliography(report?.references ?? savedReferences ?? staticFilterSources());
    const lines = [
      `Case ${profile.caseId} ${profile.clientName}`,
      `Generated ${generatedAt || new Date().toISOString()}`,
      ...results.flatMap((result) => [
      result.label,
      result.wording,
      result.reason,
      `National economy: ${result.otherCount} occupations inside this hypothetical, ${result.nationalTotal.toLocaleString("en-US")} derived DOT-level jobs. Not a BLS-published DOT count. Inputs: live SOC OEWS, 2018 SOC crosswalk, workbook allocation. ${report?.dot.url ?? "https://www.dol.gov/agencies/oalj/PUBLIC/DOT/REFERENCES/DOTPARTS"}`,
      ...result.pastWork.flatMap((work) => [
        `Past work ${work.title}${work.dot ? ` DOT ${work.dot}` : ""}: ${work.national == null ? "derived DOT estimate not available" : `${work.national.toLocaleString("en-US")} derived DOT-level jobs`}`,
        work.generally,
        work.actually,
      ]),
      ...result.byExertion.map(
        (row) =>
          `${EXERTION_LABEL[row.exertion]}: ${row.tally.withinCount} inside (${row.tally.withinNational.toLocaleString("en-US")}), ${row.tally.count} in extract`,
      ),
      ...result.bySkill.map(
        (row) =>
          `${row.skill}: ${row.tally.withinCount} inside (${row.tally.withinNational.toLocaleString("en-US")})`,
      ),
      ...result.bySvp.map(
        (row) =>
          `SVP ${row.svp}: ${row.tally.withinCount} inside (${row.tally.withinNational.toLocaleString("en-US")})`,
      ),
      ...[...result.otherWork]
        .sort((a, b) => (b.national ?? 0) - (a.national ?? 0))
        .map(
          (job) =>
            `${job.withinHypothetical ? "inside" : "outside"}  ${job.title}  DOT ${job.dot}  SVP ${job.svp}  ${job.strength}  derived DOT-level ${job.national ?? "not available"} (not a BLS DOT count; DOT 1991 static; SCO 1993 static)`,
        ),
      "",
    ]),
      "References",
      formatReferences(references),
      comparisonText(compareHypotheticals(results.filter((result) => compareIds.includes(result.id))), dataYear ?? "latest published", generatedAt),
      ssaMode ? "SSA mode. DOT and SCO only. O*NET exertion, aptitude, and temperament are not used (EM-21065 REV 2)." : "",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${profile.caseId}-hypotheticals.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section id="hypo-filter" aria-label="Hypo Filter Generator" className="space-y-4">
      <div className="hidden print:block space-y-1">
        <h1 className="text-2xl">Hypothetical filter</h1>
        <p>Case {profile.caseId}. {profile.clientName}.</p>
        <p>Generated {generatedAt ? new Date(generatedAt).toLocaleString("en-US", { timeZone: "UTC" }) : "not yet generated"} UTC.</p>
      </div>
      <div className="saas-card space-y-4">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-2xl">Hypo Filter Generator</h2>
            <p className="text-sm text-ink/65 mt-1 max-w-3xl">
              Build the hypotheticals a judge or attorney would pose, then
              filter this case workbook of DOT occupations against them.
              DOT-level job numbers are derived estimates. BLS publishes OEWS by SOC,
              not by DOT code. The DOT (1991) and SCO (1993) are static. Live
              figures are OEWS, ORS, the Occupational Outlook Handbook, CES,
              and County Business Patterns.
            </p>
          </div>
            <button type="button" className="text-sm text-emerald-700 hover:underline" onClick={useDemoCase}>
            Load demo case VR-DEMO-0002
          </button>
            <a className="text-sm text-emerald-700 hover:underline" href={`/case/${profile.caseId}/research`}>Occupational research</a>
        </div>
        {notice ? <p className="text-sm text-emerald-800">{notice}</p> : null}

        <div className="no-print grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Field label="Case ID">
            <input
              value={profile.caseId}
              onChange={(e) => setProfile({ ...profile, caseId: e.target.value.trim() })}
              className={inputClass}
            />
          </Field>
          <Field label="Client">
            <input
              value={client?.name ?? profile.clientName}
              onChange={(e) => setProfile({ ...profile, clientName: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Case type">
            <select
              value={profile.caseType}
              onChange={(e) => setProfile({ ...profile, caseType: e.target.value as CaseType })}
              className={inputClass}
            >
              {Object.entries(CASE_TYPE_LABEL).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Age category">
            <select
              value={profile.ageCategory}
              onChange={(e) => setProfile({ ...profile, ageCategory: e.target.value as VocationalProfile["ageCategory"] })}
              className={inputClass}
            >
              {Object.entries(AGE_LABEL).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Education">
            <select
              value={profile.education}
              onChange={(e) => setProfile({ ...profile, education: e.target.value as VocationalProfile["education"] })}
              className={inputClass}
            >
              {Object.entries(EDUCATION_LABEL).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Transferable skills" wide>
            <input
              value={profile.transferableSkills}
              onChange={(e) => setProfile({ ...profile, transferableSkills: e.target.value })}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="no-print">
        <PastWorkEditor
          work={profile.pastWork}
          query={jobQuery}
          matches={matches}
          onQuery={setJobQuery}
          onChange={(pastWork) => setProfile({ ...profile, pastWork })}
        />

        <RfcEditor rfc={rfc} onChange={setRfc} />
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <p className="text-sm font-semibold">{ssaMode ? "SSA mode. DOT and SCO only. O*NET exertion, aptitude, and temperament are hidden." : "Litigation mode."}</p>
          <button type="button" className={`px-3 py-1 rounded-md border text-sm ${ssaMode ? "bg-ink text-white" : ""}`} onClick={() => setSsaMode(true)}>SSA mode</button>
          <button type="button" className={`px-3 py-1 rounded-md border text-sm ${ssaMode ? "" : "bg-ink text-white"}`} onClick={() => setSsaMode(false)}>Litigation mode</button>
          <label className="text-sm">OEWS / ORS year
            <select className="ml-2 border border-ink/15 rounded-md px-2 py-1" value={dataYear ?? ""} onChange={(event) => setDataYear(event.target.value || null)}>
              <option value="">Latest published</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
              <option value="2023">2023</option>
            </select>
          </label>
          <button type="button" className="border border-ink/20 px-4 py-2 rounded-md text-sm" onClick={saveClaimant}>Save claimant profile</button>
          <button type="button" className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm" onClick={generate}>
            Generate hypotheticals
          </button>
          <button type="button" className="border border-ink/20 px-4 py-2 rounded-md text-sm" onClick={persist} disabled={!hypotheticals.length}>
            Save to case
          </button>
          <button type="button" className="border border-ink/20 px-4 py-2 rounded-md text-sm" onClick={download} disabled={!results.length}>
            Export text
          </button>
          <button type="button" className="border border-ink/20 px-4 py-2 rounded-md text-sm" onClick={() => window.print()} disabled={!results.length}>
            Print / Save as PDF
          </button>
        </div>
      </div>

      {hypotheticals.map((item, index) => {
        const result = results[index];
        return (
          <article key={item.id} className="saas-card space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold">{item.label}</h3>
              <label className="no-print text-sm">
                <input
                  type="checkbox"
                  checked={compareIds.includes(item.id)}
                  onChange={(event) => {
                    setCompareIds((current) => {
                      if (!event.target.checked) return current.filter((id) => id !== item.id);
                      return current.length >= 4 ? current : [...current, item.id];
                    });
                  }}
                /> Compare
              </label>
              <button type="button" className="no-print text-sm underline" onClick={() => setHypotheticals([...hypotheticals, cloneHypothetical(item)])}>Clone</button>
              <label className="no-print text-sm">Exertion
                <select
                  className="ml-1 border border-ink/15 rounded-md px-2 py-1"
                  value={item.limits.exertion}
                  onChange={(event) => {
                    const next = hypotheticals.slice();
                    next[index] = { ...item, limits: { ...item.limits, exertion: event.target.value as typeof item.limits.exertion } };
                    setHypotheticals(next);
                  }}
                >
                  {EXERTION_ORDER.map((level) => <option key={level} value={level}>{EXERTION_LABEL[level]}</option>)}
                </select>
              </label>
            </div>
            <p className="hidden print:block whitespace-pre-wrap">{item.wording}</p>
            <textarea
              value={item.wording}
              rows={4}
              onChange={(e) => {
                const next = hypotheticals.slice();
                next[index] = { ...item, wording: e.target.value };
                setHypotheticals(next);
              }}
              className={`${inputClass} w-full print:hidden`}
            />
            {result ? <ResultView result={result} profile={profile} /> : null}
          </article>
        );
      })}

      <HypoComparison
        columns={compareHypotheticals(results.filter((result) => compareIds.includes(result.id)))}
        yearLabel={dataYear ?? "latest published"}
        retrievedAt={generatedAt}
        ssaMode={ssaMode}
      />

      <LocalLaborMarket
        profile={profile}
        onLocation={(location) => setProfile({ ...profile, location })}
        onReport={(next) => {
          setReport(next);
          if (next?.retrievedAt) setGeneratedAt(next.retrievedAt);
        }}
        results={results}
        dataYear={dataYear}
        ssaMode={ssaMode}
      />

      {versions.length > 0 && (
        <div className="saas-card">
          <h3 className="font-semibold">Claimant profile versions</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {versions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="text-emerald-700 hover:underline"
                  onClick={() => {
                    const match = loadProfileVersions(profile.caseId).find((version) => version.id === item.id);
                    if (!match) return;
                    setProfile(match.profile);
                    setRfc(match.rfc);
                    setSsaMode(match.profile.caseType === "ssa-disability");
                  }}
                >
                  {new Date(item.savedAt).toLocaleString()} · {item.id}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {saved.length > 0 && (
        <div className="saas-card">
          <h3 className="font-semibold">Saved on this case</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {saved.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="text-emerald-700 hover:underline"
                  onClick={() => {
                    setProfile({ ...demoProfile(), ...item.profile, location: item.profile.location ?? demoProfile().location });
                    setHypotheticals(item.hypotheticals);
                    setSavedReferences(item.references ?? null);
                    setGeneratedAt(item.generatedAt ?? item.savedAt);
                  }}
                >
                  {new Date(item.savedAt).toLocaleString()} · {item.hypotheticals.length} hypotheticals
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function readTemplate(caseType: string): Hypothetical[] | null {
  try {
    const all = JSON.parse(window.localStorage.getItem(TEMPLATE_KEY) || "{}");
    return Array.isArray(all[caseType]) ? all[caseType] : null;
  } catch {
    return null;
  }
}

function PastWorkEditor({
  work,
  query,
  matches,
  onQuery,
  onChange,
}: {
  work: PastWork[];
  query: string;
  matches: ReturnType<typeof searchJobs>;
  onQuery: (value: string) => void;
  onChange: (work: PastWork[]) => void;
}) {
  function update(id: string, patch: Partial<PastWork>) {
    onChange(work.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">Past relevant work</h3>
        <div className="flex gap-2">
          <button type="button" className="text-sm text-emerald-700" onClick={() => onChange([...work, blankWork()])}>
            Add civilian job
          </button>
          <button
            type="button"
            className="text-sm text-emerald-700"
            onClick={() =>
              onChange([
                ...work,
                {
                  ...blankWork(),
                  military: true,
                  branch: MILITARY_TASK_EXAMPLE.branch,
                  title: MILITARY_TASK_EXAMPLE.title,
                  skill: "semi-skilled",
                  svp: 4,
                  exertionGenerally: "heavy",
                  exertionActually: "heavy",
                  tasks: MILITARY_TASK_EXAMPLE.tasks,
                  acquiredSkills: MILITARY_TASK_EXAMPLE.acquiredSkills,
                },
              ])
            }
          >
            Add military example
          </button>
        </div>
      </div>
      <Field label="Find a DOT title in the workbook">
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Cashier or 211.462-010" className={inputClass} />
      </Field>
      {matches.length > 0 && (
        <p className="text-xs text-ink/60">
          {matches.map((job) => `${job.title} (${job.dot})`).join(" · ")}
        </p>
      )}
      {work.map((item) => (
        <div key={item.id} className="border border-ink/10 rounded-md p-3 grid sm:grid-cols-2 gap-3 bg-white">
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={item.military}
              onChange={(e) => update(item.id, { military: e.target.checked })}
            />
            Military past work (classify from tasks and skills, not the title alone)
          </label>
          {item.military && (
            <Field label="Branch">
              <input value={item.branch} onChange={(e) => update(item.id, { branch: e.target.value })} className={inputClass} />
            </Field>
          )}
          <Field label="Title or MOS">
            <input value={item.title} onChange={(e) => update(item.id, { title: e.target.value })} className={inputClass} />
          </Field>
          <Field label="DOT code">
            <input value={item.dot} onChange={(e) => update(item.id, { dot: e.target.value.trim() })} className={inputClass} />
          </Field>
          <Field label="SVP">
            <input
              type="number"
              min={1}
              max={9}
              value={item.svp}
              onChange={(e) => {
                const svp = Number(e.target.value) || 1;
                update(item.id, { svp, skill: skillFromSvp(svp) });
              }}
              className={inputClass}
            />
          </Field>
          <Field label="As generally performed">
            <ExertionSelect value={item.exertionGenerally} onChange={(exertionGenerally) => update(item.id, { exertionGenerally })} />
          </Field>
          <Field label="As actually performed">
            <ExertionSelect value={item.exertionActually} onChange={(exertionActually) => update(item.id, { exertionActually })} />
          </Field>
          <Field label="Tasks" wide>
            <textarea value={item.tasks} rows={2} onChange={(e) => update(item.id, { tasks: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Acquired skills" wide>
            <textarea value={item.acquiredSkills} rows={2} onChange={(e) => update(item.id, { acquiredSkills: e.target.value })} className={inputClass} />
          </Field>
          <p className="text-xs text-ink/55 sm:col-span-2">Skill level: {item.skill}</p>
        </div>
      ))}
    </div>
  );
}

function RfcEditor({ rfc, onChange }: { rfc: RfcLimits; onChange: (rfc: RfcLimits) => void }) {
  function set<K extends keyof RfcLimits>(key: K, value: RfcLimits[K]) {
    onChange({ ...rfc, [key]: value });
  }
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Residual functional capacity</h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Field label="Exertional ceiling">
          <ExertionSelect value={rfc.exertion} onChange={(exertion) => set("exertion", exertion)} />
        </Field>
        <FreqField label="Climb" value={rfc.climb} onChange={(climb) => set("climb", climb)} />
        <FreqField label="Balance" value={rfc.balance} onChange={(balance) => set("balance", balance)} />
        <FreqField label="Stoop" value={rfc.stoop} onChange={(stoop) => set("stoop", stoop)} />
        <FreqField label="Kneel" value={rfc.kneel} onChange={(kneel) => set("kneel", kneel)} />
        <FreqField label="Crouch" value={rfc.crouch} onChange={(crouch) => set("crouch", crouch)} />
        <FreqField label="Crawl" value={rfc.crawl} onChange={(crawl) => set("crawl", crawl)} />
        <FreqField label="Reach" value={rfc.reach} onChange={(reach) => set("reach", reach)} />
        <FreqField label="Handle" value={rfc.handle} onChange={(handle) => set("handle", handle)} />
        <FreqField label="Finger" value={rfc.finger} onChange={(finger) => set("finger", finger)} />
        <FreqField label="Feel" value={rfc.feel} onChange={(feel) => set("feel", feel)} />
        <Field label="Off task %">
          <input type="number" min={0} max={100} value={rfc.offTaskPercent} onChange={(e) => set("offTaskPercent", Number(e.target.value) || 0)} className={inputClass} />
        </Field>
        <Field label="Absences per month">
          <input type="number" min={0} max={31} value={rfc.absencesPerMonth} onChange={(e) => set("absencesPerMonth", Number(e.target.value) || 0)} className={inputClass} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <Check label="Simple routine tasks" checked={rfc.simpleRoutine} onChange={(simpleRoutine) => set("simpleRoutine", simpleRoutine)} />
        <Check label="No heights" checked={rfc.heights} onChange={(heights) => set("heights", heights)} />
        <Check label="No moving machinery" checked={rfc.movingMachinery} onChange={(movingMachinery) => set("movingMachinery", movingMachinery)} />
        <Check label="No loud noise" checked={rfc.noise} onChange={(noise) => set("noise", noise)} />
        <Check label="No pulmonary irritants" checked={rfc.pulmonaryIrritants} onChange={(pulmonaryIrritants) => set("pulmonaryIrritants", pulmonaryIrritants)} />
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <ContactField label="Public contact" value={rfc.contactPublic} onChange={(contactPublic) => set("contactPublic", contactPublic)} />
        <ContactField label="Coworker contact" value={rfc.contactCoworkers} onChange={(contactCoworkers) => set("contactCoworkers", contactCoworkers)} />
        <ContactField label="Supervisor contact" value={rfc.contactSupervisors} onChange={(contactSupervisors) => set("contactSupervisors", contactSupervisors)} />
        <Field label="Visual limits">
          <input value={rfc.visual} onChange={(e) => set("visual", e.target.value)} className={inputClass} />
        </Field>
        <Field label="Communicative limits" wide>
          <input value={rfc.communicative} onChange={(e) => set("communicative", e.target.value)} className={inputClass} />
        </Field>
      </div>
      <p className="text-xs text-ink/55">
        Contact, visual, communicative, and environmental limits are written
        into the hypothetical. This workbook extract filters exertional,
        postural, and manipulative demands. Off-task above 10% for unskilled
        work, or above 5% for skilled work, and more than one absence a month,
        preclude competitive work.
      </p>
    </div>
  );
}

function ResultView({ result, profile }: { result: ReturnType<typeof filterHypothetical>; profile: VocationalProfile }) {
  const [exertion, setExertion] = useState<"all" | Exertion>("all");
  const [skill, setSkill] = useState<"all" | SkillLevel>("all");
  const [svp, setSvp] = useState<"all" | number>("all");
  const [sortBy, setSortBy] = useState<"national" | "title">("national");
  const transfer = transferableOccupations(profile.pastWork);
  const shown = result.otherWork.filter((job) => {
    if (exertion !== "all" && job.strength !== exertion) return false;
    if (skill !== "all" && skillFromSvp(job.svp) !== skill) return false;
    if (svp !== "all" && job.svp !== svp) return false;
    return true;
  });
  const ordered = [...shown].sort((a, b) =>
    sortBy === "title" ? a.title.localeCompare(b.title) : (b.national ?? -1) - (a.national ?? -1),
  );
  const shownInside = shown.filter((job) => job.withinHypothetical);
  const shownNational = shownInside.reduce((sum, job) => sum + (job.national ?? 0), 0);
  const transferNational = transfer.jobs.reduce((sum, job) => sum + (job.national ?? 0), 0);
  return (
    <div className="space-y-3 text-sm">
      <p className={result.precludedAll ? "text-amber-800" : "text-ink/80"}>{result.reason}</p>
      <div className="border border-ink/10 rounded-md p-3 space-y-1">
        <p className="font-semibold">National economy</p>
        <p>
          Significant numbers in the national economy: {result.otherCount.toLocaleString("en-US")} occupations and {result.nationalTotal.toLocaleString("en-US")} jobs inside this hypothetical.
          Derived DOT-level estimate from the existing workbook method. This total is other work the person can do. It is not a BLS-published DOT count, and it is not a state or metro count. Past work is not added to it.
        </p>
        <ul>
          {result.pastWork.map((work) => (
            <li key={work.id}>
              Past work {work.title}{work.dot ? `, DOT ${work.dot}` : ""}: {work.national == null ? "derived DOT estimate not available" : `${work.national.toLocaleString("en-US")} derived DOT-level jobs`}. {work.generally} {work.actually}
            </li>
          ))}
          <li>
            Transferable skills: {transfer.jobs.length === 0
              ? transfer.note
              : `${transfer.jobs.length} occupations, ${transferNational.toLocaleString("en-US")} derived DOT-level jobs. ${transfer.note}`}
          </li>
        </ul>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <caption className="text-left font-semibold text-sm mb-1">Every exertional level</caption>
          <thead>
            <tr className="border-b border-ink/15">
              <th className="py-1 pr-3">Level</th>
              <th className="py-1 pr-3">Inside hypothetical</th>
              <th className="py-1 pr-3">National, inside</th>
              <th className="py-1 pr-3">In workbook extract</th>
              <th className="py-1">National, extract</th>
            </tr>
          </thead>
          <tbody>
            {result.byExertion.map((row) => (
              <tr key={row.exertion} className="border-b border-ink/5">
                <td className="py-1 pr-3 capitalize">{EXERTION_LABEL[row.exertion]}</td>
                <td className="py-1 pr-3">{row.tally.withinCount}</td>
                <td className="py-1 pr-3">{row.tally.withinNational.toLocaleString("en-US")}</td>
                <td className="py-1 pr-3">{row.tally.count}</td>
                <td className="py-1">{row.tally.national.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <LevelTable
          caption="Skill level"
          rows={result.bySkill.map((row) => ({ key: row.skill, label: row.skill, tally: row.tally }))}
        />
        <LevelTable
          caption="SVP 1–9"
          rows={result.bySvp.map((row) => ({ key: String(row.svp), label: `SVP ${row.svp}`, tally: row.tally }))}
        />
      </div>
      <div className="no-print flex flex-wrap gap-2 items-end">
        <Field label="Group or filter by exertion">
          <select value={exertion} onChange={(e) => setExertion(e.target.value as "all" | Exertion)} className={inputClass}>
            <option value="all">All exertional levels</option>
            {EXERTION_ORDER.map((id) => (
              <option key={id} value={id}>{EXERTION_LABEL[id]}</option>
            ))}
          </select>
        </Field>
        <Field label="Skill">
          <select value={skill} onChange={(e) => setSkill(e.target.value as "all" | SkillLevel)} className={inputClass}>
            <option value="all">All skill levels</option>
            {SKILL_ORDER.map((id) => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
        </Field>
        <Field label="Sort">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "national" | "title")} className={inputClass}>
            <option value="national">National job count</option>
            <option value="title">Title</option>
          </select>
        </Field>
        <Field label="SVP">
          <select
            value={String(svp)}
            onChange={(e) => setSvp(e.target.value === "all" ? "all" : Number(e.target.value))}
            className={inputClass}
          >
            <option value="all">All SVP levels</option>
            {SVP_LEVELS.map((level) => (
              <option key={level} value={level}>SVP {level}</option>
            ))}
          </select>
        </Field>
      </div>
      <p>
        Showing {ordered.length} occupations
        {exertion === "all" && skill === "all" && svp === "all" ? " across every level" : ""}, sorted by {sortBy === "national" ? "national job count" : "title"}.
        {" "}Inside this view: {shownInside.length}, {shownNational.toLocaleString("en-US")} derived DOT-level jobs.
        {" "}Full hypothetical: {result.otherCount} occupations, {result.nationalTotal.toLocaleString("en-US")} national jobs.
      </p>
      <ul className="space-y-1 max-h-80 overflow-auto print:max-h-none print:overflow-visible">
        {ordered.map((job) => (
          <li key={job.dot}>
            <span className={job.withinHypothetical ? "text-emerald-800" : "text-ink/45"}>
              {job.withinHypothetical ? "Inside" : "Outside"} · {job.title} · DOT {job.dot} · SVP {job.svp} ({skillFromSvp(job.svp)}) · {EXERTION_LABEL[job.strength]} ·{" "}
              {job.national == null ? "derived DOT estimate not available" : `${job.national.toLocaleString("en-US")} derived DOT-level jobs`}
              {EXPLAIN_BEFORE_CITING.has(job.dot) ? " · explain how this work is performed today before citing it" : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LevelTable({
  caption,
  rows,
}: {
  caption: string;
  rows: { key: string; label: string; tally: { withinCount: number; withinNational: number; count: number } }[];
}) {
  return (
    <table className="w-full text-left text-xs border-collapse">
      <caption className="text-left font-semibold text-sm mb-1">{caption}</caption>
      <thead>
        <tr className="border-b border-ink/15">
          <th className="py-1 pr-3">Level</th>
          <th className="py-1 pr-3">Inside</th>
          <th className="py-1">National, inside</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-b border-ink/5">
            <td className="py-1 pr-3">{row.label}</td>
            <td className="py-1 pr-3">{row.tally.withinCount}</td>
            <td className="py-1">{row.tally.withinNational.toLocaleString("en-US")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ExertionSelect({ value, onChange }: { value: Exertion; onChange: (value: Exertion) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as Exertion)} className={inputClass}>
      {EXERTIONS.map((id) => (
        <option key={id} value={id}>{EXERTION_LABEL[id]}</option>
      ))}
    </select>
  );
}

function FreqField({ label, value, onChange }: { label: string; value: Freq; onChange: (value: Freq) => void }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value as Freq)} className={inputClass}>
        {FREQS.map((id) => (
          <option key={id} value={id}>{FREQ_LABEL[id]}</option>
        ))}
      </select>
    </Field>
  );
}

function ContactField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "none" | "occasional" | "frequent";
  onChange: (value: "none" | "occasional" | "frequent") => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value as "none" | "occasional" | "frequent")} className={inputClass}>
        <option value="none">None</option>
        <option value="occasional">Occasional</option>
        <option value="frequent">Frequent</option>
      </select>
    </Field>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? "block sm:col-span-2" : "block"}>
      <span className="block text-[10px] uppercase tracking-wider text-ink/55 mb-1">{label}</span>
      {children}
    </label>
  );
}

const inputClass = "w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm";

function HypoComparison({ columns, yearLabel, retrievedAt, ssaMode }: { columns: CompareColumn[]; yearLabel: string; retrievedAt: string; ssaMode: boolean }) {
  if (columns.length < 2) return <p className="text-sm">Select 2 to 4 hypotheticals to compare them side by side.</p>;
  return (
    <section id="hypo-comparison" className="saas-card space-y-3 overflow-x-auto">
      <h3 className="font-semibold">Hypothetical comparison</h3>
      <p className="text-sm">Data year {yearLabel}. Pull {retrievedAt || "not yet retrieved"}. {ssaMode ? "SSA mode uses DOT and SCO only." : "Litigation mode."} Jobs that drop are those inside the previous column and outside this one.</p>
      <table className="text-sm w-full">
        <thead>
          <tr>{columns.map((column) => <th key={column.id} className="text-left align-top p-2">{column.label}</th>)}</tr>
        </thead>
        <tbody>
          <tr>
            {columns.map((column) => (
              <td key={column.id} className="align-top p-2">
                <p>{column.remainingCount} remain. {column.droppedCount} dropped from the previous hypothetical.</p>
                <ul>
                  {column.remaining.map((job) => <li key={job.dot}>{job.title} · DOT {job.dot} · {job.exertion} · SVP {job.svp}</li>)}
                </ul>
                {column.dropped.length ? <p className="mt-2">Dropped</p> : null}
                <ul>
                  {column.dropped.map((job) => <li key={job.dot}>{job.title} · DOT {job.dot} · {job.exertion} · SVP {job.svp}</li>)}
                </ul>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  );
}
