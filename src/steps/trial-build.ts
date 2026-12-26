import type { Result } from '../core/examples/example.ts';
import { resultText } from '../core/examples/example.ts';
import type { Outside } from '../ports/outside.ts';
import type { Work } from './builds.ts';
import { runBuilds } from './builds.ts';

const BUILDS = 2;

// What the calls would give after a change, where two builds agree. The builds lie in .whycheck/.local/, which git ignores.
export async function trialBuild(outside: Outside, work: Work): Promise<(Result | null)[]> {
  const [one, other] = await runBuilds(outside, work, BUILDS);
  return work.calls.map((_, index) => {
    const [a, b] = [one?.results[index] ?? null, other?.results[index] ?? null];
    return a !== null && b !== null && resultText(a) === resultText(b) ? a : null;
  });
}
