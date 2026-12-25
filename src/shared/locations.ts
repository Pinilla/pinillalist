export interface HomeLocation {
  key: string;
  label: string;
}

export const NO_LOCATION_LABEL = "Other";

export function locationLabel(locations: HomeLocation[], key: string | null): string {
  return locations.find((l) => l.key === key)?.label ?? NO_LOCATION_LABEL;
}

export function locationRank(locations: HomeLocation[], key: string | null): number {
  const i = locations.findIndex((l) => l.key === key);
  return i === -1 ? locations.length : i;
}

export function movedBy(keys: string[], key: string, steps: number): string[] {
  const from = keys.indexOf(key);
  const to = from + steps;
  if (from === -1 || to < 0 || to >= keys.length) {
    return keys;
  }
  const rest = keys.filter((k) => k !== key);
  return [...rest.slice(0, to), key, ...rest.slice(to)];
}
