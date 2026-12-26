import type { Fault } from '../report/fault.ts';
import { hash } from '../text/hash.ts';

export const VERDICTS = '.whycheck/verdicts';
export const FAILED = '.whycheck/.local/failed.json';

// passed is committed. failed is remembered on this machine, so that a finding does not go away because a model answers otherwise the next time.
export interface Verdicts {
  passed: ReadonlySet<string>;
  failed: ReadonlyMap<string, readonly Fault[]>;
}

export function readVerdicts(passed: string | null, failed: string | null): Verdicts {
  return {
    passed: new Set((passed ?? '').split('\n').filter((line) => line !== '')),
    failed: new Map(failed === null ? [] : (JSON.parse(failed) as [string, Fault[]][])),
  };
}

export function verdictLine(kind: string, asked: string): string {
  return `${hash(asked)} ${kind}`;
}

export function isJudged({ passed }: Verdicts, line: string): boolean {
  return passed.has(line);
}

export function verdictsText(lines: Iterable<string>): string {
  return [...new Set(lines)].sort().map((line) => `${line}\n`).join('');
}
