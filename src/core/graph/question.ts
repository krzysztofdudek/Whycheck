export interface Choice {
  choice: string;
  means: string;
}

// What a person is asked, with all they need to answer it without opening anything else.
export interface Question {
  text: string;
  context: string | null;
  options: readonly Choice[];
  recommend: { choice: string; because: string } | null;
  // What cannot go on without the answer.
  stands: string | null;
  until: string | null;
}

const KEYS = ['text', 'context', 'options', 'recommend', 'stands', 'until'];

type Read = { question: Question } | { problem: string; next: string };

function pair<A extends string, B extends string>(value: unknown, first: A, second: B): Record<A | B, string> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.keys(value).some((key) => key !== first && key !== second)) return null;
  const { [first]: one, [second]: two } = value as Record<string, unknown>;
  return typeof one !== 'string' || typeof two !== 'string' || one.trim() === '' || two.trim() === '' ? null : ({ [first]: one, [second]: two } as Record<A | B, string>);
}

export function readQuestion(value: unknown): Read {
  const all = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const odd = Object.keys(all).find((key) => !KEYS.includes(key));
  if (odd !== undefined) return { problem: `"${odd}" is not a key of a question`, next: `write ${KEYS.join(', ')}` };
  const [text, context, stands, until] = ['text', 'context', 'stands', 'until'].map((key) => all[key] ?? null);
  if (typeof text !== 'string' || text.trim() === '') return { problem: 'a question has no text', next: 'write asks: { text: "From when is it night?" }' };
  if ([context, stands, until].some((one) => one !== null && typeof one !== 'string')) return { problem: 'context, stands or until of a question is no text', next: 'write it as one text, in quotes when it holds a colon' };
  const options = all.options === undefined ? [] : Array.isArray(all.options) ? all.options.map((one) => pair(one, 'choice', 'means')) : [null];
  if (options.includes(null)) return { problem: 'an option of a question does not hold its choice and what it means', next: 'write options: [{ choice: "From ten", means: "…" }, …]' };
  const recommend = all.recommend === undefined ? null : pair(all.recommend, 'choice', 'because');
  if (all.recommend !== undefined && !options.some((one) => one?.choice === recommend?.choice)) return { problem: 'what a question recommends is none of its options, or has no reason', next: 'write recommend: { choice: <one of the options>, because: "…" }' };
  return { question: { text, context, options: options as Choice[], recommend, stands, until } as Question };
}
