import { jsonIn } from '../core/prompts/answer.ts';
import { confirmPrompt, isConfirmed } from '../core/prompts/confirm.ts';
import type { Fault } from '../core/report/fault.ts';
import type { Judged } from '../core/verdicts/judged.ts';
import { judged, together } from '../core/verdicts/judged.ts';
import type { Outside } from '../ports/outside.ts';

interface Found {
  n: number;
  text: string;
}

interface Asked {
  where: string;
  line: string;
  fault(why: string): Fault;
}

// A finding counts when somebody else, who sees the same question, says that it is right. What nobody found fault with has passed.
export async function confirmed({ models }: Outside, prompt: string, found: readonly Found[], asked: readonly Asked[]): Promise<Judged> {
  const said = await Promise.all(found.map(async ({ text }) => jsonIn((await models.ask({ who: 'strong', shape: 'object', fits: isConfirmed, system: 'You check the finding of another reader.', prompt: confirmPrompt(prompt, text) })) ?? '', '{')));
  return together(asked.map(({ where, line, fault }, index) => {
    const own = found.map((one, at) => ({ one, answer: said[at] })).filter(({ one }) => one.n === index);
    if (own.some(({ answer }) => !isConfirmed(answer))) return judged({ silent: [where] });
    const faults = own.filter(({ answer }) => isConfirmed(answer) && answer.right).map(({ one }) => fault(one.text));
    return faults.length === 0 ? judged({ passed: [line] }) : judged({ faults, failed: [[line, faults]] });
  }));
}
