import { brokenExamples } from '../core/checks/examples.ts';
import type { Fault } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import { findChange } from './find-change.ts';
import { nameFaults } from './look.ts';

// What a program sees at once in the work since the last commit: code that breaks sentences nobody changed, and names no sentence asks for. It asks nobody.
export async function brokenNow(outside: Outside): Promise<Fault[]> {
  const change = await findChange(outside, 'HEAD', false);
  if (change.own.files.size === 0) return [];
  const { now, before } = change;
  const fresh = now.examples.filter((one) => now.areas.some(({ name, hash }) => name === one.area && hash === one.graph && before.areas.some((old) => old.name === name && old.hash === hash)));
  const results = await outside.product.run('', fresh, now.settings);
  return [...brokenExamples(fresh.map((example, index) => ({ example, result: results[index] ?? null }))), ...nameFaults(change).faults];
}
