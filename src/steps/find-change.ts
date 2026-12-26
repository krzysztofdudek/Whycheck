import type { Code } from '../core/checks/places.ts';
import { changedSentences, touchedBy } from '../core/graph/touched.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from './open-world.ts';
import { openWorld } from './open-world.ts';
import { readCode } from './read-code.ts';

export interface Change {
  // The copy of the base, or null when there is no commit to compare with.
  copy: string | null;
  before: World;
  now: World;
  codeBefore: Code;
  codeNow: Code;
  touched: ReadonlySet<string>;
  files: ReadonlySet<string>;
  full: boolean;
}

export async function findChange(outside: Outside, ref: string | null, full: boolean): Promise<Change> {
  const { files, git } = outside;
  const now = openWorld(files, '');
  const base = await git.base(ref);
  const copy = base === null ? null : await git.copyOf(base);
  const before = openWorld(files, copy);
  const tracked = await git.tracked();
  const codeNow = await readCode(outside, tracked, '', now.settings);
  const codeBefore = base === null ? { names: [], files: new Set<string>() } : await readCode(outside, await git.listAt(base, ''), copy ?? '', now.settings);
  return {
    copy, before, now, codeBefore, codeNow, full,
    touched: full ? new Set(now.graph.keys()) : touchedBy(changedSentences(before.graph, now.graph), now.graph),
    files: new Set(base === null || full ? tracked : await git.changed(base)),
  };
}
