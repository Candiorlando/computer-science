import areaFile from "../data/cbsa-counties.json";

const counties = areaFile.counties as Record<string, { cbsa: string; title: string; metro: boolean; state: string; county: string }>;
const stateNames = areaFile.states as Record<string, string>;

export function stateName(fips: string): string {
  return stateNames[fips] ?? fips;
}

export function countyArea(stateFips: string, countyFips3: string) {
  const key = stateFips.padStart(2, "0") + countyFips3.padStart(3, "0");
  return counties[key] ?? null;
}
