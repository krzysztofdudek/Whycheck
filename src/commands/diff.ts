import { meaningChanged, touchedBy } from '../core/graph/touched.ts';
import { differences } from '../core/checks/unasked.ts';
import { callText, resultText } from '../core/examples/example.ts';
import type { Answer } from '../core/report/fault.ts';
import { columns } from '../core/report/fault.ts';
import { cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { openWorld } from '../steps/open-world.ts';

const MOST = 14;

export interface DiffOptions {
  base: string | null;
  all: boolean;
}

export async function diff({ files, git, product }: Outside, { base, all }: DiffOptions): Promise<Answer> {
  const now = openWorld(files, '');
  const from = await git.base(base);
  if (from === null) return { text: 'whycheck: there is no commit to compare with\n', exit: 0 };
  const copy = await git.copyOf(from);
  const before = openWorld(files, copy);
  const [was, is] = await Promise.all([product.run(copy, now.examples, now.settings), product.run('', now.examples, now.settings)]);
  const found = differences(now.examples, was, is);
  const place = base ?? from.slice(0, 8);
  if (found.length === 0) return { text: `whycheck: ${now.examples.length} calls give the same as at ${place}\n`, exit: 0 };
  const changed = meaningChanged(before.graph, now.graph);
  const touched = touchedBy(changed, now.graph);
  const areas = new Set([...changed].map((name) => (now.graph.get(name) ?? before.graph.get(name))?.area));
  const behind = (of: string, area: string): string => (touched.has(of) ? of : areas.has(area) ? [...changed].filter((name) => (now.graph.get(name) ?? before.graph.get(name))?.area === area).join(', ') : 'nobody asked');
  const rows = found.slice(0, all ? found.length : MOST).map(({ example, before: old, now: fresh }) => [cut(callText(example), 160), `${cut(resultText(old), 120)} -> ${cut(resultText(fresh), 120)}`, behind(example.of, example.area)]);
  const more = found.length > rows.length ? `  and ${found.length - rows.length} more, with --all\n` : '';
  return { text: `${found.length} of ${now.examples.length} calls give another result than at ${place}\n${columns(rows)}\n${more}`, exit: 0 };
}
