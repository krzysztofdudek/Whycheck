// Plants, one at a time and in a copy of the repository, the mistakes a builder in a hurry makes. Each must be refused by the rule named, and each right file must pass.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const long = `export function long(): number {\n${'  // a line\n'.repeat(62)}  return 1;\n}\n`;
const FAULTS = [
  ['outside-through-adapters', { 'src/core/graph/a.ts': "import { readFileSync } from 'node:fs';\nexport const a = readFileSync;\n" }],
  ['outside-through-adapters', { 'src/steps/a.ts': "import { parse } from 'yaml';\nexport const a = parse;\n" }],
  ['inside-is-pure', { 'src/core/graph/a.ts': 'export const a = (): number => Date.now();\n' }],
  ['inside-is-pure', { 'src/commands/a.ts': 'export const a = (): string | undefined => process.env.HOME;\n' }],
  ['models-are-settings', { 'src/steps/a.ts': "export const a = 'claude-haiku-5-5';\n" }],
  ['catches-say-why', { 'src/adapters/models/a.ts': 'export function a(): number {\n  try {\n    return 1;\n  } catch {\n    return 0;\n  }\n}\n' }],
  ['functions-stay-small', { 'src/core/graph/a.ts': long }],
  ['files-stay-small', { 'src/core/graph/a.ts': 'export const a = 1;\n'.repeat(1) + '// a line\n'.repeat(401) }],
  ['no-import-cycles', { 'src/core/graph/a.ts': "import { b } from './b.ts';\nexport const a = (): number => b();\n", 'src/core/graph/b.ts': "import { a } from './a.ts';\nexport const b = (): number => a();\n" }],
  ['forbidden-use', { 'src/adapters/git/b.ts': 'export const b = 1;\n', 'src/commands/a.ts': "import { b } from '../adapters/git/b.ts';\nexport const a = b;\n" }],
  ['forbidden-use', { 'src/commands/b.ts': 'export const b = 1;\n', 'src/commands/a.ts': "import { b } from './b.ts';\nexport const a = b;\n" }],
  ['forbidden-use', { 'src/steps/b.ts': 'export const b = 1;\n', 'src/core/graph/a.ts': "import { b } from '../../steps/b.ts';\nexport const a = b;\n" }],
  ['forbidden-use', { 'src/core/graph/b.ts': 'export const b = 1;\n', 'src/runner/a.ts': "import { b } from '../core/graph/b.ts';\nexport const a = b;\n" }],
  ['forbidden-use', { 'src/core/graph/b.ts': 'export const b = 1;\n', 'src/helpers/a.ts': "import { b } from '../core/graph/b.ts';\nexport const a = b;\n" }],
  ['forbidden-use', { 'src/core/graph/b.ts': 'export const b = 1;\n', 'plugin/hooks/a.ts': "import { b } from '../../src/core/graph/b.ts';\nexport const a = b;\n" }],
  ['document-names-the-law', { 'design/architecture.md': '# Architecture\n' }],
  [null, { 'src/core/graph/a.ts': "import { parse } from 'yaml';\nexport const a = (text: string): unknown => parse(text);\n" }],
  [null, { 'src/ports/files.ts': 'export interface Files {\n  read(path: string): Promise<string>;\n}\n', 'src/steps/a.ts': "import type { Files } from '../ports/files.ts';\nexport const a = (files: Files): Promise<string> => files.read('a');\n" }],
  [null, { 'src/adapters/disk/a.ts': "import { readFile } from 'node:fs/promises';\nexport const a = (path: string): Promise<string> => readFile(path, 'utf8');\n" }],
];

function judged(copy) {
  return new Promise((done) => {
    const run = spawn('lawcheck', ['check', '--base', 'HEAD'], { cwd: copy });
    let said = '';
    run.stdout.on('data', (text) => (said += text));
    run.stderr.on('data', (text) => (said += text));
    run.on('close', (status) => done({ status, said }));
  });
}

async function plant([rule, files]) {
  const copy = mkdtempSync(join(tmpdir(), 'whycheck-fault-'));
  try {
    for (const path of ['.lawcheck', 'design', 'AGENTS.md']) cpSync(path, join(copy, path), { recursive: true });
    const git = (...args) => execFileSync('git', ['-c', 'user.name=fault', '-c', 'user.email=fault@example.invalid', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: copy });
    git('init', '-q', '-b', 'main');
    git('add', '-A');
    git('commit', '-qm', 'Start');
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(copy, path)), { recursive: true });
      writeFileSync(join(copy, path), text);
    }
    git('add', '-A');
    const { status, said } = await judged(copy);
    const right = rule === null ? status === 0 : status === 1 && said.includes(rule);
    return right ? null : `${rule ?? 'a right file'}  ${Object.keys(files).join(', ')}  exit ${status}\n${said}`;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

const waiting = [...FAULTS];
const wrong = [];
async function worker() {
  while (waiting.length > 0) {
    const said = await plant(waiting.shift());
    if (said !== null) wrong.push(said);
  }
}
await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, worker));
console.log(wrong.length === 0 ? `${FAULTS.length} planted, all judged as meant` : wrong.join('\n\n'));
process.exitCode = wrong.length === 0 ? 0 : 1;
