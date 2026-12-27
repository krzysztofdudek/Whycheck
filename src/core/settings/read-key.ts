import { Stopped } from '../report/fault.ts';

export function wrong(why: string, next: string): Stopped {
  return new Stopped({ kind: 'settings', where: 'config.yaml', why, next });
}

export function record(value: unknown, key: string): Record<string, string> {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value) || Object.values(value).some((one) => typeof one !== 'string')) {
    throw wrong(`${key} holds something other than names and texts`, `write ${key} as whycheck docs files shows it`);
  }
  return value as Record<string, string>;
}

export function onlyKeys(given: Readonly<Record<string, unknown>>, known: readonly string[], where: string): void {
  const odd = Object.keys(given).find((key) => !known.includes(key));
  if (odd !== undefined) throw wrong(`${where} has no "${odd}"`, `use ${known.join(', ')}`);
}
