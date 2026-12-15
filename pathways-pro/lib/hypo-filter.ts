// Screening aid for a vocational hypothetical. It filters the demo O*NET
// slice already in this app. Strength labels are screening categories for
// that slice. They are not DOT ratings, job numbers, or wage opinions.

import { occupations, type Occupation } from "./onet-data";

export type Strength = "sedentary" | "light" | "medium" | "heavy";
export type SkillCeiling = "unskilled" | "semiskilled" | "skilled";

const STRENGTH_RANK: Record<Strength, number> = {
  sedentary: 1,
  light: 2,
  medium: 3,
  heavy: 4,
};

/** Screening strength for the demo occupation slice, keyed by O*NET-SOC. */
const SCREENING_STRENGTH: Record<string, Strength> = {
  "47-2031.00": "medium",
  "47-2111.00": "medium",
  "47-2152.02": "medium",
  "49-3023.00": "medium",
  "53-3032.00": "medium",
  "49-9071.00": "medium",
  "45-2092.00": "medium",
  "49-9021.01": "medium",
  "51-4121.06": "medium",
  "33-2011.00": "heavy",
  "15-1252.00": "sedentary",
  "15-1232.00": "light",
  "15-1244.00": "sedentary",
  "29-1141.00": "medium",
  "19-4031.00": "light",
  "29-2052.00": "light",
  "13-2011.00": "sedentary",
  "19-3033.00": "sedentary",
  "29-1228.00": "light",
  "27-1024.00": "sedentary",
  "27-3043.05": "sedentary",
  "27-2042.00": "light",
  "27-1014.00": "sedentary",
  "39-5012.00": "light",
  "35-1011.00": "medium",
  "25-2021.00": "light",
  "21-1093.00": "light",
  "31-1131.00": "medium",
  "29-2061.00": "medium",
  "21-1014.00": "sedentary",
  "21-1015.00": "sedentary",
  "39-9011.00": "light",
  "31-9092.00": "light",
  "21-2011.00": "light",
  "41-2031.00": "light",
  "11-9051.00": "light",
  "41-9022.00": "light",
  "11-3031.00": "sedentary",
  "13-1161.00": "sedentary",
  "33-3051.00": "medium",
  "13-1071.00": "sedentary",
  "11-1011.00": "sedentary",
  "43-3031.00": "sedentary",
  "43-4051.00": "sedentary",
  "43-6014.00": "sedentary",
  "43-9021.00": "sedentary",
  "13-2082.00": "sedentary",
  "53-3033.00": "medium",
  "43-5071.00": "medium",
  "29-2041.00": "medium",
  "21-1018.00": "sedentary",
  "31-2021.00": "medium",
  "49-3031.00": "medium",
  "11-9111.00": "sedentary",
  "15-1212.00": "sedentary",
};

export type HypoLimits = {
  name: string;
  strengthCeiling: Strength;
  skillCeiling: SkillCeiling;
  sitStand: boolean;
  offTaskPrecludes: boolean;
};

export type HypoOccupation = {
  socCode: string;
  title: string;
  jobZone: Occupation["jobZone"];
  strength: Strength;
};

export type HypoFilterResult = {
  name: string;
  precluded: boolean;
  kept: HypoOccupation[];
  dropped: HypoOccupation[];
  note: string;
};

const SKILL_MAX_ZONE: Record<SkillCeiling, number> = {
  unskilled: 2,
  semiskilled: 3,
  skilled: 5,
};

export function screeningStrength(socCode: string): Strength | null {
  return SCREENING_STRENGTH[socCode] ?? null;
}

export function filterHypothetical(
  limits: HypoLimits,
  source: Occupation[] = occupations,
): HypoFilterResult {
  const labeled: HypoOccupation[] = [];
  for (const occ of source) {
    const strength = screeningStrength(occ.socCode);
    if (!strength) continue;
    labeled.push({
      socCode: occ.socCode,
      title: occ.title,
      jobZone: occ.jobZone,
      strength,
    });
  }

  if (limits.offTaskPrecludes) {
    return {
      name: limits.name.trim() || "Hypothetical",
      precluded: true,
      kept: [],
      dropped: labeled,
      note: "This hypothetical includes off-task time or absences above the demo competitive screen, so no occupation on the demo list remains. This is not a hearing opinion and it does not supply a job number.",
    };
  }

  const ceiling = STRENGTH_RANK[limits.strengthCeiling];
  const maxZone = SKILL_MAX_ZONE[limits.skillCeiling];
  const kept: HypoOccupation[] = [];
  const dropped: HypoOccupation[] = [];
  for (const occ of labeled) {
    const strengthOk = STRENGTH_RANK[occ.strength] <= ceiling;
    const skillOk = occ.jobZone <= maxZone;
    const sitOk =
      !limits.sitStand || STRENGTH_RANK[occ.strength] <= STRENGTH_RANK.light;
    if (strengthOk && skillOk && sitOk) kept.push(occ);
    else dropped.push(occ);
  }

  return {
    name: limits.name.trim() || "Hypothetical",
    precluded: false,
    kept,
    dropped,
    note: "Screening labels on the demo occupation slice. Not a DOT rating, not a wage, and not a count of jobs in the economy.",
  };
}
