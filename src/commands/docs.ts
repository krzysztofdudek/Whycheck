import type { Answer } from '../core/report/fault.ts';
import type { Topic } from '../core/report/pages.ts';
import { fitChangelog, forTerminal, topicList } from '../core/report/pages.ts';
import { nearest } from '../core/text/words.ts';

// read gives a file of the folder docs in the package.
export async function docs(read: (file: string) => string, topic: string): Promise<Answer> {
  const topics = JSON.parse(read('topics.json')) as Topic[];
  if (topic === '') return { text: topicList(topics), exit: 0 };
  if (!topics.some(({ id }) => id === topic)) return { text: `whycheck: there is no topic ${topic}; the nearest is ${nearest(topic, topics.map(({ id }) => id), 1)[0] ?? ''}, and whycheck docs lists them all\n`, exit: 2 };
  const page = forTerminal(read(`${topic}.md`), topics);
  return { text: topic === 'changelog' ? fitChangelog(page) : page, exit: 0 };
}
