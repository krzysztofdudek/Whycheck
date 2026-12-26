import type { Result } from '../core/examples/example.ts';
import { callText } from '../core/examples/example.ts';
import { areasOf } from '../core/graph/areas.ts';
import type { Graph, Sentence } from '../core/graph/sentence.ts';
import type { Reading } from '../core/prompts/clash.ts';
import type { Outside } from '../ports/outside.ts';
import { placeIn } from './make-examples.ts';
import type { World } from './open-world.ts';
import { trialBuild } from './trial-build.ts';

export interface Counted {
  call: string;
  now: Result | null;
  then: Result | null;
}

function changed(graph: Graph, { changes }: Reading): Graph {
  const after = new Map(graph);
  changes.forEach(({ sentence, area, text }, index) => {
    const name = sentence ?? `new ${index + 1}`;
    const blank: Sentence = { name, area, text, quotes: [], parents: [], chosen: null, agreed: null, asks: null, at: [] };
    // A change without a text takes the sentence away.
    if (text === '') after.delete(name);
    else after.set(name, { ...(graph.get(name) ?? blank), text });
  });
  return after;
}

export async function countEffects(outside: Outside, world: World, reading: Reading): Promise<Counted[]> {
  const contracts = new Map(world.areas.map(({ name, contract }) => [name, contract]));
  const after = areasOf(changed(world.graph, reading), contracts);
  const callable = reading.effects.map(({ area, name, args }) => {
    const found = world.areas.find((one) => one.name === area);
    const at = found === undefined ? null : placeIn(found, name);
    return at === null || args === null ? null : { area, at, name, args };
  });
  const lost = reading.effects.filter((_, index) => callable[index] === null).map(({ name, args }) => ({ call: `${name}(${JSON.stringify(args) ?? ''})`, now: null, then: null }));
  const counted = await Promise.all(world.areas.map(async (area) => {
    const calls = callable.filter((one) => one !== null).filter((one) => one.area === area.name);
    const later = after.find(({ name }) => name === area.name);
    const [now, then] = await Promise.all([outside.product.run('', calls, world.settings), later === undefined ? [] : trialBuild(outside, { settings: world.settings, area: later, calls, before: area })]);
    return calls.map((call, index) => ({ call: callText(call), now: now[index] ?? null, then: then[index] ?? null }));
  }));
  return [...counted.flat(), ...lost];
}
