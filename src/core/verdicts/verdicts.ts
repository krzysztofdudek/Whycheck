import { hash } from '../text/hash.ts';

export type Verdicts = ReadonlySet<string>;

export function readVerdicts(text: string | null): Verdicts {
  return new Set((text ?? '').split('\n').filter((line) => line !== ''));
}

export function verdictLine(kind: string, asked: string): string {
  return `${hash(asked)} ${kind}`;
}

export function isJudged(verdicts: Verdicts, line: string): boolean {
  return verdicts.has(line);
}

export function verdictsText(lines: Iterable<string>): string {
  return [...new Set(lines)].sort().map((line) => `${line}\n`).join('');
}
