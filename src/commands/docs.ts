import type { Answer } from '../core/report/fault.ts';
import { nearest } from '../core/text/words.ts';

// The page of the commands, or the part of it under one title.
export async function docs(page: string, topic: string): Promise<Answer> {
  const parts = page.split(/\n(?=## )/);
  const title = (part: string): string => part.split('\n')[0]?.replace(/^#+ /, '') ?? '';
  if (topic === '') return { text: page, exit: 0 };
  const found = parts.find((part) => title(part).toLowerCase().replace(/^whycheck /, '').startsWith(topic.toLowerCase()));
  if (found !== undefined) return { text: `${found.trim()}\n`, exit: 0 };
  return { text: `whycheck: there is no page about ${topic}; the nearest is ${nearest(topic, parts.map(title), 1)[0] ?? ''}\n`, exit: 2 };
}
