import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';

// Where the program is missing, a person commits by hand, and CI is the gate.
const GATE = `# whycheck: what is committed is what was agreed
if command -v whycheck > /dev/null 2>&1; then
  whycheck check --commit || exit 1
else
  echo "whycheck is not on PATH, so this commit was not checked here" >&2
fi
`;

export async function hook({ git }: Outside): Promise<Answer> {
  const found = await git.commitHook();
  if (found.text?.includes('whycheck check --commit')) return { text: `whycheck: the gate before a commit is set in ${found.path}\n`, exit: 0 };
  if (found.text !== null) throw new Stopped({ kind: 'hook', where: found.path, why: 'there is another hook already', next: `add these lines to it:\n${GATE}` });
  await git.setCommitHook(`#!/bin/sh\n${GATE}`);
  return { text: `made      ${found.path}\nfrom now  a commit passes only when whycheck check does\n`, exit: 0 };
}
