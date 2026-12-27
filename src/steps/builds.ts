import type { Call, Result } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { parsePlace } from '../core/places/place.ts';
import { codeIn } from '../core/prompts/answer.ts';
import { buildPrompt } from '../core/prompts/build.ts';
import { readSettings } from '../core/settings/settings.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Outside } from '../ports/outside.ts';

const TRIES = 3;
// Whycheck's own files are JavaScript and need no setting.
const OWN = readSettings('covers: []');
const SYSTEM = 'You write exact, small programs from agreed sentences.';

export interface NamedCall {
  name: string;
  args: readonly unknown[];
}

export interface Work {
  area: Area;
  calls: readonly NamedCall[];
}

export interface Build {
  code: string;
  results: (Result | null)[];
}

function provenPath({ hash }: Area): string {
  return `.whycheck/.local/builds/proven-${hash}.mjs`;
}

export function proven({ files }: Outside, area: Area): string | null {
  return files.read(provenPath(area));
}

export function keepProven({ files }: Outside, area: Area, { code }: Build): void {
  files.write(provenPath(area), code);
}

// Runs a program that lies among Whycheck's own files, whatever the product is written in.
export async function runOwn(outside: Outside, code: string, calls: readonly NamedCall[]): Promise<(Result | null)[]> {
  const path = `.whycheck/.local/builds/own-${shortHash(code)}.mjs`;
  outside.files.write(path, code);
  return outside.product.run('', calls.map(({ name, args }) => ({ at: parsePlace(`${path}#${name}`), args })), OWN);
}

// One build by a model that sees only the area, run on every call. Null when no try gave a program that works at all.
async function oneBuild(outside: Outside, work: Work, number: number): Promise<Build | null> {
  const prompt = buildPrompt(work.area);
  const path = `.whycheck/.local/builds/${shortHash(prompt)}-${number}.mjs`;
  const before = outside.files.read(path);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const answer = attempt === 0 && before !== null ? before : await outside.models.ask({ who: 'small', shape: 'words', system: SYSTEM, prompt, number: number * TRIES + attempt });
    if (answer === null) return null;
    const code = codeIn(answer);
    outside.files.write(path, code);
    const made: Call[] = work.calls.map(({ name, args }) => ({ at: parsePlace(`${path}#${name}`), args }));
    const results = await outside.product.run('', made, OWN);
    if (results.some((one) => one !== null && 'gives' in one)) return { code, results };
  }
  return null;
}

export async function runBuilds(outside: Outside, work: Work, count: number): Promise<Build[]> {
  if (work.calls.length === 0) return [];
  const all = await Promise.all(Array.from({ length: count }, (_, number) => oneBuild(outside, work, number)));
  return all.filter((one) => one !== null);
}
