import { callKey, resultText } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import { storiesText } from '../core/examples/story.ts';
import type { Area } from '../core/graph/areas.ts';
import { meaningChanged, touchedBy } from '../core/graph/touched.ts';
import type { Outside } from '../ports/outside.ts';
import { proven, runOwn } from './builds.ts';
import { findChange } from './find-change.ts';

// An accepted story about a sentence that was changed knowingly goes with the old text, when it ends otherwise by now. The others stay and guard.
export async function retireStories(outside: Outside, area: Area): Promise<Story[]> {
  const { before, now } = await findChange(outside, null, false);
  const moved = touchedBy(meaningChanged(before.graph, now.graph), now.graph);
  const own = now.stories.filter((one) => one.area === area.name);
  const doubted = own.filter(({ of, yes }) => yes !== null && moved.has(of));
  const right = proven(outside, area);
  if (right === null || doubted.length === 0) return [];
  const ends = await runOwn(outside, right, doubted.map(({ at, args }) => ({ name: at.name ?? '', args })));
  const gone = doubted.filter((one, index) => {
    const end = ends[index] ?? null;
    return end !== null && resultText(end) !== resultText(one.result);
  });
  const keys = new Set(gone.map(callKey));
  if (gone.length > 0) outside.files.write(`.whycheck/stories/${area.name}.jsonl`, storiesText(own.filter((one) => !keys.has(callKey(one)))));
  return gone;
}
