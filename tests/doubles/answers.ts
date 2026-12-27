import type { Question } from '../../src/ports/models.ts';

export type Answers = (question: Question) => string | null;

const PARTS = {
  words: 'Each of these was written down from what people said',
  together: '1. exclude:',
  lines: 'Which NEW lines do something beyond',
  build: 'Write one JavaScript ES module',
  insides: 'Find what this code does beyond the sentences',
  kept: 'what a single run does not show',
  assistant: 'The assistant answered',
  terms: 'must not decide anything',
  confirm: 'Somebody was asked this:',
  aside: 'A person was shown it and answered',
};

const NOTHING: Readonly<Record<keyof typeof PARTS, string>> = {
  words: '[]', together: '{"exclude":[],"open":[],"calls":[]}', lines: '[]', build: '```js\nexport const none = 1;\n```', insides: '[]', kept: '[]', assistant: '{"breaks":false,"why":""}', terms: '[]', confirm: '{"right":true}', aside: '{"right":true}',
};

// A confirmation holds the question it is about, so it is looked for first.
export function kindOf({ prompt }: Question): keyof typeof PARTS {
  const kinds = Object.keys(PARTS) as (keyof typeof PARTS)[];
  return prompt.startsWith(PARTS.confirm) ? 'confirm' : (kinds.find((kind) => kind !== 'confirm' && prompt.includes(PARTS[kind])) ?? 'confirm');
}

// Helpers that find nothing wrong, except where a test says what they answer.
export function answers(said: Partial<Record<keyof typeof PARTS, string>> = {}): Answers {
  return (question) => said[kindOf(question)] ?? NOTHING[kindOf(question)];
}
