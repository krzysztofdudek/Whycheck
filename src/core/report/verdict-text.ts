import type { Fault } from './fault.ts';
import { faultText } from './fault.ts';
import { counted } from '../text/words.ts';

const MOST_SHOWN = 5;

export interface Outcome {
  faults: readonly Fault[];
  debt: readonly Fault[];
  // What could not be looked at.
  unread: readonly Fault[];
  waits: boolean;
  notes: readonly string[];
  counts: readonly string[];
}

export function shownFaults(faults: readonly Fault[]): string {
  return [...Map.groupBy(faults, ({ kind, where }) => `${kind}\n${where}`).values()].map((group) => {
    const more = group.length - MOST_SHOWN;
    return `${group.slice(0, MOST_SHOWN).map(faultText).join('\n')}${more > 0 ? `   and ${more} more of the same\n` : ''}`;
  }).join('\n');
}

function verdict({ faults, waits, unread }: Outcome): string {
  if (faults.length > 0) return `FAIL   ${counted(faults.length, 'fault')};`;
  if (waits) return 'NOT YET, questions wait;';
  return unread.length > 0 ? 'STOPPED  ' : 'PASS  ';
}

export function outcomeText(outcome: Outcome): { text: string; exit: 0 | 1 | 2 } {
  const { faults, debt, unread, waits, notes, counts } = outcome;
  const old = debt.length === 0 ? '' : `debt, not from this change: ${debt.length}\n\n${shownFaults(debt)}`;
  const shown = [old, shownFaults([...faults, ...unread]), notes.map((one) => `think over  ${one}\n`).join('')].filter((one) => one !== '').join('\n');
  return { text: `${shown}${shown === '' ? '' : '\n'}whycheck: ${verdict(outcome)} ${counts.filter((one) => one !== '').join(', ')}\n`, exit: faults.length > 0 ? 1 : waits || unread.length > 0 ? 2 : 0 };
}
