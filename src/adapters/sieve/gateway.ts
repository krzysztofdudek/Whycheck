import { slots } from '../../core/flow/slots.ts';
import type { Sieve } from '../../ports/sieve.ts';

const LONGEST = 40_000;
const TRIES = 3;
const AT_ONCE = 12;

export function openSieve(address: string | undefined): Sieve {
  const inTurn = slots(AT_ONCE);
  const once: Sieve['ask'] = async (model, state, questions) => {
    const asked = Object.fromEntries(Object.entries(questions).map(([name, { asks, yes, no }]) => [name, { type: 'noul', instructions: asks, criteria: { true: yes, false: no } }]));
    try {
      const answer = await fetch(`${address}/v1/systemone`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, state, questions: asked }), signal: AbortSignal.timeout(LONGEST) });
      if (!answer.ok) return null;
      const { answers } = (await answer.json()) as { answers: Record<string, { noul: number }> };
      const read = Object.keys(questions).map((name) => [name, answers[name]?.noul] as const);
      return read.every((one): one is [string, number] => typeof one[1] === 'number') ? Object.fromEntries(read) : null;
    } catch {
      // Out of reach or too slow: no answer, and a stronger model judges.
      return null;
    }
  };
  return {
    ask: async (...question) => {
      if (address === undefined) return null;
      return inTurn(async () => {
        for (let attempt = 0; attempt < TRIES; attempt++) {
          const answer = await once(...question);
          if (answer !== null) return answer;
        }
        return null;
      });
    },
  };
}
