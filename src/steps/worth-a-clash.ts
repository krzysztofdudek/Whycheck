import { worthPrompt } from '../core/prompts/clash.ts';
import type { Settings } from '../core/settings/settings.ts';
import type { Models } from '../ports/models.ts';

// Only a clear no lets a message pass; without an answer it is held against the graph.
export async function worthAClash(models: Models, { models: { read } }: Settings, words: string, talk: string): Promise<boolean> {
  const answer = await models.ask({ model: read, effort: 'low', system: 'You sort messages.', prompt: worthPrompt(words, talk) });
  return !/^\W*no\b/i.test(answer ?? '');
}
