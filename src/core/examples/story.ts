import { parsePlace, placeText } from '../places/place.ts';
import { shortHash } from '../text/hash.ts';
import { Stopped } from '../report/fault.ts';
import type { Call, Result } from './example.ts';

// Something that happened, with its result, told to a person. Once accepted it guards every later change.
export interface Story extends Call {
  area: string;
  of: string;
  story: string;
  result: Result;
  // The source that holds the yes. Null while the story waits for one.
  yes: string | null;
}

export function readStories(area: string, text: string): Story[] {
  return text.split('\n').filter((line) => line.trim() !== '').map((line, index) => {
    try {
      const { of, story, at, args, gives, throws, yes } = JSON.parse(line) as { of: string; story: string; at: string; args: unknown[]; gives?: unknown; throws?: string; yes?: string };
      return { area, of, story, at: parsePlace(at), args, result: throws === undefined ? { gives } : { throws }, yes: yes ?? null };
    } catch (error) {
      throw new Stopped({ kind: 'stories', where: `${area}.jsonl`, why: `line ${index + 1}: ${String(error)}`, next: 'correct the line, or show the stories again' });
    }
  });
}

export function storiesText(stories: readonly Story[]): string {
  return stories.map(({ of, story, at, args, result, yes }) => `${JSON.stringify({ of, story, at: placeText(at), args, ...result, ...(yes === null ? {} : { yes }) })}\n`).join('');
}

// Names one set of waiting stories, so that a yes counts only for the set that was shown.
export function setOf(area: string, waiting: readonly Story[]): string {
  return `${area}-${shortHash(storiesText(waiting))}`;
}
