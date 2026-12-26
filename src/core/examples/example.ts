import type { Place } from '../places/place.ts';
import { parsePlace, placeText } from '../places/place.ts';
import { Stopped } from '../report/fault.ts';

export type Result = { gives: unknown } | { throws: string };

export interface Call {
  at: Place;
  args: readonly unknown[];
}

export interface Example extends Call {
  area: string;
  of: string;
  // The hash of the sentence the call was made for. The call is kept while that text stands.
  said: string;
  graph: string;
  result: Result;
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, inner]) => [key, sorted(inner)]));
}

export function shown(value: unknown): string {
  return JSON.stringify(sorted(value)) ?? 'undefined';
}

// What a call threw is compared by the fact alone: the graph seldom says the words of a message.
export function resultText(result: Result): string {
  return 'gives' in result ? shown(result.gives) : 'throws';
}

export function callText({ at, args }: Call): string {
  return `${at.name ?? at.file}(${args.map(shown).join(', ')})`;
}

export function callKey({ at, args }: Call): string {
  return `${placeText(at)} ${shown(args)}`;
}

// A call on which no two builds agree. It is no example, and it waits until its sentence is exact.
export interface Unsettled extends Call {
  area: string;
  of: string;
  said: string;
  graph: string;
}

export function readExamples(area: string, text: string): (Example | (Unsettled & { result: null }))[] {
  return text.split('\n').filter((line) => line.trim() !== '').map((line, index) => {
    try {
      const { of, said, graph, at, args, ...rest } = JSON.parse(line) as { of: string; said: string; graph: string; at: string; args: unknown[] } & (Result | { unsettled: true });
      const call = { area, of, said, graph, at: parsePlace(at), args };
      return 'unsettled' in rest ? { ...call, result: null } : { ...call, result: 'throws' in rest ? { throws: rest.throws } : { gives: rest.gives } };
    } catch (error) {
      throw new Stopped({ kind: 'examples', where: `${area}.jsonl`, why: `line ${index + 1}: ${String(error)}`, next: `whycheck examples ${area}` });
    }
  });
}

export function examplesText(examples: readonly (Example | (Unsettled & { result: null }))[]): string {
  return examples.map(({ of, said, graph, at, args, result }) => `${JSON.stringify({ of, said, graph, at: placeText(at), args, ...(result ?? { unsettled: true }) })}\n`).join('');
}
