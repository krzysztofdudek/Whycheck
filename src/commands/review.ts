import type { Answer } from '../core/report/fault.ts';
import { outcomeText } from '../core/report/verdict-text.ts';
import { counted } from '../core/text/words.ts';
import { judged, unanswered } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import { askAssistant } from '../steps/ask-assistant.ts';
import { findChange } from '../steps/find-change.ts';
import { lookAt } from '../steps/look-at.ts';
import { read, sorted } from '../steps/look.ts';
import { readInsides } from '../steps/read-insides.ts';
import { readKept } from '../steps/read-kept.ts';

export interface ReviewOptions {
  base: string | null;
  full: boolean;
}

// Before a release: everything that check looks at, and what no run shows, since the last release or in all of the product.
export async function review(outside: Outside, { base, full }: ReviewOptions): Promise<Answer> {
  const since = base ?? (full ? null : await outside.git.lastTag());
  const change = await findChange(outside, since, full || since === null);
  const { written, names, ran, said } = await lookAt(outside, change, false);
  const wrong = sorted(change, written, []).faults.length > 0;
  const first = sorted(change, [...written, ...names.faults, ...said.faults, ...ran.faults], names.debt);
  const last = wrong ? judged({}) : await read(outside, change, [readInsides, readKept, askAssistant]);
  const second = sorted(change, last.faults, []);
  const waits = outside.models.waits();
  return outcomeText({
    faults: [...first.faults, ...second.faults], debt: [...first.debt, ...second.debt], waits,
    unread: unanswered(waits ? [] : [...said.silent, ...ran.silent, ...last.silent]),
    notes: ran.notes,
    counts: [`${counted(change.files.size, 'file')} ${since === null ? 'in all' : `since ${since}`}`, `${counted(ran.calls, 'call')} run`, wrong ? 'the code is read once the sentences are mended' : ''],
  });
}
