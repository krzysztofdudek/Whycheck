import type { Result } from '../core/examples/example.ts';
import { callKey, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import type { AskedCall, AskedEdit } from '../core/prompts/calls.ts';
import { edited, editsIn } from '../core/prompts/calls.ts';
import { spoilPrompt } from '../core/prompts/hunt.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Settings } from '../core/settings/settings.ts';
import { groupsOf } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import type { NamedCall } from './builds.ts';
import { proven, runOwn } from './builds.ts';

const AT_ONCE = 6;

function same(one: Result | null | undefined, other: Result | null | undefined): boolean {
  return (one ? resultText(one) : null) === (other ? resultText(other) : null);
}

// Edits for the named sentences, asked in groups. The model that spoils has to answer, else nobody knows whether the examples would notice.
async function spoils(outside: Outside, { models: { read } }: Settings, { area, right, names }: { area: Area; right: string; names: readonly string[] }): Promise<AskedEdit[]> {
  const asked = await Promise.all(groupsOf(names, AT_ONCE).map(async (group) => editsIn(await outside.models.ask({ model: read, effort: 'low', system: 'You spoil programs in small ways.', prompt: spoilPrompt(area, right, group) }))));
  if (asked.includes(null)) throw new Stopped({ kind: 'examples', where: area.name, why: 'the model that breaks the build on purpose did not answer', next: 'run whycheck examples again' });
  return asked.flatMap((one) => one ?? []);
}

// Breaks a proven build at each sentence and gives the calls that show a break the examples do not notice.
export async function unnoticed(outside: Outside, settings: Settings, area: Area, examples: readonly NamedCall[]): Promise<{ missing: AskedCall[]; tried: number }> {
  const right = proven(outside, area);
  if (right === null) return { missing: [], tried: 0 };
  const run = async (edits: readonly AskedEdit[]): Promise<{ edit: AskedEdit; noticed: boolean }[]> => (await Promise.all(edits.map(async (edit) => {
    const spoilt = edited(right, edit);
    if (spoilt === null) return [];
    const calls = [...examples, edit];
    const [before, after] = await Promise.all([runOwn(outside, right, calls), runOwn(outside, spoilt, calls)]);
    const last = calls.length - 1;
    // An edit whose own call shows nothing breaks nothing, or breaks the program whole.
    if (same(before[last], after[last]) || after.every((one) => one === null || 'throws' in one)) return [];
    return [{ edit, noticed: examples.some((_, index) => !same(before[index], after[index])) }];
  }))).flat();
  const names = area.own.map(({ name }) => name);
  const first = await run(await spoils(outside, settings, { area, right, names }));
  const left = names.filter((name) => !first.some(({ edit }) => edit.of === name));
  const real = [...first, ...(left.length === 0 ? [] : await run(await spoils(outside, settings, { area, right, names: left })))];
  const missing = real.filter(({ noticed }) => !noticed).map(({ edit: { of, name, args } }) => ({ of, name, args }));
  return { missing: [...new Map(missing.map((one) => [callKey({ at: { file: '', name: one.name }, args: one.args }), one])).values()], tried: new Set(real.map(({ edit }) => edit.of)).size };
}
