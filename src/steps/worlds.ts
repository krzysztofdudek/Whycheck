import type { Result } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { placeIn } from '../core/graph/areas.ts';
import { placeText } from '../core/places/place.ts';
import { codeIn } from '../core/prompts/answer.ts';
import { worldPrompt } from '../core/prompts/hunt.ts';
import type { Fault } from '../core/report/fault.ts';
import type { Settings } from '../core/settings/settings.ts';
import { cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { NamedCall } from './builds.ts';
import { proven, runOwn } from './builds.ts';

const WORLDS = 400;
// A fixed row of numbers in place of chance, so that every run meets the same worlds.
const DRAWN = `
export function worlds(count) {
  let state = 20261226;
  const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: count }, () => { try { return world(random); } catch { return []; } }).flat();
}
`;

function path({ hash }: Area): string {
  return `.whycheck/.local/worlds/${hash}.mjs`;
}

export async function makeWorld({ files, models }: Outside, { models: { talk } }: Settings, area: Area): Promise<boolean> {
  const answer = await models.ask({ model: talk, effort: 'low', system: 'You write generators of odd situations.', prompt: worldPrompt(area) });
  if (answer !== null) files.write(path(area), codeIn(answer) + DRAWN);
  return answer !== null;
}

async function callsOf(outside: Outside, area: Area): Promise<NamedCall[]> {
  const world = outside.files.read(path(area));
  if (world === null) return [];
  const [drawn] = await runOwn(outside, world, [{ name: 'worlds', args: [WORLDS] }]);
  const calls = drawn !== undefined && drawn !== null && 'gives' in drawn && Array.isArray(drawn.gives) ? (drawn.gives as Partial<NamedCall>[]) : [];
  return calls.flatMap((one) => (typeof one?.name === 'string' && Array.isArray(one.args) ? [{ name: one.name, args: one.args }] : []));
}

// The product and a proven build meet the same worlds. Without the generator or the build, which are not committed, nothing is said.
export async function meetWorlds(outside: Outside, settings: Settings, areas: readonly Area[]): Promise<{ faults: Fault[]; met: number }> {
  const read = await Promise.all(areas.map(async (area) => {
    const oracle = proven(outside, area);
    const calls = oracle === null ? [] : await callsOf(outside, area);
    const placed = [...new Map(calls.flatMap(({ name, args }) => {
      const at = placeIn(area, name);
      return at === null ? [] : [{ at, args, name }];
    }).map((one) => [callKey(one), one])).values()];
    if (oracle === null || placed.length === 0) return { faults: [], met: 0 };
    const [right, given] = await Promise.all([runOwn(outside, oracle, placed), outside.product.run('', placed, settings)]);
    const wrong = placed.filter((_, index) => differs(right[index] ?? null, given[index] ?? null));
    const text = (one: Result | null | undefined): string => (one ? cut(resultText(one), 160) : 'did not run');
    return { met: placed.length, faults: wrong.map((one) => ({ kind: 'world', where: area.name, why: `${callText(one)} gives ${text(given[placed.indexOf(one)])}, and a build from the graph alone gives ${text(right[placed.indexOf(one)])}`, next: `find the sentence that decides it, and mend ${placeText(one.at)}` })) };
  }));
  return { faults: read.flatMap(({ faults }) => faults), met: read.reduce((sum, { met }) => sum + met, 0) };
}

function differs(right: Result | null, given: Result | null): boolean {
  return right !== null && (given === null || resultText(given) !== resultText(right));
}

