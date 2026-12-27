import { termNotes } from '../core/graph/terms.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { outcomeText } from '../core/report/verdict-text.ts';
import { counted } from '../core/text/words.ts';
import { unanswered } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';
import { findChange } from '../steps/find-change.ts';
import { lookAt } from '../steps/look-at.ts';
import { sorted } from '../steps/look.ts';

export interface CheckOptions {
  base: string | null;
  full: boolean;
  // Only the sentences, before any code is written for them.
  graph: boolean;
  // Before a commit: what is judged has to be what is committed.
  commit: boolean;
}

async function unsaved({ git }: Outside, commit: boolean): Promise<Answer | null> {
  const left = commit ? await git.unstaged() : [];
  return left.length === 0 ? null : { text: `whycheck: this commit would leave out ${counted(left.length, 'changed file')}, such as ${left[0]}. What was judged is all of it, so add ${left.length === 1 ? 'it' : 'them'}: git add -A\n`, exit: 1 };
}

export async function check(outside: Outside, { base, full, graph, commit }: CheckOptions): Promise<Answer> {
  const change = await findChange(outside, base, full);
  const { now, touched, own } = change;
  if (!full && change.base !== null && own.files.size === 0 && own.touched.size === 0) {
    const from = change.base.slice(0, 8);
    // Something may be staged that the files on the disk do not show.
    if (commit) return (await unsaved(outside, commit)) ?? { text: `whycheck: nothing differs from ${from}, so there is nothing to check in this commit\n`, exit: 0 };
    throw new Stopped({ kind: 'check', where: from, why: 'nothing differs from this commit, so nothing was checked', next: 'name what to compare with, --base <commit>, or look at everything, --full' });
  }
  const { written, names, ran, said } = await lookAt(outside, change, graph);
  const { faults, debt } = sorted(change, [...written, ...names.faults, ...said.faults, ...ran.faults], names.debt);
  const waits = outside.models.waits();
  const outcome = outcomeText({
    faults, debt, waits,
    unread: waits ? [] : unanswered([...said.silent, ...ran.silent]),
    notes: [...termNotes(now.terms, now.graph, touched), ...ran.notes],
    counts: [counted(touched.size, 'sentence'), graph ? '' : `${counted(ran.calls, 'call')} run`, names.toBuild.length > 0 ? `to be built ${names.toBuild.length}` : '', names.debt.length > 0 ? `debt ${counted(names.debt.length, 'name')}` : ''],
  });
  return outcome.exit === 0 ? ((await unsaved(outside, commit)) ?? outcome) : outcome;
}
