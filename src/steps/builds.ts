import type { Call, Result } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { parsePlace } from '../core/places/place.ts';
import { codeIn } from '../core/prompts/answer.ts';
import { buildPrompt } from '../core/prompts/build.ts';
import type { Settings } from '../core/settings/settings.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Outside } from '../ports/outside.ts';

const TRIES = 3;
const SYSTEM = 'You write exact, small programs from agreed sentences.';

export interface NamedCall {
  name: string;
  args: readonly unknown[];
}

export interface Work {
  settings: Settings;
  area: Area;
  calls: readonly NamedCall[];
}

// One build by a model that sees only the area, run on every call. Null when no try gave a program that works at all.
async function oneBuild(outside: Outside, { settings, area, calls }: Work, number: number): Promise<(Result | null)[] | null> {
  const prompt = buildPrompt(area);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const path = `.whycheck/.local/builds/${shortHash(prompt)}-${number}-${attempt}.mjs`;
    if (outside.files.read(path) === null) {
      const answer = await outside.models.ask({ model: settings.models.build, effort: 'medium', system: SYSTEM, prompt });
      if (answer === null) return null;
      outside.files.write(path, codeIn(answer));
    }
    const made: Call[] = calls.map(({ name, args }) => ({ at: parsePlace(`${path}#${name}`), args }));
    const results = await outside.product.run('', made, { ...settings, run: {} });
    if (results.some((one) => one !== null && 'gives' in one)) return results;
  }
  return null;
}

export async function runBuilds(outside: Outside, work: Work, count: number): Promise<(Result | null)[][]> {
  if (work.calls.length === 0) return [];
  const all = await Promise.all(Array.from({ length: count }, (_, number) => oneBuild(outside, work, number)));
  return all.filter((one) => one !== null);
}
