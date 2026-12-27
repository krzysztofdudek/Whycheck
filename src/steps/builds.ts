import type { Call, Result } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { parsePlace } from '../core/places/place.ts';
import { codeIn } from '../core/prompts/answer.ts';
import { buildPrompt } from '../core/prompts/build.ts';
import { readSettings } from '../core/settings/settings.ts';
import { shortHash } from '../core/text/hash.ts';
import type { Question } from '../ports/models.ts';
import type { Outside } from '../ports/outside.ts';

export const MOST_BUILDS = 3;
// Whycheck's own files are JavaScript and need no setting.
const OWN = readSettings('covers: []');

function pathOf(area: Area, number: number): string {
  return `.whycheck/.local/builds/${shortHash(buildPrompt(area))}-${number}.mjs`;
}

function countPath(area: Area): string {
  return `.whycheck/.local/builds/${shortHash(buildPrompt(area))}.count`;
}

// How many independent versions of an area are wanted: one, until somebody asks for another.
export function wantedBuilds({ files }: Outside, area: Area): number {
  return Number(files.read(countPath(area)) ?? 1);
}

export function wantAnother(outside: Outside, area: Area): boolean {
  const count = wantedBuilds(outside, area);
  if (count < MOST_BUILDS) outside.files.write(countPath(area), String(count + 1));
  return count < MOST_BUILDS;
}

function question(area: Area, number: number): Question {
  return { who: 'small', shape: 'words', system: 'You write exact, small programs from agreed sentences.', prompt: buildPrompt(area), number };
}

// One version of the area by somebody who sees only the graph, run on the calls. Null while it waits.
async function oneBuild(outside: Outside, area: Area, number: number, calls: readonly Call[]): Promise<(Result | null)[] | null> {
  const path = pathOf(area, number);
  if (outside.files.read(path) === null) {
    const answer = await outside.models.ask(question(area, number));
    if (answer === null) return null;
    outside.files.write(path, codeIn(answer));
  }
  return outside.product.run('', calls.map(({ at, args }) => ({ at: parsePlace(`${path}#${at.name ?? ''}`), args })), OWN);
}

// Has the version made while the code is still to be written, so that nobody waits for it afterwards.
export async function wantEarly(outside: Outside, areas: readonly Area[]): Promise<void> {
  await Promise.all(areas.filter((area) => outside.files.read(pathOf(area, 0)) === null).map((area) => outside.models.ask({ ...question(area, 0), later: true })));
}

// What each independent version gives. Null while one of them waits.
export async function buildResults(outside: Outside, area: Area, calls: readonly Call[]): Promise<(Result | null)[][] | null> {
  const all = await Promise.all(Array.from({ length: wantedBuilds(outside, area) }, (_, number) => oneBuild(outside, area, number, calls)));
  return all.some((one) => one === null) ? null : all.filter((one) => one !== null);
}
