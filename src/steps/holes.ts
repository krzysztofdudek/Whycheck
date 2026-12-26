import type { Result } from '../core/examples/example.ts';
import { callText, resultText } from '../core/examples/example.ts';
import type { Area } from '../core/graph/areas.ts';
import { jsonIn } from '../core/prompts/answer.ts';
import type { AskedEdit } from '../core/prompts/calls.ts';
import { edited, editsIn } from '../core/prompts/calls.ts';
import { ANGLES, geniePrompt, settledPrompt } from '../core/prompts/hunt.ts';
import type { Settings } from '../core/settings/settings.ts';
import { cut } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { proven, runOwn } from './builds.ts';

export interface Hole {
  what: string;
  call: string;
  one: string;
  other: string;
}

function other({ what, name, args }: AskedEdit, [one, two]: readonly (Result | null | undefined)[]): Hole[] | null {
  if (!one || !two) return null;
  if (resultText(one) === resultText(two)) return [];
  return [{ what, call: callText({ at: { file: '', name }, args }), one: cut(resultText(one), 300), other: cut(resultText(two), 300) }];
}

// A genie changes a program that keeps every sentence so that somebody gets something else. What the sentences do not decide is a hole. Null when no build or no answer is at hand.
export async function findHoles(outside: Outside, { models: { talk } }: Settings, area: Area): Promise<Hole[] | null> {
  const right = proven(outside, area);
  if (right === null) return null;
  const asked = await Promise.all(ANGLES.map(async (angle) => editsIn(await outside.models.ask({ model: talk, effort: 'medium', system: 'You are a malicious genie who keeps to the letter.', prompt: geniePrompt(area, right, angle) }))));
  if (asked.includes(null)) return null;
  const edits = asked.flatMap((one) => one ?? []);
  const ran = await Promise.all(edits.map(async (edit) => {
    const twisted = edited(right, edit);
    if (twisted === null) return null;
    const [[one], [two]] = await Promise.all([runOwn(outside, right, [edit]), runOwn(outside, twisted, [edit])]);
    return other(edit, [one, two]);
  }));
  if (ran.every((one) => one === null)) return null;
  const real = ran.flatMap((one) => one ?? []);
  if (real.length === 0) return [];
  const said = jsonIn((await outside.models.ask({ model: talk, effort: 'medium', system: 'You judge what a set of rules decides.', prompt: settledPrompt(area, real) })) ?? '', '[');
  if (!Array.isArray(said)) return null;
  const open = new Set((said as { n?: unknown; decided?: unknown; ordinary?: unknown }[]).filter(({ decided, ordinary }) => decided === false && ordinary === true).map(({ n }) => n));
  return real.filter((_, index) => open.has(index));
}
