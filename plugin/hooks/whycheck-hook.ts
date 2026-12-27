import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, dirname, isAbsolute, join } from 'node:path';

interface Given {
  cwd?: string;
  prompt?: string;
  last_assistant_message?: string | null;
  // Set when the agent goes on because a hook sent it back.
  stop_hook_active?: boolean;
  // Cursor, which runs the hooks of the plugin for Claude Code, names the folder so.
  workspace_roots?: string[];
}

// What Antigravity gives, in its own words.
interface FromAntigravity {
  cwd?: string;
  workspacePaths?: string[];
  lastUserInput?: string;
  // Counts the calls of the model in one turn, from 0.
  invocationNum?: number;
  conversationId?: string;
  rootConversationId?: string;
  terminationReason?: string;
  fullyIdle?: boolean;
  continuationActive?: boolean;
}

const WINDOWS = process.platform === 'win32';

// The program that npm installed. Only PATH is looked through, never the folder of the product, where anybody could have put one.
function program(): string | undefined {
  const folders = (process.env.PATH ?? process.env.Path ?? '').split(delimiter).filter((folder) => isAbsolute(folder));
  return folders.map((folder) => join(folder, WINDOWS ? 'whycheck.cmd' : 'whycheck')).find((path) => existsSync(path));
}

function folderOf({ cwd, workspace_roots: roots }: Given): string {
  return cwd ?? roots?.[0] ?? process.cwd();
}

function whycheck(args: string[], given: Given, input = ''): { said: string; exit: number | null } {
  const path = program();
  if (path === undefined) return { said: '', exit: null };
  // Windows starts a .cmd only through its shell. The arguments are words of this file and need no quoting.
  const [command, rest] = WINDOWS ? [[`"${path}"`, ...args].join(' '), []] : [path, args];
  const { stdout, stderr, status } = spawnSync(command, rest, { cwd: folderOf(given), input, encoding: 'utf8', shell: WINDOWS });
  return { said: `${stdout ?? ''}${stderr ?? ''}`, exit: status };
}

function hasGraph(folder: string): boolean {
  return existsSync(join(folder, '.whycheck')) || (dirname(folder) !== folder && hasGraph(dirname(folder)));
}

const MISSING = 'This repository holds a graph of Whycheck in .whycheck/, which says how the product works, and the command whycheck is not on PATH. Tell the person so in your first answer: npm install --global whycheck, and then a new session. Until then read .whycheck/graph/ before you say or change anything about how the product works, and say that nothing was checked.';

function onMessage(given: Given): string {
  const { prompt = '' } = given;
  return prompt.trim() === '' || prompt.startsWith('/') ? '' : whycheck(['prime', '--message'], given).said;
}

function onStart(given: Given): string {
  if (program() === undefined) return hasGraph(folderOf(given)) ? MISSING : '';
  return whycheck(['prime'], given).said;
}

// Sends the agent back once, for an answer that is only promised or for code that nobody asked for. A fault of Whycheck does not hold it up.
function onEnd(given: Given): void {
  const { stop_hook_active: again, last_assistant_message: message } = given;
  if (again === true) return;
  const { said: reason, exit } = whycheck(['ended'], given, message ?? '');
  if (exit === 1) print({ decision: 'block', reason });
}

function print(value: unknown): void {
  process.stdout.write(JSON.stringify(value));
}

// Antigravity has no event for a message of the person, so the first call of the model in a turn stands for it. A helper gets nothing, because it sees only its question.
function respondToAntigravity(event: string | undefined, from: FromAntigravity): void {
  const { cwd, workspacePaths, lastUserInput: prompt = '', invocationNum = 0, conversationId, rootConversationId = conversationId } = from;
  const folder = cwd || workspacePaths?.[0];
  if (folder === undefined || conversationId !== rootConversationId) return print({});
  const given: Given = { cwd: folder, prompt };
  if (event === 'end') {
    if (from.terminationReason !== 'NO_TOOL_CALL' || from.fullyIdle === false || from.continuationActive === true) return print({});
    // It does not give the last message, so only the code is looked at.
    const { said: reason, exit } = whycheck(['ended'], given);
    return print(exit === 1 ? { decision: 'continue', reason } : {});
  }
  const text = event === 'message' ? (invocationNum === 0 ? onMessage(given) : '') : onStart(given);
  print(text === '' ? {} : { injectSteps: [{ systemMessage: { systemMessage: text } }] });
}

function respond(event: string | undefined, host: string | undefined): void {
  const given = JSON.parse(readFileSync(0, 'utf8')) as Given;
  if (host === 'antigravity') return respondToAntigravity(event, given as FromAntigravity);
  if (event === 'end') return onEnd(given);
  const text = event === 'message' ? onMessage(given) : onStart(given);
  const added = { hookEventName: event === 'message' ? 'UserPromptSubmit' : 'SessionStart', additionalContext: text };
  if (text !== '') print(host === 'copilot' ? { additionalContext: text } : { hookSpecificOutput: added });
}

respond(process.argv[2], process.argv[3]);
