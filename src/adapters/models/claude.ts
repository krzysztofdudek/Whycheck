import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { slots } from '../../core/flow/slots.ts';
import type { Models, Question } from '../../ports/models.ts';

const LONGEST = 240_000;
const AT_ONCE = 16;
const NOTHING_ELSE = 'You answer with exactly what is asked and nothing else.';

function once({ model, effort, system, prompt }: Question): Promise<string | null> {
  const folder = mkdtempSync(join(tmpdir(), 'whycheck-model-'));
  const file = join(folder, 'system.txt');
  writeFileSync(file, `${system}\n\n${NOTHING_ELSE}`);
  const args = ['-p', '--model', model, '--effort', effort, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', '--output-format', 'json', '--system-prompt-file', file];
  return new Promise((done) => {
    // The mark keeps the hook of Whycheck quiet inside a question of Whycheck.
    const child = spawn('claude', args, { cwd: folder, env: { ...process.env, WHYCHECK_INSIDE: '1' }, timeout: LONGEST, stdio: ['pipe', 'pipe', 'ignore'] });
    let said = '';
    const end = (answer: string | null): void => {
      rmSync(folder, { recursive: true, force: true });
      done(answer);
    };
    child.stdout.on('data', (text) => (said += String(text)));
    child.on('error', () => end(null));
    child.on('close', () => end(resultIn(said)));
    child.stdin.on('error', () => undefined);
    child.stdin.end(prompt);
  });
}

function resultIn(said: string): string | null {
  try {
    const { result, is_error: failed } = JSON.parse(said) as { result?: unknown; is_error?: boolean };
    return typeof result === 'string' && failed !== true ? result : null;
  } catch {
    // The program ended without its JSON, so there is no answer.
    return null;
  }
}

export function openClaude(): Models {
  const inTurn = slots(AT_ONCE);
  return { ask: (question) => inTurn(async () => (await once(question)) ?? (await once(question))) };
}
