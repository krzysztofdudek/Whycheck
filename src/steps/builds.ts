import type { Call, Result } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { parsePlace } from '../core/places/place.ts';
import { codeIn } from '../core/prompts/answer.ts';
import { applyEdits, buildPrompt, editPrompt } from '../core/prompts/build.ts';
import type { Settings } from '../core/settings/settings.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Outside } from '../ports/outside.ts';

const TRIES = 3;
// Edits that do not fit the program they were made for. Another try may fit.
const UNFIT = '';
const SYSTEM = 'You write exact, small programs from agreed sentences.';

export interface NamedCall {
  name: string;
  args: readonly unknown[];
}

export interface Work {
  settings: Settings;
  area: Area;
  calls: readonly NamedCall[];
  // The area before a change. When a proven build of it is at hand, only that build is changed.
  before?: Area;
}

export interface Build {
  code: string;
  results: (Result | null)[];
}

function provenPath({ hash }: Area): string {
  return `.whycheck/.local/builds/proven-${hash}.mjs`;
}

export function keepProven({ files }: Outside, area: Area, { code }: Build): void {
  files.write(provenPath(area), code);
}

async function write({ files, models }: Outside, { settings, area, before }: Work): Promise<{ key: string; make: () => Promise<string | null> }> {
  const proven = before === undefined ? null : files.read(provenPath(before));
  const prompt = proven === null || before === undefined ? buildPrompt(area) : editPrompt(before, area, proven);
  const ask = (): Promise<string | null> => models.ask({ model: settings.models.build, effort: proven === null ? 'medium' : 'low', system: SYSTEM, prompt });
  return {
    key: shortHash(prompt),
    make: async () => {
      const answer = await ask();
      if (answer === null) return null;
      return proven === null ? codeIn(answer) : (applyEdits(proven, answer) ?? UNFIT);
    },
  };
}

// One build by a model that sees only the area, run on every call. Null when no try gave a program that works at all.
async function oneBuild(outside: Outside, work: Work, number: number): Promise<Build | null> {
  const { key, make } = await write(outside, work);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const path = `.whycheck/.local/builds/${key}-${number}-${attempt}.mjs`;
    const code = outside.files.read(path) ?? (await make());
    if (code === null) return null;
    if (code === UNFIT) continue;
    outside.files.write(path, code);
    const made: Call[] = work.calls.map(({ name, args }) => ({ at: parsePlace(`${path}#${name}`), args }));
    const results = await outside.product.run('', made, { ...work.settings, run: {} });
    if (results.some((one) => one !== null && 'gives' in one)) return { code, results };
  }
  return null;
}

export async function runBuilds(outside: Outside, work: Work, count: number): Promise<Build[]> {
  if (work.calls.length === 0) return [];
  const all = await Promise.all(Array.from({ length: count }, (_, number) => oneBuild(outside, work, number)));
  return all.filter((one) => one !== null);
}
