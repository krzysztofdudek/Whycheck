import { slots } from '../../core/flow/slots.ts';
import type { SieveQuestion } from '../../core/sieve/questions.ts';
import type { Sieve } from '../../ports/sieve.ts';
import type { Service } from '../models/keys.ts';
import { addressOf } from '../models/keys.ts';
import { post } from '../models/post.ts';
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
    name: 'subq', url: 'https://api.subq.ai/v1', variable: 'SUBQ_API_KEY', keyless: false,
    path: '/systemone',
    body: (model, state, questions) => ({ model, state, questions: Object.fromEntries(Object.entries(questions).map(([name, { asks, yes, no }]) => [name, { type: 'noul', instructions: asks, criteria: { true: yes, false: no } }])) }),
    read: (body, name) => (body as { answers?: Record<string, { noul?: unknown }> }).answers?.[name]?.noul,
  },
};

export function openSieve(provider: () => string, env: Env): Sieve {
  const inTurn = slots(AT_ONCE);
  const once = async (...[model, state, questions]: Parameters<Sieve['ask']>): ReturnType<Sieve['ask']> => {
    const kind = KINDS[provider()];
    if (kind === undefined) return null;
    const address = addressOf(kind, env, OWN);
    if ('problem' in address) return null;
    const posted = await post(`${address.url}${kind.path}`, address.key === null ? {} : { authorization: `Bearer ${address.key}` }, kind.body(model, state, questions), LONGEST);
    if ('failure' in posted) return null;
    const read = Object.keys(questions).map((name) => [name, kind.read(posted.body, name)] as const);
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
