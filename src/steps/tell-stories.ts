import type { Call } from '../core/examples/example.ts';
import { callKey, callText, resultText } from '../core/examples/example.ts';
import type { Story } from '../core/examples/story.ts';
import type { Area } from '../core/graph/areas.ts';
import { placeIn } from '../core/graph/areas.ts';
import { jsonIn } from '../core/prompts/answer.ts';
import { callsIn } from '../core/prompts/calls.ts';
import { storiesPrompt, tellPrompt } from '../core/prompts/hunt.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import { proven, runOwn } from './builds.ts';
import type { World } from './open-world.ts';

function silent(where: string): Stopped {
  return new Stopped({ kind: 'stories', where, why: 'the model did not answer', next: 'run whycheck stories again' });
}

// Fourteen things that happen in this area, first those that show what the agent chose. The results come from running a proven build, or the product when there is none.
export async function tellStories(outside: Outside, { settings, graph, stories }: World, area: Area): Promise<Story[]> {
  const chosen = area.own.filter((one) => one.chosen !== null).map(({ name }) => name);
  const known = stories.filter((one) => one.area === area.name);
  const { models } = outside;
  const asked = callsIn(await models.ask({ model: settings.models.build, effort: 'medium', system: 'You show people how a product works.', prompt: storiesPrompt(area, chosen, known.map(({ story }) => story)) }));
  if (asked === null) throw silent(area.name);
  const calls = asked.flatMap(({ of, name, args }): (Call & { of: string; name: string })[] => {
    const at = placeIn(area, name);
    return at === null || !graph.has(of) ? [] : [{ of, name, at, args }];
  }).filter((one) => !known.some((other) => callKey(other) === callKey(one)));
  const right = proven(outside, area);
  const results = right === null ? await outside.product.run('', calls, settings) : await runOwn(outside, right, calls);
  const ran = calls.flatMap((one, index) => {
    const result = results[index] ?? null;
    return result !== null && 'gives' in result ? [{ ...one, result }] : [];
  });
  if (ran.length === 0) throw new Stopped({ kind: 'stories', where: area.name, why: 'no call could be run', next: `whycheck examples ${area.name}, then tell the stories again` });
  const words = area.own[0]?.quotes[0]?.quote ?? area.own[0]?.text ?? '';
  const told = jsonIn((await models.ask({ model: settings.models.talk, effort: 'low', system: 'You tell short true stories.', prompt: tellPrompt(area, ran.map((one) => `${callText(one)}\n${resultText(one.result)}`), words) })) ?? '', '[');
  if (!Array.isArray(told) || told.length !== ran.length) throw silent(area.name);
  return ran.map(({ of, at, args, result }, index) => ({ area: area.name, of, at, args, result, story: String(told[index]), yes: null }));
}
