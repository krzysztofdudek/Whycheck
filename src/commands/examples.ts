import { staleExamples } from '../core/checks/examples.ts';
import type { Unsettled } from '../core/examples/example.ts';
import { callText, examplesText } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped, columns } from '../core/report/fault.ts';
import { cut, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { makeExamples } from '../steps/make-examples.ts';
import { retireStories } from '../steps/retire-stories.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

const MOST = 6;

type Made = Awaited<ReturnType<typeof makeExamples>>;

function open(title: string, rows: readonly (readonly string[])[]): string {
  const more = rows.length > MOST ? `  and ${rows.length - MOST} more\n` : '';
  return rows.length === 0 ? '' : `${title}\n${columns(rows.slice(0, MOST))}\n${more}`;
}

function report(made: readonly Made[], noExample: readonly Unsettled[]): string {
  return [
    open('two readings', made.flatMap(({ twoReadings }) => twoReadings).map(({ of, call, results }) => [of, cut(call, 160), results.map((one) => cut(one, 100)).join(' | ')])),
    open('no example', noExample.map((one) => [one.of, cut(callText(one), 160), 'no two builds agree; say in the sentence what happens'])),
  ].join('');
}

export async function examples(outside: Outside, names: readonly string[]): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const unknown = names.find((name) => !world.areas.some((area) => area.name === name));
  if (unknown !== undefined) {
    const near = nearest(unknown, world.areas.map(({ name }) => name), 3).join(', ');
    throw new Stopped({ kind: 'examples', where: unknown, why: 'it is no area with a contract', next: near === '' ? `write .whycheck/contracts/${unknown}.md` : `use one of ${near}` });
  }
  const asked = world.areas.filter(({ name }) => names.length === 0 || names.includes(name));
  const lines: string[][] = [];
  const all: Made[] = [];
  const retired: Story[] = [];
  for (const area of asked) {
    if (staleExamples([area], world.examples).length === 0) {
      lines.push([area.name, 'fresh']);
      continue;
    }
    const made = await makeExamples(outside, world, area);
    outside.files.write(`.whycheck/examples/${area.name}.jsonl`, examplesText([...made.examples, ...made.noExample.map((one) => ({ ...one, result: null }))]));
    lines.push([area.name, `${made.calls} calls, three builds agree on ${made.examples.length - made.twoReadings.length}, two of three on ${made.twoReadings.length}; broken on purpose at ${made.broken} of ${area.own.length} sentences, ${made.added} calls added`]);
    all.push(made);
    retired.push(...(await retireStories(outside, area)));
  }
  if (lines.length === 0) return { text: 'whycheck: no area has a contract, so there are no examples to make\n', exit: 0 };
  const open = openWorld(outside.files, TOP).unsettled.filter(({ area }) => asked.some(({ name }) => name === area));
  return { text: `${columns(lines)}\n${report(all, open)}${retired.length === 0 ? '' : `stories taken out, because their sentence changed\n${columns(retired.map(({ of, story }) => [of, story]))}\n`}`, exit: open.length > 0 ? 1 : 0 };
}
