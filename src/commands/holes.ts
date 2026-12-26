import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import { findHoles } from '../steps/holes.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

export async function holes(outside: Outside, names: readonly string[]): Promise<Answer> {
  const { areas, settings } = openWorld(outside.files, TOP);
  const asked = areas.filter(({ name }) => names.length === 0 || names.includes(name));
  if (asked.length === 0) throw new Stopped({ kind: 'holes', where: names.join(', ') || 'the graph', why: 'there is no such area with a contract', next: areas.length === 0 ? 'write .whycheck/contracts/<area>.md' : `use one of ${areas.map(({ name }) => name).join(', ')}` });
  const found = await Promise.all(asked.map(async (area) => ({ name: area.name, open: await findHoles(outside, settings, area) })));
  const unknown = found.filter(({ open }) => open === null).map(({ name }) => name);
  const text = found.flatMap(({ name, open }) => (open ?? []).map(({ what, call, one, other }) => `hole        ${name}\n   ${what}\n   ${call}\n   gives ${one}\n   or    ${other}\n`)).join('\n');
  const count = found.reduce((sum, { open }) => sum + (open?.length ?? 0), 0);
  const last = unknown.length === 0 ? '' : `; ${unknown.join(', ')} could not be judged, run whycheck examples there first`;
  return { text: `${text}${text === '' ? '' : '\n'}whycheck: ${count} holes in ${found.length - unknown.length} areas${last}\n`, exit: count > 0 ? 1 : unknown.length > 0 ? 2 : 0 };
}
