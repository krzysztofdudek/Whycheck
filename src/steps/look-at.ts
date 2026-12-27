import type { Judged } from '../core/verdicts/judged.ts';
import { judged } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import type { Compared } from './compare-areas.ts';
import { compareAreas } from './compare-areas.ts';
import { wantEarly } from './builds.ts';
import type { Change } from './find-change.ts';
import { areasChanged } from './find-change.ts';
import { graphFaults, keepVerdicts, nameFaults, read, sorted, verdictsNow } from './look.ts';
import { readLines } from './read-lines.ts';
import { readTermsChanged } from './read-terms.ts';
import { readTogether } from './read-together.ts';
import { readWords } from './read-words.ts';

const NOTHING_RUN: Compared = { faults: [], passed: [], silent: [], notes: [], calls: 0 };

// Everything at once, so that whoever answers gets all the questions in one go. The code is read only when a program finds nothing wrong with the sentences.
export async function lookAt(outside: Outside, change: Change, graph: boolean): Promise<{ written: ReturnType<typeof graphFaults>; names: ReturnType<typeof nameFaults>; ran: Compared; said: Judged }> {
  const written = graphFaults(change);
  const names = graph ? { faults: [], debt: [], toBuild: [] } : nameFaults(change);
  if (sorted(change, written, []).faults.length > 0) return { written, names, ran: NOTHING_RUN, said: judged({}) };
  const readers = graph ? [readWords, readTogether, readTermsChanged] : [readWords, readTogether, readTermsChanged, readLines];
  const [said, ran] = await Promise.all([read(outside, change, readers), graph ? NOTHING_RUN : compareAreas(outside, change, verdictsNow(outside))]);
  if (graph) await wantEarly(outside, areasChanged(change));
  keepVerdicts(outside, ran.passed, []);
  return { written, names, ran, said };
}
