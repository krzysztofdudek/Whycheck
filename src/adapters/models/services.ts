import type { Question } from '../../ports/models.ts';
import type { Env } from '../processes/find-program.ts';
import type { Service } from './keys.ts';
import { addressOf } from './keys.ts';
import { post } from './post.ts';
import type { Own, Provider } from './provider.ts';

const LONGEST_ANSWER = 32_000;

type Json = Readonly<Record<string, unknown>>;

interface Kind extends Service {
  path(model: string): string;
  headers(key: string | null): Record<string, string>;
  body(question: Question): Json;
  // Null when the answer was cut or refused.
  read(body: Json): string | null;
}

function at(value: unknown, ...path: (string | number)[]): unknown {
  return path.reduce<unknown>((one, key) => (typeof one === 'object' && one !== null ? (one as Record<string | number, unknown>)[key] : undefined), value);
}

function textsIn(parts: unknown, keep: (part: unknown) => boolean): string | null {
  if (!Array.isArray(parts)) return null;
  return parts.filter(keep).map((part) => at(part, 'text')).filter((text) => typeof text === 'string').join('');
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

const bearer: Kind['headers'] = (key) => (key === null ? {} : { authorization: `Bearer ${key}` });

const chat = {
  path: () => '/chat/completions',
  headers: bearer,
  body: ({ model, system, prompt }: Question): Json => ({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
  read: (body: Json) => (at(body, 'choices', 0, 'finish_reason') === 'length' ? null : text(at(body, 'choices', 0, 'message', 'content'))),
};

export const SERVICES: Readonly<Record<string, Kind>> = {
  anthropic: {
    name: 'anthropic', url: 'https://api.anthropic.com/v1', variable: 'ANTHROPIC_API_KEY', keyless: false,
    path: () => '/messages',
    headers: (key) => ({ 'anthropic-version': '2023-06-01', ...(key === null ? {} : { 'x-api-key': key }) }),
    body: ({ model, effort, system, prompt }) => ({ model, max_tokens: LONGEST_ANSWER, output_config: { effort }, system, messages: [{ role: 'user', content: prompt }] }),
    read: (body) => (body.stop_reason === 'end_turn' ? textsIn(body.content, (part) => at(part, 'type') === 'text') : null),
  },
  openai: { ...chat, name: 'openai', url: 'https://api.openai.com/v1', variable: 'OPENAI_API_KEY', keyless: false, body: (question) => ({ ...chat.body(question), reasoning_effort: question.effort }) },
  'openai-compatible': { ...chat, name: 'openai-compatible', url: null, variable: null, keyless: true },
  google: {
    name: 'google', url: 'https://generativelanguage.googleapis.com/v1beta', variable: 'GOOGLE_API_KEY', keyless: false,
    path: (model) => `/models/${encodeURIComponent(model)}:generateContent`,
    headers: (key) => (key === null ? {} : { 'x-goog-api-key': key }),
    body: ({ effort, system, prompt }) => ({ generationConfig: { thinkingConfig: { thinkingLevel: effort } }, systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
    read: (body) => (at(body, 'candidates', 0, 'finishReason') === 'STOP' ? textsIn(at(body, 'candidates', 0, 'content', 'parts'), (part) => at(part, 'thought') !== true) : null),
  },
  ollama: {
    name: 'ollama', url: 'http://localhost:11434', variable: null, keyless: true,
    path: () => '/api/chat',
    headers: bearer,
    body: ({ model, system, prompt }) => ({ model, stream: false, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
    read: (body) => (at(body, 'done_reason') === 'length' ? null : text(at(body, 'message', 'content'))),
  },
};

export function openService(kind: Kind, env: Env, own: Own): Provider {
  const address = addressOf(kind, env, own);
  if ('problem' in address) return { keys: [], ask: async () => ({ failure: address.problem, then: 'final' }) };
  const { url, key } = address;
  return {
    keys: key === null ? [] : [key],
    ask: async (question, limit) => {
      const posted = await post(`${url}${kind.path(question.model)}`, kind.headers(key), kind.body(question), limit);
      if ('failure' in posted) return posted;
      const answer = kind.read((posted.body ?? {}) as Json);
      return answer === null ? { failure: `${kind.name} gave no whole answer` } : { answer };
    },
  };
}
