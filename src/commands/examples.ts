import { staleExamples } from '../core/checks/examples.ts';
import { examplesText } from '../core/examples/example.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped, columns } from '../core/report/fault.ts';
import { cut, nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import type { Made } from '../steps/make-examples.ts';
import { makeExamples } from '../steps/make-examples.ts';
import { openWorld } from '../steps/open-world.ts';

const MOST = 6;

function open(title: string, rows: readonly (readonly string[])[]): string {
  const more = rows.length > MOST ? `  and ${rows.length - MOST} more\n` : '';
  return rows.length === 0 ? '' : `${title}\n${columns(rows.slice(0, MOST))}\n${more}`;
}

function report(made: readonly Made[]): string {
  return [
    open('two readings', made.flatMap(({ twoReadings }) => twoReadings).map(({ of, call, results }) => [of, cut(call, 160), results.map((one) => cut(one, 100)).join(' | ')])),
    open('no example', made.flatMap(({ noExample }) => noExample).map(({ of, call }) => [of, cut(call, 160), 'no two builds agree; say in the sentence what happens'])),
  ].join('');
}

export async function examples(outside: Outside, names: readonly string[]): Promise<Answer> {
  const world = openWorld(outside.files, '');
  const unknown = names.find((name) => !world.areas.some((area) => area.name === name));
  if (unknown !== undefined) {
    const near = nearest(unknown, world.areas.map(({ name }) => name), 3).join(', ');
    throw new Stopped({ kind: 'examples', where: unknown, why: 'it is no area with a contract', next: near === '' ? `write .whycheck/contracts/${unknown}.md` : `use one of ${near}` });
  }
  const asked = world.areas.filter(({ name }) => names.length === 0 || names.includes(name));
  const lines: string[][] = [];
  const all: Made[] = [];
  for (const area of asked) {
    if (staleExamples([area], world.examples).length === 0) {
      lines.push([area.name, 'fresh']);
      continue;
    }
    const made = await makeExamples(outside, world, area);
    outside.files.write(`.whycheck/examples/${area.name}.jsonl`, examplesText(made.examples));
    lines.push([area.name, `${made.calls} calls, three builds agree on ${made.examples.length - made.twoReadings.length}, two of three on ${made.twoReadings.length}`]);
    all.push(made);
  }
  if (lines.length === 0) return { text: 'whycheck: no area has a contract, so there are no examples to make\n', exit: 0 };
  return { text: `${columns(lines)}\n${report(all)}`, exit: all.some(({ noExample }) => noExample.length > 0) ? 1 : 0 };
}
