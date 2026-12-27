import { slots } from '../../core/flow/slots.ts';
import type { SieveQuestion } from '../../core/sieve/questions.ts';
import type { Sieve } from '../../ports/sieve.ts';
import type { Service } from './keys.ts';
import { addressOf } from './keys.ts';
import type { Env } from '../processes/find-program.ts';

const LONGEST = 40_000;
const TRIES = 3;
const AT_ONCE = 12;

const OWN = { endpoint: 'WHYCHECK_DECISIONS_ENDPOINT', key: 'WHYCHECK_DECISIONS_KEY' };

type Questions = Readonly<Record<string, SieveQuestion>>;

// How one maker of decision models is asked. Another maker is another entry here, its name in the settings, and its weights.
interface Kind extends Service {
  path: string;
  body(model: string, state: unknown, questions: Questions): unknown;
  // How sure it is of a yes to one question.
  read(body: unknown, name: string): unknown;
}

const KINDS: Readonly<Record<string, Kind>> = {
  subq: {
    name: 'subq', url: 'https://api.subq.ai/v1', variable: 'SUBQ_API_KEY',
    path: '/systemone',
    body: (model, state, questions) => ({ model, state, questions: Object.fromEntries(Object.entries(questions).map(([name, { asks, yes, no }]) => [name, { type: 'noul', instructions: asks, criteria: { true: yes, false: no } }])) }),
    read: (body, name) => (body as { answers?: Record<string, { noul?: unknown }> }).answers?.[name]?.noul,
  },
};

// A redirect is not followed, because the key would go to an address nobody named.
async function post(url: string, key: string | null, body: unknown): Promise<unknown> {
  try {
    const reply = await fetch(url, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', ...(key === null ? {} : { authorization: `Bearer ${key}` }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(LONGEST) });
    return reply.ok ? ((await reply.json()) as unknown) : null;
  } catch {
    // Out of reach or too slow: no answer, and the question waits for a stronger model.
    return null;
  }
}

export function openSieve(provider: () => string, env: Env): Sieve {
  const inTurn = slots(AT_ONCE);
  const once = async (...[model, state, questions]: Parameters<Sieve['ask']>): ReturnType<Sieve['ask']> => {
    const kind = KINDS[provider()];
    if (kind === undefined) return null;
    const address = addressOf(kind, env, OWN);
    if ('problem' in address) return null;
    const said = await post(`${address.url}${kind.path}`, address.key, kind.body(model, state, questions));
    if (said === null) return null;
    const read = Object.keys(questions).map((name) => [name, kind.read(said, name)] as const);
    return read.every((one): one is [string, number] => typeof one[1] === 'number') ? Object.fromEntries(read) : null;
  };
  return {
    ask: (...question) => inTurn(async () => {
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const answer = await once(...question);
        if (answer !== null) return answer;
      }
      return null;
    }),
  };
}
