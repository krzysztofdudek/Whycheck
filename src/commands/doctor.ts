import type { Answer } from '../core/report/fault.ts';
import { columns } from '../core/report/fault.ts';
import { counted } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { CUT_SHORT } from '../core/sieve/questions.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

// Tries each thing outside that Whycheck needs, and says what is missing without it.
export async function doctor(outside: Outside): Promise<Answer> {
  const { settings, graph, areas } = openWorld(outside.files, TOP);
  const [gate, base, decision] = await Promise.all([
    outside.git.commitHook(),
    outside.git.base(null),
    settings.private || settings.decisions.provider === 'none' ? null : outside.sieve.ask(settings.decisions.model, { message: 'We close at five.' }, { cut: CUT_SHORT }),
  ]);
  const rows = [
    ['graph', `${counted(graph.size, 'sentence')}, ${counted(areas.length, 'area')} with a contract`],
    ['git', base === null ? 'no commit yet, so everything counts as new' : `a change is measured from ${base.slice(0, 8)}`],
    ['decision model', settings.private ? 'not asked, the product is private' : settings.decisions.provider === 'none' ? 'none is set, so nobody sees when an answer is only promised' : decision === null ? `no answer from ${settings.decisions.provider}, so nobody sees when an answer is only promised; it takes SUBQ_API_KEY, or WHYCHECK_DECISIONS_ENDPOINT with the address of a gateway` : `${settings.decisions.provider} answers`],
    ['gate', settings.gate !== null ? `${settings.gate}, where the repository runs check itself` : gate.text?.includes('whycheck check --commit') ? 'a commit passes only when check does' : 'NOT SET: whycheck hook sets it'],
  ];
  return { text: `${columns(rows)}\n`, exit: 0 };
}
