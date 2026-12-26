import { areasTouched, changedArea } from '../core/checks/areas-touched.ts';
import { brokenExamples, isFresh, staleExamples } from '../core/checks/examples.ts';
import { differences, unaskedDifferences } from '../core/checks/unasked.ts';
import type { Example } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { placeText } from '../core/places/place.ts';
import type { Fault } from '../core/report/fault.ts';
import { cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';
import { meetWorlds } from './worlds.ts';

export interface Ran {
  faults: Fault[];
  examples: number;
  stories: number;
  worlds: number;
}

// An example that was changed by hand, or made again, although no sentence behind it changed.
async function movedExamples({ product }: Outside, { before, now, copy }: Change, areas: readonly Area[], examples: readonly Example[]): Promise<Fault[]> {
  const known = new Map(before.examples.map((one) => [callKey(one), resultText(one.result)]));
  const doubted = examples.filter((one) => known.get(callKey(one)) !== resultText(one.result) && !areas.some((area) => area.name === one.area && changedArea(area, before.areas)));
  if (copy === null || doubted.length === 0) return [];
  const [was, is] = await Promise.all([product.run(copy, doubted, now.settings), product.run('', doubted, now.settings)]);
  return unaskedDifferences(differences(doubted, was, is), new Set());
}

async function brokenStories({ product }: Outside, { now }: Change, areas: readonly Area[]): Promise<{ faults: Fault[]; ran: number }> {
  const stories = now.stories.filter((one) => one.yes !== null && areas.some(({ name }) => name === one.area));
  const results = await product.run('', stories, now.settings);
  const wrong = stories.filter((one, index) => {
    const result = results[index] ?? null;
    return result === null || resultText(result) !== resultText(one.result);
  });
  return {
    ran: stories.length,
    faults: wrong.map((one) => {
      const result = results[stories.indexOf(one)] ?? null;
      return { kind: 'story', where: one.of, why: `somebody accepted "${cut(one.story, 200)}", and now ${callText(one)} gives ${result === null ? 'nothing' : cut(resultText(result), 160)}`, next: `mend ${placeText(one.at)}; if the person wants it so now, whycheck stories ${one.area} and ask again` };
    }),
  };
}

export async function runExamples(outside: Outside, change: Change): Promise<Ran> {
  const { before, now, touched, files, codeNow, full } = change;
  const areas = full ? now.areas : areasTouched(now.areas, before.areas, { touched, files, code: codeNow });
  const examples = now.examples.filter((one) => areas.some(({ name }) => name === one.area) && isFresh(one, areas));
  const [results, moved, stories, worlds] = await Promise.all([outside.product.run('', examples, now.settings), movedExamples(outside, change, areas, examples), brokenStories(outside, change, areas), meetWorlds(outside, now.settings, areas)]);
  const broken = brokenExamples(examples.map((example, index) => ({ example, result: results[index] ?? null })));
  const open = now.unsettled.filter((one) => areas.some(({ name, hash }) => name === one.area && hash === one.graph)).map((one) => ({ kind: 'open', where: one.of, why: `three builds from the graph give three results for ${callText(one)}`, next: `say in the sentence what happens, then whycheck examples ${one.area}` }));
  return { faults: [...staleExamples(areas, now.examples), ...open, ...broken, ...moved, ...stories.faults, ...worlds.faults], examples: examples.length, stories: stories.ran, worlds: worlds.met };
}
