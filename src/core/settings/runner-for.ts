import { matches } from '../text/glob.ts';
import type { Settings } from './settings.ts';

const BUILT_IN = ['**/*.{js,mjs,cjs,ts,mts,cts}'];

// "node" is the runner of Whycheck, null means that nothing can run this file.
export function runnerFor(path: string, { run }: Settings): string | null {
  const own = Object.entries(run).find(([pattern]) => matches(path, [pattern]));
  if (own !== undefined) return own[1];
  return matches(path, BUILT_IN) ? 'node' : null;
}
