import type { Example, Result, Unsettled } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { placeIn } from '../core/graph/areas.ts';
import type { Place } from '../core/places/place.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { inputsPrompt } from '../core/prompts/build.ts';
import { Stopped } from '../core/report/fault.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from './open-world.ts';
import { keepProven, runBuilds } from './builds.ts';
import { unnoticed } from './spoil.ts';
import { makeWorld } from './worlds.ts';

const BUILDS = 3;
const AT_ONCE = 6;

interface Made {
  examples: Example[];
  twoReadings: { of: string; call: string; results: string[] }[];
  noExample: Unsettled[];
  calls: number;
}

interface Wanted {
  of: string;
  said: string;
  at: Place;
  args: readonly unknown[];
}

// The result that at least two builds give, or null.
export function settle(results: readonly (Result | null)[]): Result | null {
  const texts = results.map((one) => (one === null ? null : resultText(one)));
  return results.find((_, index) => texts[index] !== null && texts.indexOf(texts[index] ?? null) !== index) ?? null;
}

function textOf(result: Result | null): string {
  return result === null ? 'did not run' : resultText(result);
}

async function inputs({ models }: Outside, area: Area, wanting: Area['own']): Promise<Wanted[]> {
  const names = wanting.map(({ name }) => name);
  const groups = Array.from({ length: Math.ceil(names.length / AT_ONCE) }, (_, index) => names.slice(index * AT_ONCE, (index + 1) * AT_ONCE));
  const asked = await Promise.all(groups.map(async (group) => {
    const answer = await models.ask({ who: 'strong', shape: 'list', system: 'You find the inputs that betray a wrong program.', prompt: inputsPrompt(area, group) });
    const read = jsonIn(answer ?? '', '[');
    if (!Array.isArray(read)) throw silent(area.name);
    return read as { of?: unknown; name?: unknown; args?: unknown }[];
  }));
  return asked.flat().flatMap((one) => {
    const at = placeIn(area, word(one.name));
    const said = wanting.find(({ name }) => name === word(one.of))?.text;
    return at === null || !Array.isArray(one.args) || said === undefined ? [] : [{ of: word(one.of), said: saidHash(area, said), at, args: one.args as unknown[] }];
  });
}

// A call was chosen for the words of its sentence and for the contract it is called by.
function saidHash({ contract }: Area, text: string): string {
  return shortHash(`${contract}\n${text}`);
}

function silent(where: string): Stopped {
  return new Stopped({ kind: 'examples', where, why: 'nobody has answered yet', next: 'run whycheck examples again' });
}

// Three independent builds run the calls, and what at least two of them give is the example.
async function settled(outside: Outside, area: Area, wanted: readonly Wanted[]): Promise<Made> {
  const builds = await runBuilds(outside, { area, calls: wanted.map(({ at, args }) => ({ name: at.name ?? '', args })) }, BUILDS);
  if (builds.length < 2) throw new Stopped({ kind: 'examples', where: area.name, why: 'fewer than two builds could be run', next: `look at .whycheck/contracts/${area.name}.md, then run whycheck examples again` });
  const made: Made = { examples: [], twoReadings: [], noExample: [], calls: wanted.length };
  wanted.forEach((call, index) => {
    const results = builds.map((one) => one.results[index] ?? null);
    const result = settle(results);
    const texts = results.map(textOf);
    if (result === null) made.noExample.push({ ...call, area: area.name, graph: area.hash });
    else made.examples.push({ ...call, area: area.name, graph: area.hash, result });
    if (result !== null && new Set(texts).size > 1) made.twoReadings.push({ of: call.of, call: callText(call), results: texts });
  });
  const key = new Map(made.examples.map((one) => [callKey(one), resultText(one.result)]));
  const right = builds.find(({ results }) => wanted.every((call, index) => key.get(callKey(call)) === undefined || key.get(callKey(call)) === textOf(results[index] ?? null)));
  if (right !== undefined) keepProven(outside, area, right);
  return made;
}

function once(wanted: readonly Wanted[]): Wanted[] {
  return [...new Map(wanted.filter(({ at }) => at.name !== null).map((one) => [callKey(one), one])).values()];
}

// The examples of an area. Then a proven build is broken at every sentence, and where no example notices, new ones are added.
export async function makeExamples(outside: Outside, world: World, area: Area): Promise<Made & { broken: number; added: number }> {
  const kept = [...world.examples, ...world.unsettled].filter((one) => one.area === area.name && area.own.some(({ name, text }) => name === one.of && saidHash(area, text) === one.said));
  const wanting = area.own.filter(({ name }) => !kept.some(({ of }) => of === name));
  const [asked, drawn] = await Promise.all([inputs(outside, area, wanting), makeWorld(outside, area)]);
  if (!drawn) throw silent(area.name);
  const wanted = once([...asked, ...kept.map(({ of, said, at, args }) => ({ of, said, at, args }))]);
  const first = await settled(outside, area, wanted);
  const { missing, tried } = await unnoticed(outside, area, first.examples.map(({ at, args }) => ({ name: at.name ?? '', args })));
  const extra = missing.flatMap(({ of, name, args }): Wanted[] => {
    const at = placeIn(area, name);
    const text = area.own.find((one) => one.name === of)?.text;
    return at === null || text === undefined ? [] : [{ of, said: saidHash(area, text), at, args }];
  });
  const all = once([...extra, ...wanted]);
  const made = all.length === wanted.length ? first : await settled(outside, area, all);
  return { ...made, broken: tried, added: all.length - wanted.length };
}
