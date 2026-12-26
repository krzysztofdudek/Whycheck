import type { Example, Result } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import type { Place } from '../core/places/place.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { inputsPrompt } from '../core/prompts/build.ts';
import { Stopped } from '../core/report/fault.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from './open-world.ts';
import { keepProven, runBuilds } from './builds.ts';

const BUILDS = 3;
const AT_ONCE = 6;

export interface Made {
  examples: Example[];
  twoReadings: { of: string; call: string; results: string[] }[];
  noExample: { of: string; call: string }[];
  calls: number;
}

interface Wanted {
  of: string;
  said: string;
  at: Place;
  args: readonly unknown[];
}

export function placeIn(area: Area, name: string): Place | null {
  return area.own.flatMap(({ at }) => at).find((place) => place.name === name) ?? null;
}

// The result that at least two builds give, or null.
export function settle(results: readonly (Result | null)[]): Result | null {
  const texts = results.map((one) => (one === null ? null : resultText(one)));
  return results.find((_, index) => texts[index] !== null && texts.indexOf(texts[index] ?? null) !== index) ?? null;
}

function textOf(result: Result | null): string {
  return result === null ? 'did not run' : resultText(result);
}

async function inputs({ models }: Outside, { settings }: World, area: Area, wanting: Area['own']): Promise<Wanted[]> {
  const names = wanting.map(({ name }) => name);
  const groups = Array.from({ length: Math.ceil(names.length / AT_ONCE) }, (_, index) => names.slice(index * AT_ONCE, (index + 1) * AT_ONCE));
  const asked = await Promise.all(groups.map(async (group) => {
    const answer = await models.ask({ model: settings.models.talk, effort: 'low', system: 'You find the inputs that betray a wrong program.', prompt: inputsPrompt(area, group) });
    const read = jsonIn(answer ?? '', '[');
    if (!Array.isArray(read)) throw silent(area.name);
    return read as { of?: unknown; name?: unknown; args?: unknown }[];
  }));
  return asked.flat().flatMap((one) => {
    const at = placeIn(area, word(one.name));
    const said = wanting.find(({ name }) => name === word(one.of))?.text;
    return at === null || !Array.isArray(one.args) || said === undefined ? [] : [{ of: word(one.of), said: shortHash(said), at, args: one.args as unknown[] }];
  });
}

function silent(where: string): Stopped {
  return new Stopped({ kind: 'examples', where, why: 'the model did not answer', next: 'run whycheck examples again' });
}

export async function makeExamples(outside: Outside, world: World, area: Area): Promise<Made> {
  const kept = world.examples.filter((one) => one.area === area.name && area.own.some(({ name, text }) => name === one.of && shortHash(text) === one.said));
  const wanting = area.own.filter(({ name }) => !kept.some(({ of }) => of === name));
  const all = new Map([...kept, ...(await inputs(outside, world, area, wanting))].map((one) => [callKey(one), { of: one.of, said: one.said, at: one.at, args: one.args }]));
  const wanted = [...all.values()].filter(({ at }) => at.name !== null);
  const builds = await runBuilds(outside, { settings: world.settings, area, calls: wanted.map(({ at, args }) => ({ name: at.name ?? '', args })) }, BUILDS);
  if (builds.length < 2) throw new Stopped({ kind: 'examples', where: area.name, why: 'fewer than two builds could be run', next: `look at .whycheck/contracts/${area.name}.md, then run whycheck examples again` });
  const made: Made = { examples: [], twoReadings: [], noExample: [], calls: wanted.length };
  wanted.forEach((call, index) => {
    const results = builds.map((one) => one.results[index] ?? null);
    const settled = settle(results);
    const texts = results.map(textOf);
    if (settled === null) made.noExample.push({ of: call.of, call: callText(call) });
    else made.examples.push({ ...call, area: area.name, graph: area.hash, result: settled });
    if (settled !== null && new Set(texts).size > 1) made.twoReadings.push({ of: call.of, call: callText(call), results: texts });
  });
  const key = new Map(made.examples.map((one) => [callKey(one), resultText(one.result)]));
  const proven = builds.find(({ results }) => wanted.every((call, index) => key.get(callKey(call)) === undefined || key.get(callKey(call)) === textOf(results[index] ?? null)));
  if (proven !== undefined) keepProven(outside, area, proven);
  return made;
}
