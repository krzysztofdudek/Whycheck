import { above, meaningChanged, touchedBy } from '../core/graph/touched.ts';
import { isFresh } from '../core/checks/examples.ts';
import type { Difference } from '../core/checks/unasked.ts';
import { differences } from '../core/checks/unasked.ts';
import { callText, resultText } from '../core/examples/example.ts';
import type { Answer } from '../core/report/fault.ts';
import { columns } from '../core/report/fault.ts';
import { counted, cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { findChange } from '../steps/find-change.ts';

const MOST = 14;
const NOBODY = 'nobody asked';

export interface DiffOptions {
  base: string | null;
  all: boolean;
}

export async function diff(outside: Outside, { base, all }: DiffOptions): Promise<Answer> {
  const { copy, before, now } = await findChange(outside, base, false);
  if (copy === null) return { text: 'whycheck: there is no commit to compare with\n', exit: 0 };
  const { product } = outside;
  const [was, is] = await Promise.all([product.run(copy, now.examples, now.settings), product.run('', now.examples, now.settings)]);
  const found = differences(now.examples, was, is);
  const place = base ?? (copy.split('/').at(-1) ?? '').slice(0, 8);
  if (found.length === 0) return { text: `whycheck: ${counted(now.examples.length, 'call gives', 'calls give')} the same as at ${place}\n`, exit: 0 };
  const changed = meaningChanged(before.graph, now.graph);
  const touched = touchedBy(changed, now.graph);
  const areas = new Set([...changed].map((name) => (now.graph.get(name) ?? before.graph.get(name))?.area));
  const mends = (one: Difference): boolean => isFresh(one.example, now.areas) && resultText(one.example.result) === resultText(one.now);
  const behind = (of: string, area: string): string => (touched.has(of) ? [of, ...above(of, now.graph)].filter((name) => changed.has(name)).join(', ') : areas.has(area) ? `near ${[...changed].filter((name) => (now.graph.get(name) ?? before.graph.get(name))?.area === area).join(', ')}` : NOBODY);
  const rows = found.slice(0, all ? found.length : MOST).map(({ example, before: old, now: fresh }) => [cut(callText(example), 160), `${cut(resultText(old), 120)} -> ${cut(resultText(fresh), 120)}`, behind(example.of, example.area) === NOBODY && mends({ example, before: old, now: fresh }) ? 'mends it: the graph says so' : behind(example.of, example.area)]);
  const more = found.length > rows.length ? `  and ${found.length - rows.length} more, with --all\n` : '';
  return { text: `${found.length} of ${counted(now.examples.length, 'call')} ${found.length === 1 ? 'gives' : 'give'} another result than at ${place}\n${columns(rows)}\n${more}`, exit: 0 };
}
