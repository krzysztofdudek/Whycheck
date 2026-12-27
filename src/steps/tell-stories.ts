import type { Call, Result } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import type { Area } from '../core/graph/areas.ts';
import { placeIn } from '../core/graph/areas.ts';
import { jsonIn, word } from '../core/prompts/answer.ts';
import { storiesPrompt, tellPrompt } from '../core/prompts/hunt.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import { buildResults } from './builds.ts';
import type { World } from './open-world.ts';

const MOST = 14;

function silent(where: string): Stopped {
  return new Stopped({ kind: 'stories', where, why: 'nobody has answered yet', next: 'run whycheck stories again' });
}

// Fourteen things that happen in this area, first those that show what the agent chose.
export async function tellStories(outside: Outside, { graph, stories }: World, area: Area): Promise<Story[]> {
  const chosen = area.own.filter((one) => one.chosen !== null).map(({ name }) => name);
  const known = stories.filter((one) => one.area === area.name);
  const { models } = outside;
  const asked = jsonIn((await models.ask({ who: 'small', shape: 'list', system: 'You show people how a product works.', prompt: storiesPrompt(area, chosen, known.map(({ story }) => story)) })) ?? '', '[');
  if (!Array.isArray(asked)) throw silent(area.name);
  const fresh = (asked as { of?: unknown; name?: unknown; args?: unknown }[]).flatMap(({ of, name, args }): (Call & { of: string })[] => {
    const at = placeIn(area, word(name));
    return at === null || !graph.has(word(of)) || !Array.isArray(args) ? [] : [{ of: word(of), at, args: args as unknown[] }];
  }).filter((one) => !known.some((other) => callKey(other) === callKey(one)));
  // The results come from an independent version, so that a person can say yes before there is code.
  const run = async (all: readonly Call[]): Promise<(Result | null)[]> => {
    const builds = await buildResults(outside, area, all);
    if (builds === null) throw silent(area.name);
    return [...(builds[0] ?? [])];
  };
  // Accepted stories that end otherwise by now are told again first, with their new end.
  const old = known.map(({ of, at, args }) => ({ of, at, args }));
  const ends = await run(old);
  const moved = old.filter((_, index) => resultText(ends[index] ?? { throws: '' }) !== resultText(known[index]?.result ?? { throws: '' }));
  const calls = [...moved, ...fresh].slice(0, MOST);
  const results = await run(calls);
  const ran = calls.flatMap((one, index) => {
    const result = results[index] ?? null;
    // A refusal is told only where an accepted story ends in one by now.
    return result !== null && ('gives' in result || moved.includes(one)) ? [{ ...one, result }] : [];
  });
  if (ran.length === 0) throw new Stopped({ kind: 'stories', where: area.name, why: 'no call could be run', next: `look at .whycheck/contracts/${area.name}.md: the names and arguments of its functions` });
  const words = area.own[0]?.quotes[0]?.quote ?? area.own[0]?.text ?? '';
  const fits = (read: unknown): read is string[] => Array.isArray(read) && read.length === ran.length && read.every((one) => typeof one === 'string');
  const told = jsonIn((await models.ask({ who: 'strong', shape: 'list', fits, system: 'You tell short true stories.', prompt: tellPrompt(area, ran.map((one) => `${callText(one)}\n${resultText(one.result)}`), words) })) ?? '', '[');
  if (!fits(told)) throw silent(area.name);
  return ran.map(({ of, at, args, result }, index) => ({ area: area.name, of, at, args, result, story: told[index] ?? '', yes: null }));
}
