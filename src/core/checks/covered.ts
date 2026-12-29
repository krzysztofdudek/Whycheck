import type { Fault } from '../report/fault.ts';
import type { Settings } from '../settings/settings.ts';
import { matches } from '../text/glob.ts';
import { shortHash } from '../text/hash.ts';
import { cut } from '../text/words.ts';

export function coversHash(covers: readonly string[]): string {
  return shortHash(JSON.stringify(covers));
}

// Files that were held against the graph and are not any more need a person's yes, or anything could be let through that way.
export function leftOut(files: Iterable<string>, before: Settings, now: Settings): Fault[] {
  const left = [...files].filter((path) => matches(path, before.covers) && !matches(path, now.covers));
  // The yes to an earlier change is none to this one, also when the list is the same again.
  const isNew = JSON.stringify(now.agreed) !== JSON.stringify(before.agreed);
  if (left.length === 0 || (isNew && now.agreed?.of === coversHash(now.covers))) return [];
  return [{ kind: 'no yes', where: 'covers', why: `nobody approved that these files are no longer held against the graph: ${cut(left.join(', '), 200)}`, next: 'bring them back into covers, or show it to a person, then whycheck agree "<who>" "<their words>" covers --answers "<what they were shown>"' }];
}
