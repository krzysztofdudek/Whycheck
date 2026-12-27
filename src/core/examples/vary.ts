import type { Call } from './example.ts';
import { callKey, shown } from './example.ts';
import { placeText } from '../places/place.ts';

const MOST = 1500;
const MOST_SEEN = 5;
const MINUTE = 60_000;

type Path = readonly (string | number)[];

function scalars(value: unknown, path: Path): { path: Path; value: unknown }[] {
  const here = [{ path, value }];
  if (Array.isArray(value)) return [...here, ...value.flatMap((one, index) => scalars(one, [...path, index]))];
  if (typeof value !== 'object' || value === null) return here;
  return Object.entries(value).flatMap(([key, one]) => scalars(one, [...path, key]));
}

function put(value: unknown, [first, ...rest]: Path, to: unknown): unknown {
  if (first === undefined) return to;
  if (Array.isArray(value)) return value.map((one, index) => (index === first ? put(one, rest, to) : one));
  return { ...(value as Record<string, unknown>), [first]: put((value as Record<string, unknown>)[first], rest, to) };
}

// The nearest values on both sides of a number, a day or a moment, and the other one of true and false.
function besides(value: unknown): unknown[] {
  if (typeof value === 'boolean') return [!value];
  if (typeof value === 'number') return [value - 1, value + 1];
  if (typeof value !== 'string') return Array.isArray(value) && value.length > 0 ? [[]] : [];
  const day = /^\d{4}-\d\d-\d\d$/.test(value);
  if (!day && !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/.test(value)) return [];
  const at = Date.parse(day ? value : `${value}Z`);
  const step = day ? 24 * 60 * MINUTE : MINUTE;
  return Number.isNaN(at) ? [] : [at - step, at + step].map((one) => new Date(one).toISOString().slice(0, value.length));
}

// Where a value stands, whatever its number in a list.
function spot({ at }: Call, path: Path): string {
  return `${placeText(at)} ${path.map((one, index) => (index > 0 && typeof one === 'number' ? '*' : one)).join('.')}`;
}

// The known calls, each changed in one value: to one just beside it, or to one that another call has in the same spot. No chance is in it.
export function variations(calls: readonly Call[]): Call[] {
  const seen = new Map<string, Map<string, unknown>>();
  const all = calls.map((call) => ({ call, values: scalars(call.args, []).filter(({ path }) => path.length > 0) }));
  for (const { call, values } of all) {
    for (const { path, value } of values) {
      const own = seen.get(spot(call, path)) ?? new Map<string, unknown>();
      // One more than are taken, because a value is not put in its own place.
      if (own.size <= MOST_SEEN) own.set(shown(value), value);
      seen.set(spot(call, path), own);
    }
  }
  const known = new Set(calls.map(callKey));
  const others = ({ call, values }: (typeof all)[number]): Call[] => values.flatMap(({ path, value }) => [...besides(value), ...[...(seen.get(spot(call, path)) ?? [])].filter(([key]) => key !== shown(value)).slice(0, MOST_SEEN).map(([, other]) => other)].map((other) => ({ at: call.at, args: put(call.args, path, other) as unknown[] })));
  const made = new Map(all.flatMap(others).map((one) => [callKey(one), one] as const).filter(([key]) => !known.has(key)));
  const every = Math.max(1, Math.ceil(made.size / MOST));
  return [...made.values()].filter((_, index) => index % every === 0);
}
