import type { Cut } from '../core/checks/fates.ts';
import type { Sentence } from '../core/graph/sentence.ts';
import { jsonIn, pointsAt, word } from '../core/prompts/answer.ts';
import type { Item } from '../core/prompts/words.ts';
import { cutItem, sentenceItem, takenBackItem, wordsPrompt, yesItem } from '../core/prompts/words.ts';
import { flat } from '../core/text/words.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { groupsOf, judged, remembered, together } from '../core/verdicts/judged.ts';
import type { Verdicts } from '../core/verdicts/verdicts.ts';
import { verdictLine } from '../core/verdicts/verdicts.ts';
import type { Outside } from '../ports/outside.ts';
import { confirmed } from './confirmed.ts';
import type { Change } from './find-change.ts';

const AT_ONCE = 12;

// Which words are old and which are newer has to show, or a helper takes one for the other.
function asideItem(one: Cut, now: Change['now']): Item {
  const shown = one.why === 'answer' ? null : (now.sources.get(one.source)?.answers ?? null);
  const { why } = one;
  if (typeof why !== 'object' || why === null || 'asks' in why) return cutItem(one.source, one.quote, whyText(one, now), shown);
  return takenBackItem(one.source, { quote: one.quote, shown }, { quote: why.quote, shown: now.sources.get(why.source)?.answers ?? 'nothing that is written down' });
}

function whyText({ why }: Cut, { graph, sources }: Change['now']): string {
  if (typeof why === 'object' && why !== null && 'asks' in why) return `waiting for the answer to this question: ${flat(graph.get(why.asks)?.asks?.text ?? '')}`;
  return typeof why === 'object' && why !== null ? `taken back by newer words: ${why.quote}, an answer to: ${flat(sources.get(why.source)?.answers ?? 'nothing that is written down')}` : (why ?? '');
}

// Everything the change wrote down from people's words: sentences, what was put aside, and what people are said to have accepted.
function itemsOf({ before, now, touched, full }: Change): Item[] {
  const fresh = (one: Cut): boolean => full || !before.cuts.some((old) => old.source === one.source && old.quote === one.quote && whyText(old, before) === whyText(one, now));
  const own = (one: Sentence): boolean => touched.has(one.name);
  const stories = now.stories.filter((one) => one.yes !== null && (full || !before.stories.some((old) => old.yes === one.yes && old.story === one.story)));
  const dropped = now.settings.agreed;
  return [
    ...[...now.graph.values()].filter(own).map((one) => sentenceItem(one, now.graph, now.sources)),
    ...now.cuts.filter(fresh).map((one) => asideItem(one, now)),
    ...stories.map((one) => yesItem(`story of ${one.of}`, one.story, now.sources.get(one.yes ?? '')?.words ?? '')),
    ...(dropped === null || JSON.stringify(dropped) === JSON.stringify(before.settings.agreed) ? [] : [yesItem('covers', `From now on only these files are held against what was agreed: ${now.settings.covers.join(', ')}. Before: ${before.settings.covers.join(', ')}`, dropped.quote)]),
  ];
}

// Do the sentences say what people said, and did people really say yes?
export async function readWords(outside: Outside, change: Change, verdicts: Verdicts): Promise<Judged> {
  const { now } = change;
  const { ask, known } = remembered(itemsOf(change).map((item) => ({ item, line: verdictLine('words', item.text) })), verdicts);
  const read = await Promise.all(groupsOf(ask, AT_ONCE).map(async (group) => {
    const prompt = wordsPrompt(group.map(({ item }) => item), now.terms);
    const found = jsonIn((await outside.models.ask({ who: 'strong', shape: 'list', fits: (one) => pointsAt(one, group.length), system: 'You compare what was written down with what people said.', prompt })) ?? '', '[');
    if (!pointsAt(found, group.length)) return judged({ silent: group.map(({ item }) => item.where) });
    return confirmed(outside, prompt, (found as { n: number; why?: unknown }[]).map(({ n, why }) => ({ n, text: word(why) })), group.map(({ item, line }) => ({
      line, where: item.where,
      fault: (why) => ({ kind: 'not said so', where: item.where, why, next: 'write what was said; what you decided goes under chosen, and needs a yes that is one' }),
    })));
  }));
  return together([known, ...read]);
}
