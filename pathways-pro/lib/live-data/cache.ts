const DAY_MS = 24 * 60 * 60 * 1000;

type Entry = { storedAt: number; retrievedAt: string; value: unknown };

const memory = new Map<string, Entry>();

export function clearLiveCache() {
  memory.clear();
}

export async function withCache<T>(
  key: string,
  refresh: boolean,
  now: number,
  load: () => Promise<T>,
): Promise<{ value: T; cached: boolean; retrievedAt: string }> {
  if (!refresh) {
    const hit = memory.get(key);
    if (hit && now - hit.storedAt < DAY_MS) {
      return { value: hit.value as T, cached: true, retrievedAt: hit.retrievedAt };
    }
  }
  const value = await load();
  const retrievedAt = new Date(now).toISOString();
  memory.set(key, { storedAt: now, retrievedAt, value });
  return { value, cached: false, retrievedAt };
}
