import type { Fault } from '../report/fault.ts';
import type { Verdicts } from './verdicts.ts';

// What one kind of reading by a model gave.
export interface Judged {
  faults: Fault[];
  // Lines for the verdicts, one for each thing that passed.
  passed: string[];
  // The same for what did not pass, with its faults.
  failed: [string, Fault[]][];
  // What no model answered about.
  silent: string[];
  notes: string[];
}

export function together(all: readonly Judged[]): Judged {
  return { faults: all.flatMap(({ faults }) => faults), passed: all.flatMap(({ passed }) => passed), failed: all.flatMap(({ failed }) => failed), silent: all.flatMap(({ silent }) => silent), notes: all.flatMap(({ notes }) => notes) };
}

export function judged(part: Partial<Judged>): Judged {
  return { faults: [], passed: [], failed: [], silent: [], notes: [], ...part };
}

// Splits what has to be asked from what failed before and has not been touched since.
export function remembered<Asked extends { line: string }>(all: readonly Asked[], { passed, failed }: Verdicts): { ask: Asked[]; known: Judged } {
  const open = all.filter(({ line }) => !passed.has(line));
  return { ask: open.filter(({ line }) => !failed.has(line)), known: judged({ faults: open.flatMap(({ line }) => failed.get(line) ?? []) }) };
}

// Without an answer nobody knows, and that is no pass.
export function unanswered(silent: readonly string[]): Fault[] {
  return [...new Set(silent)].map((where) => ({ kind: 'not read', where, why: 'it could not be looked at, so nobody knows whether it is as agreed', next: 'run whycheck doctor, which says what is missing, and then whycheck check again' }));
}

export function groupsOf<One>(all: readonly One[], most: number): One[][] {
  return Array.from({ length: Math.ceil(all.length / most) }, (_, index) => all.slice(index * most, (index + 1) * most));
}

// What one reading of one thing gave: it passed, or it failed and is remembered, or a part of it had no answer and is asked again.
export function settledFor(line: string, all: Judged): Judged {
  if (all.silent.length > 0) return all;
  return all.faults.length === 0 ? { ...all, passed: [line] } : { ...all, failed: [[line, all.faults]] };
}
