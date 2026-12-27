import { join } from 'node:path';
import type { Question } from '../../ports/models.ts';

export interface Kind {
  // The name of the program, as it is typed.
  name: string;
  // The variables it documents for its own sign-in.
  signIn: readonly string[];
  // Files that are laid beside the question, in the folder of the call.
  files?: (question: Question) => Readonly<Record<string, string>>;
  // servers are the MCP servers of the person, each of which has to be switched off by its name.
  args: (question: Question, folder: string, servers: readonly string[]) => string[];
  input: (question: Question) => string;
  read: (said: string) => string | null;
  servers?: { args: readonly string[]; read: (said: string) => string[] };
}

const both = ({ system, prompt }: Question): string => `${system}\n\n${prompt}`;
const plain = (said: string): string | null => (said.trim() === '' ? null : said);

// A setting of codex is split at every dot, so a server with another name cannot be switched off for one call.
const SERVER = /^[\w-]+$/;

function codexServers(said: string): string[] {
  const on = (JSON.parse(said) as { name: string; enabled?: boolean }[]).filter(({ enabled }) => enabled !== false).map(({ name }) => name);
  const odd = on.find((name) => !SERVER.test(name));
  if (odd !== undefined) throw new Error(`the MCP server ${odd} cannot be switched off; rename it with letters, digits, _ and -`);
  return on;
}

function claudeResult(said: string): string | null {
  try {
    const { result, is_error: failed } = JSON.parse(said) as { result?: unknown; is_error?: boolean };
    return typeof result === 'string' && failed !== true ? result : null;
  } catch {
    // The program ended without its JSON, so there is no answer.
    return null;
  }
}

const NOTHING = 'no-such-name';

export const PROGRAMS: Readonly<Record<string, Kind>> = {
  'claude-code': {
    name: 'claude',
    signIn: ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN'],
    files: ({ system }) => ({ 'system.txt': system }),
    args: ({ model, effort }, folder) => ['-p', '--model', model, '--effort', effort, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--output-format', 'json', '--system-prompt-file', join(folder, 'system.txt')],
    input: ({ prompt }) => prompt,
    read: claudeResult,
  },
  codex: {
    name: 'codex',
    signIn: ['OPENAI_API_KEY', 'CODEX_API_KEY'],
    args: ({ model, effort }, _, servers) => [
      'exec', '--skip-git-repo-check', '--sandbox', 'read-only', '--ephemeral', '--ignore-rules', '--color', 'never',
      ...['shell_tool', 'view_image', 'multi_agent', 'goals', 'hooks', 'plugins', 'apps'].flatMap((one) => ['--disable', one]),
      '-c', 'web_search=disabled', '-c', `model_reasoning_effort=${effort}`, ...servers.flatMap((one) => ['-c', `mcp_servers.${one}.enabled=false`]), '--model', model, '-',
    ],
    input: both,
    read: plain,
    // Without the plugins, as in the question itself: codex refuses to switch off a server that only a plugin brings.
    servers: { args: ['mcp', 'list', '--json', '--disable', 'plugins'], read: codexServers },
  },
  'gemini-cli': {
    name: 'gemini',
    signIn: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    files: () => ({ 'no-tools.toml': '[[rule]]\ntoolName = "*"\ndecision = "deny"\npriority = 999\n' }),
    args: ({ model }, folder) => ['--output-format', 'text', '--model', model, '--skip-trust', '--approval-mode', 'plan', '--extensions', 'none', '--allowed-mcp-server-names', NOTHING, '--policy', join(folder, 'no-tools.toml')],
    input: both,
    read: plain,
  },
  'copilot-cli': {
    name: 'copilot',
    signIn: ['COPILOT_GITHUB_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN', 'COPILOT_PROVIDER_API_KEY', 'COPILOT_PROVIDER_API_KEY_COMMAND', 'COPILOT_PROVIDER_BEARER_TOKEN'],
    // An empty list of tools would be passed over, and a name that no tool has leaves none.
    args: ({ model, effort }, _, servers) => ['--silent', '--no-ask-user', '--no-custom-instructions', '--disable-builtin-mcps', ...servers.flatMap((one) => ['--disable-mcp-server', one]), `--available-tools=${NOTHING}`, '--disallow-temp-dir', '--no-auto-update', '--reasoning-effort', effort, '--model', model],
    input: both,
    read: plain,
    servers: { args: ['mcp', 'list', '--json'], read: (said) => Object.entries((JSON.parse(said) as { mcpServers: Record<string, { enabled?: boolean }> }).mcpServers).filter(([, { enabled }]) => enabled !== false).map(([name]) => name) },
  },
};
