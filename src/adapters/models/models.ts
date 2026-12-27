import { setTimeout as pause } from 'node:timers/promises';
import { slots } from '../../core/flow/slots.ts';
import type { Models, Question } from '../../ports/models.ts';
import type { Env } from '../processes/find-program.ts';
import { hide } from './keys.ts';
import { PROGRAMS } from './programs.ts';
import type { Asked, Own, Provider } from './provider.ts';
import { openProgram } from './run-program.ts';
import { SERVICES, openService } from './services.ts';

const LONGEST = 240_000;
const AT_ONCE = 16;
const PAUSE = 2_000;
const LONGEST_REASON = 300;
const NOTHING_ELSE = 'You answer with exactly what is asked and nothing else.';

const OWN: Own = { endpoint: 'WHYCHECK_ENDPOINT', key: 'WHYCHECK_KEY', hidden: ['WHYCHECK_DECISIONS_ENDPOINT', 'WHYCHECK_DECISIONS_KEY', 'SUBQ_API_KEY'] };

function openProvider(name: string, env: Env): Provider {
  const [program, service] = [PROGRAMS[name], SERVICES[name]];
  // The mark keeps the hook of Whycheck quiet inside a question of Whycheck.
  if (program !== undefined) return openProgram(program, { ...env, WHYCHECK_INSIDE: '1' }, OWN);
  if (service !== undefined) return openService(service, env, OWN);
  return { keys: [], ask: async () => ({ failure: `there is no provider ${name}`, then: 'final' }) };
}

// provider is asked for with the first question, because the settings may be wrong or missing in a command that needs no model.
export function openModels(provider: () => string, env: Env): Models {
  const inTurn = slots(AT_ONCE);
  let opened: Provider | undefined;
  let failure: string | null = null;
  const once = async (question: Question): Promise<Asked> => {
    opened ??= openProvider(provider(), env);
    const asked = await opened.ask({ ...question, system: `${question.system}\n\n${NOTHING_ELSE}` }, LONGEST);
    if ('failure' in asked) failure = hide(asked.failure, opened.keys).slice(0, LONGEST_REASON);
    return asked;
  };
  return {
    problem: () => failure,
    ask: (question) => inTurn(async () => {
      let asked = await once(question);
      if ('failure' in asked && asked.then === 'rate') await pause(PAUSE);
      if ('failure' in asked && asked.then !== 'final') asked = await once(question);
      return 'answer' in asked ? asked.answer : null;
    }),
  };
}
