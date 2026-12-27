import type { Example } from '../examples/example.ts';
import { callKey } from '../examples/example.ts';
import type { Story } from '../examples/story.ts';
import type { Area } from '../graph/areas.ts';
import type { Graph } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { counted, cut } from '../text/words.ts';

export interface Guards {
  graph: Graph;
  areas: readonly Area[];
  examples: readonly Example[];
  stories: readonly Story[];
}

// What guards the product and was taken away, although the sentences it stands for are as they were.
export function vanished(before: Guards, now: Guards): Fault[] {
  const same = (name: string): boolean => now.areas.some((area) => area.name === name && before.areas.some((old) => old.name === name && old.hash === area.hash));
  const calls = new Set(now.examples.map((one) => `${one.area} ${one.at.name} ${callKey({ ...one, at: { file: '', name: one.at.name } })}`));
  const lost = before.examples.filter((one) => same(one.area) && !calls.has(`${one.area} ${one.at.name} ${callKey({ ...one, at: { file: '', name: one.at.name } })}`));
  const contracts = before.areas.filter(({ name }) => !now.areas.some((area) => area.name === name) && [...now.graph.values()].some(({ area }) => area === name));
  const stories = before.stories.filter((one) => one.yes !== null && same(one.area) && !now.stories.some(({ story, yes }) => story === one.story && yes !== null));
  return [
    ...contracts.map(({ name }) => ({ kind: 'gone', where: name, why: 'its contract was taken away, so nothing of it is run any more', next: `bring back .whycheck/contracts/${name}.md` })),
    ...[...Map.groupBy(lost, ({ area }) => area)].map(([area, own]) => ({ kind: 'gone', where: area, why: `${counted(own.length, 'of its examples was', 'of its examples were')} taken away, and its sentences are as they were`, next: `bring ${own.length === 1 ? 'it' : 'them'} back in .whycheck/examples/${area}.jsonl` })),
    ...stories.map((one) => ({ kind: 'gone', where: one.of, why: `a story that somebody accepted was taken away: ${cut(one.story, 160)}`, next: 'bring it back, or show the person new ones: whycheck stories' })),
  ];
}
