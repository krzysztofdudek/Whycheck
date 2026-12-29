import type { Story } from '../core/examples/story.ts';
import { callKey } from '../core/examples/example.ts';
import { setOf, storiesText } from '../core/examples/story.ts';
import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { counted, flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { keepAnswer, keepSource } from '../steps/keep-source.ts';
import type { World } from '../steps/open-world.ts';
import { TOP, openWorld } from '../steps/open-world.ts';
import { tellStories } from '../steps/tell-stories.ts';

function areaOf({ areas }: World, name: string): World['areas'][number] {
  const found = areas.find((one) => one.name === name);
  if (found === undefined) throw new Stopped({ kind: 'stories', where: name === '' ? 'no area' : name, why: 'it is no area with a contract', next: areas.length === 0 ? 'write .whycheck/contracts/<area>.md, as whycheck docs contracts shows' : `use one of ${areas.map((one) => one.name).join(', ')}` });
  return found;
}

function path(area: string): string {
  return `.whycheck/stories/${area}.jsonl`;
}

// Fourteen new stories for a person to look at. While some wait for a yes, the same ones are shown again, so that a yes is always for what was shown.
export async function stories(outside: Outside, name: string): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const area = areaOf(world, name);
  const waiting = (): Story[] => openWorld(outside.files, TOP).stories.filter((one) => one.area === name && one.yes === null);
  const fresh = waiting().length > 0 ? [] : await tellStories(outside, world, area);
  // Another run may have told its own meanwhile, and only one set can wait for a yes.
  const shown = waiting();
  const told = shown.length > 0 ? shown : fresh;
  if (shown.length === 0) outside.files.write(path(name), storiesText([...openWorld(outside.files, TOP).stories.filter((one) => one.area === name), ...told]));
  return { text: `${told.map(({ story }, index) => `${index + 1}. ${story}`).join('\n')}\n\nwhycheck: show them to the person as they are, as many as they can take in, and ask where it should be otherwise. What they object to is a new source. Then whycheck accept ${setOf(name, told)} "<who>" "<their words>" [--shown <numbers>] [--except <numbers>], where --shown says which they saw, when not all.\n`, exit: 0 };
}

export interface AcceptOptions {
  set: string;
  who: string;
  words: string;
  // The numbers as they were typed. Null when the option was not given.
  except: string | null;
  shown: string | null;
}

function numbers(option: string, typed: string, among: readonly number[], why: string): number[] {
  return typed.split(',').map((one) => {
    const found = /^\s*\d+\s*$/.test(one) ? Number(one) : 0;
    if (!among.includes(found)) throw new Stopped({ kind: 'accept', where: `${option} ${typed}`, why: `"${one.trim()}" ${why}`, next: `give numbers from ${among.join(', ')}, with commas between them` });
    return found;
  });
}

// The stories nobody objected to stay, and guard every later change.
export async function accept(outside: Outside, { set, who, words, except, shown }: AcceptOptions): Promise<Answer> {
  const world = openWorld(outside.files, TOP);
  const name = set.slice(0, set.lastIndexOf('-'));
  areaOf(world, name);
  const own = world.stories.filter((one) => one.area === name);
  const waiting = own.filter(({ yes }) => yes === null);
  if (waiting.length === 0) throw new Stopped({ kind: 'accept', where: name, why: 'no story waits there', next: `whycheck stories ${name}` });
  if (setOf(name, waiting) !== set) throw new Stopped({ kind: 'accept', where: set, why: 'another set of stories waits there now', next: `whycheck stories ${name}, and show those` });
  if (who === '' || flat(words) === '') throw new Stopped({ kind: 'accept', where: name, why: 'the person or their words are missing', next: `whycheck accept ${set} "<who>" "<their words>"` });
  const all = waiting.map((_, index) => index + 1);
  const seen = shown === null ? all : numbers('--shown', shown, all, 'is the number of no waiting story');
  const listed = all.filter((number) => seen.includes(number));
  const refused = except === null ? [] : numbers('--except', except, listed, 'is the number of no story that was shown');
  const of = (chosen: readonly number[]): Story[] => waiting.filter((_, index) => chosen.includes(index + 1));
  const taken = of(listed.filter((number) => !refused.includes(number)));
  const unseen = of(all.filter((number) => !listed.includes(number)));
  // With an objection the words say something about the product, and wait for a fate like any others.
  const keep = taken.length === listed.length ? keepAnswer : keepSource;
  const source = keep(outside, world, { who, matter: `stories of ${name}`, where: 'a talk with an agent', answers: listed.map((number) => `${number}. ${flat(waiting[number - 1]?.story ?? '')}`).join(' '), words });
  outside.files.write(path(name), storiesText([...own.filter((one) => one.yes !== null && !taken.some((other) => callKey(other) === callKey(one))), ...taken.map((one) => ({ ...one, yes: source })), ...unseen]));
  const left = unseen.length === 0 ? '' : `waiting   ${counted(unseen.length, 'story that was', 'stories that were')} not shown: whycheck stories ${name}\n`;
  return { text: `kept as   sources/${source}.md\naccepted  ${taken.length} of ${counted(listed.length, 'story', 'stories')} of ${name}\n${left}`, exit: 0 };
}
