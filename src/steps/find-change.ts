import type { Code } from '../core/checks/places.ts';
import { changedSentences, touchedBy } from '../core/graph/touched.ts';
import type { Git } from '../ports/git.ts';
import type { Outside } from '../ports/outside.ts';
import type { World } from './open-world.ts';
import { TOP, openWorld } from './open-world.ts';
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
  // What the change itself touches, also when everything is looked at.
  own: { touched: ReadonlySet<string>; files: ReadonlySet<string> };
}

async function graphBefore(graphGit: Git | null, copy: string | null): Promise<string | null> {
  if (graphGit === null) return copy === null ? null : `${copy}/${TOP}`;
  const base = await graphGit.base(null);
  return base === null ? null : graphGit.copyOf(base);
}

export async function findChange(outside: Outside, ref: string | null, full: boolean): Promise<Change> {
  const { files, git, graphGit } = outside;
  const now = openWorld(files, TOP);
  const base = await git.base(ref);
  const copy = base === null ? null : await git.copyOf(base);
  const before = openWorld(files, await graphBefore(graphGit, copy));
  const tracked = await git.tracked();
  const codeNow = await readCode(outside, tracked, '', now.settings);
  const codeBefore = base === null ? { names: [], files: new Set<string>() } : await readCode(outside, await git.listAt(base, ''), copy ?? '', now.settings);
  const own = { touched: touchedBy(changedSentences(before.graph, now.graph), now.graph), files: new Set(base === null ? tracked : await git.changed(base)) };
  return { copy, before, now, codeBefore, codeNow, full, own, touched: full ? new Set(now.graph.keys()) : own.touched, files: full ? new Set(tracked) : own.files };
}
