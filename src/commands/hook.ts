import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';

const CHECK = 'whycheck check --commit';

// Git runs a hook with sh on every system, and between single quotes sh changes nothing, not even a backslash of Windows.
function checkOf(scope: string | null): string {
  return scope === null ? CHECK : `${CHECK} --scope '${scope.replaceAll("'", "'\\''")}'`;
}

// Where the program is missing, a person commits by hand, and CI is the gate.
function gateOf(line: string): string {
  return `# whycheck: what is committed is what was agreed
if command -v whycheck > /dev/null 2>&1; then
  ${line} || exit 1
else
  echo "whycheck is not on PATH, so this commit was not checked here" >&2
fi
`;
}

const alone = (line: string): string => `#!/bin/sh\n${gateOf(line)}`;

// Is all of the hook Whycheck's own, whichever graph it checks?
function isOwnHook(text: string): boolean {
  const line = text.split('\n').map((one) => one.trim()).find((one) => one.startsWith(CHECK));
  return line !== undefined && text === alone(line.replace(/ \|\| exit 1$/, ''));
}

export async function hook({ git }: Outside, scope: string | null): Promise<Answer> {
  const line = checkOf(scope);
  const { path, text } = await git.commitHook();
  const isOwn = text !== null && isOwnHook(text);
  if (text === alone(line) || (!isOwn && text?.includes(line))) return { text: `whycheck: the gate before a commit is set in ${path}\n`, exit: 0 };
  if (text !== null && !isOwn) throw new Stopped({ kind: 'hook', where: path, why: 'there is another hook already', next: `${text.includes(CHECK) ? "put these lines in place of Whycheck's" : 'add these lines to it'}:\n${gateOf(line)}` });
  await git.setCommitHook(alone(line));
  return { text: `made      ${path}\nfrom now  a commit passes only when whycheck check does\n`, exit: 0 };
}
