"use client";

import { useState } from "react";
import {
  filterHypothetical,
  type SkillCeiling,
  type Strength,
} from "@/lib/hypo-filter";

const STRENGTHS: { id: Strength; label: string }[] = [
  { id: "sedentary", label: "Sedentary" },
  { id: "light", label: "Light" },
  { id: "medium", label: "Medium" },
  { id: "heavy", label: "Heavy" },
];

const SKILLS: { id: SkillCeiling; label: string }[] = [
  { id: "unskilled", label: "Unskilled (job zone 1–2)" },
  { id: "semiskilled", label: "Semiskilled (job zone 1–3)" },
  { id: "skilled", label: "Skilled (any job zone on the demo list)" },
];

export function HypoFilterGenerator() {
  const [name, setName] = useState("Sedentary, unskilled");
  const [strengthCeiling, setStrengthCeiling] = useState<Strength>("sedentary");
  const [skillCeiling, setSkillCeiling] = useState<SkillCeiling>("unskilled");
  const [sitStand, setSitStand] = useState(false);
  const [offTaskPrecludes, setOffTaskPrecludes] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof filterHypothetical> | null>(
    null,
  );

  function run(event: React.FormEvent) {
    event.preventDefault();
    setResult(
      filterHypothetical({
        name,
        strengthCeiling,
        skillCeiling,
        sitStand,
        offTaskPrecludes,
      }),
    );
  }

  return (
    <section id="hypo-filter" aria-label="Hypo Filter Generator" className="saas-card space-y-4">
      <div>
        <h2 className="text-2xl">Hypo Filter Generator</h2>
        <p className="text-sm text-ink/65 mt-1 max-w-3xl">
          Pose one hypothetical and see which occupations on the demo list
          stay inside it. The filter changes only the limits you set. It does
          not create a job number or a wage.
        </p>
      </div>
      <form onSubmit={run} className="grid sm:grid-cols-2 gap-4">
        <label className="block sm:col-span-2">
          <span className="block text-[10px] uppercase tracking-wider text-ink/55 mb-1">
            Hypothetical name
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="block text-[10px] uppercase tracking-wider text-ink/55 mb-1">
            Strength ceiling
          </span>
          <select
            value={strengthCeiling}
            onChange={(e) => setStrengthCeiling(e.target.value as Strength)}
            className="w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm"
          >
            {STRENGTHS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[10px] uppercase tracking-wider text-ink/55 mb-1">
            Skill ceiling
          </span>
          <select
            value={skillCeiling}
            onChange={(e) => setSkillCeiling(e.target.value as SkillCeiling)}
            className="w-full bg-white border border-ink/15 rounded-md px-3 py-2 text-sm"
          >
            {SKILLS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={sitStand}
            onChange={(e) => setSitStand(e.target.checked)}
            className="accent-emerald-600"
          />
          Sit/stand option (sedentary or light only)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={offTaskPrecludes}
            onChange={(e) => setOffTaskPrecludes(e.target.checked)}
            className="accent-emerald-600"
          />
          Off-task or absences above the demo competitive screen
        </label>
        <div>
          <button
            type="submit"
            className="grad-tealblue text-white font-semibold px-4 py-2 rounded-md text-sm"
          >
            Generate filter
          </button>
        </div>
      </form>
      {result && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">{result.name}</p>
          <p className="text-sm text-ink/70">{result.note}</p>
          <p className="text-sm">
            {result.kept.length} remain on the demo list. {result.dropped.length}{" "}
            drop out.
          </p>
          <div className="grid md:grid-cols-2 gap-3">
            <OccList title="Remain" items={result.kept} />
            <OccList title="Drop out" items={result.dropped} />
          </div>
        </div>
      )}
    </section>
  );
}

function OccList({
  title,
  items,
}: {
  title: string;
  items: { socCode: string; title: string; strength: string; jobZone: number }[];
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold mb-1">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-ink/55 italic">None.</p>
      ) : (
        <ul role="list" className="space-y-1 text-sm">
          {items.map((item) => (
            <li key={item.socCode}>
              {item.title}{" "}
              <span className="text-ink/55">
                ({item.socCode}, {item.strength}, zone {item.jobZone})
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
