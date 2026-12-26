import { setOf } from '../core/examples/story.ts';
import { hasConsent } from '../core/checks/consent.ts';
import type { Answer } from '../core/report/fault.ts';
import { flat } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

// What waits for a person, as data for the page where they answer.
export async function owner({ files }: Outside): Promise<Answer> {
  const { graph, stories } = openWorld(files, TOP);
  const all = [...graph.values()];
  const waiting = [
    ...all.flatMap(({ name, area, text, asks }) => (asks === null ? [] : [{ kind: 'question', sentence: name, area, asks: flat(asks.text), until: asks.until === null ? null : flat(asks.until), today: flat(text), answer: ['whycheck', 'say', name, '<who>', '<words>'] }])),
    ...all.filter((one) => !hasConsent(one)).map(({ name, area, text, chosen }) => ({ kind: 'choice', sentence: name, area, asks: flat(chosen ?? ''), until: null, today: flat(text), answer: ['whycheck', 'agree', '<who>', '<words>', name] })),
    ...[...Map.groupBy(stories.filter(({ yes }) => yes === null), ({ area }) => area)].map(([area, own]) => ({ kind: 'stories', sentence: null, area, asks: own.map(({ story }, index) => `${index + 1}. ${story}`).join('\n'), until: null, today: null, answer: ['whycheck', 'accept', setOf(area, own), '<who>', '<words>'] })),
  ];
  return { text: `${JSON.stringify(waiting, null, 1)}\n`, exit: 0 };
}
