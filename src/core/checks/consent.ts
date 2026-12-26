import type { Sentence } from '../graph/sentence.ts';
import type { Fault } from '../report/fault.ts';
import { shortHash } from '../text/hash.ts';
import { cut, flat } from '../text/words.ts';

export function approvedHash({ text, chosen }: Sentence): string {
  return shortHash(JSON.stringify([text, chosen]));
}

export function hasConsent(sentence: Sentence): boolean {
  return sentence.chosen === null || sentence.agreed?.of === approvedHash(sentence);
}

export function withoutConsent(sentences: readonly Sentence[]): Fault[] {
  return sentences.filter((one) => !hasConsent(one)).map(({ name, chosen, agreed }) => ({
    kind: 'no yes',
    where: name,
    why: agreed === null ? `the agent chose "${cut(flat(chosen ?? ''), 160)}", and nobody approved it` : 'the yes was given for another text',
    next: 'show it to a person, then whycheck agree',
  }));
}
