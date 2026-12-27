import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { IncomingHttpHeaders } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { addressOf } from '../../src/adapters/models/keys.ts';
import { openModels } from '../../src/adapters/models/models.ts';
import { PROGRAMS } from '../../src/adapters/models/programs.ts';
import { SERVICES } from '../../src/adapters/models/services.ts';
import { findProgram } from '../../src/adapters/processes/find-program.ts';
import { cmdLine } from '../../src/adapters/processes/start-program.ts';
import { browsersOn } from '../../src/adapters/screens/browser.ts';
import { openSieve } from '../../src/adapters/sieve/decisions.ts';
import { TOLD } from '../../src/core/sieve/questions.ts';
import type { Question } from '../../src/ports/models.ts';
import { fakeProgram, withPath } from '../doubles/programs.ts';

interface Got {
  url: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

const QUESTION: Question = { model: 'some-model', effort: 'low', system: 'You judge.', prompt: 'Is "a & b" 100%?\nSay.' };
const SECRET = 'secret-key-1234';
const got: Got[] = [];
let reply: { status: number; body: unknown }[] = [];
let folder = '';
let address = '';
const server = createServer((request, response) => {
  let text = '';
  request.on('data', (piece) => (text += String(piece)));
  request.on('end', () => {
    got.push({ url: request.url ?? '', headers: request.headers, body: JSON.parse(text) as Record<string, unknown> });
    const { status, body } = reply.shift() ?? { status: 500, body: {} };
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
});

before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'whycheck-models-'));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(() => {
  got.length = 0;
  reply = [];
});
after(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
});

const REPLIES: Record<string, { body: unknown; cut: unknown; url: string }> = {
  anthropic: { url: '/messages', body: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'yes' }] }, cut: { stop_reason: 'max_tokens', content: [{ type: 'text', text: 'y' }] } },
  openai: { url: '/chat/completions', body: { choices: [{ finish_reason: 'stop', message: { content: 'yes' } }] }, cut: { choices: [{ finish_reason: 'length', message: { content: 'y' } }] } },
  'openai-compatible': { url: '/chat/completions', body: { choices: [{ message: { content: 'yes' } }] }, cut: { choices: [] } },
  google: { url: '/models/some-model:generateContent', body: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'hm', thought: true }, { text: 'yes' }] } }] }, cut: { candidates: [{ finishReason: 'MAX_TOKENS' }] } },
  ollama: { url: '/api/chat', body: { message: { content: 'yes' } }, cut: { done_reason: 'length', message: { content: 'y' } } },
};

test('every service is asked its own way, and a cut answer is none', async () => {
  assert.deepEqual(Object.keys(REPLIES).sort(), Object.keys(SERVICES).sort());
  for (const [name, { url, body, cut }] of Object.entries(REPLIES)) {
    got.length = 0;
    reply = [{ status: 200, body }, { status: 200, body: cut }, { status: 200, body: cut }];
    const models = openModels(() => name, { WHYCHECK_ENDPOINT: address, WHYCHECK_KEY: SECRET, OPENAI_API_KEY: 'not-for-this-address' });
    assert.equal(await models.ask(QUESTION), 'yes', name);
    assert.equal(got[0]?.url, url);
    assert.ok(JSON.stringify(got[0]?.headers).includes(SECRET), name);
    assert.ok(!JSON.stringify(got[0]).includes('not-for-this-address'), name);
    assert.ok(JSON.stringify(got[0]?.body).includes('You judge.'), name);
    assert.equal(await models.ask(QUESTION), null, name);
    assert.equal(got.length, 3);
  }
});

test('a question is asked once more after a fault, not after a refusal, and no key is shown', async () => {
  const models = openModels(() => 'openai-compatible', { WHYCHECK_ENDPOINT: address, WHYCHECK_KEY: SECRET });
  reply = [{ status: 503, body: {} }, { status: 200, body: { choices: [{ message: { content: 'ok' } }] } }];
  assert.equal(await models.ask(QUESTION), 'ok');
  reply = [{ status: 401, body: { error: { message: `wrong key ${SECRET}` } } }];
  assert.equal(await models.ask(QUESTION), null);
  assert.equal(got.length, 3);
  assert.match(models.problem() ?? '', /HTTP 401: wrong key \[key\]$/);
});

test('a usual key goes to its own provider alone', () => {
  const own = { endpoint: 'E', key: 'K' };
  const { openai, ollama, 'openai-compatible': compatible } = SERVICES;
  assert.ok(openai !== undefined && ollama !== undefined && compatible !== undefined);
  assert.deepEqual(addressOf(openai, { OPENAI_API_KEY: 'a' }, own), { url: 'https://api.openai.com/v1', key: 'a' });
  assert.deepEqual(addressOf(openai, { OPENAI_API_KEY: 'a', E: 'http://localhost:1/v1/' }, own), { url: 'http://localhost:1/v1', key: null });
  assert.deepEqual(addressOf(ollama, {}, own), { url: 'http://localhost:11434', key: null });
  assert.ok('problem' in addressOf(openai, {}, own));
  assert.ok('problem' in addressOf(compatible, {}, own));
  for (const wrong of ['x', 'file:///a', 'http://a:b@c', 'http://a?b']) assert.ok('problem' in addressOf(openai, { E: wrong, K: 'k' }, own), wrong);
});

const ECHO = `import { readFileSync, writeFileSync } from 'node:fs';
const [name, ...args] = [process.argv[1].replace(/^.*[\\\\/]|\\.mjs$/g, ''), ...process.argv.slice(2)];
const LISTS = { codex: '[{"name":"one"},{"name":"off","enabled":false}]', copilot: '{"mcpServers":{"one":{}}}' };
if (args[0] === 'mcp') process.stdout.write(LISTS[name]);
else {
  const input = readFileSync(0, 'utf8');
  writeFileSync(process.env.SEEN, JSON.stringify({ args, input, env: process.env }));
  process.stdout.write(name === 'claude' ? JSON.stringify({ result: 'yes' }) : 'yes');
}
`;

test('every program is started with its arguments whole, without the keys of the others', async () => {
  for (const [provider, { name, signIn, servers }] of Object.entries(PROGRAMS)) {
    fakeProgram(join(folder, 'bin'), name, ECHO);
    const seen = join(folder, `${name}.json`);
    const keys = Object.fromEntries(Object.values(PROGRAMS).flatMap((one) => one.signIn).map((key) => [key, `value-of-${key}`]));
    const models = openModels(() => provider, withPath(join(folder, 'bin'), { ...keys, WHYCHECK_KEY: SECRET, SUBQ_API_KEY: SECRET, SEEN: seen }));
    assert.equal(await models.ask(QUESTION), 'yes', models.problem() ?? '');
    const { args, input, env } = JSON.parse(readFileSync(seen, 'utf8')) as { args: string[]; input: string; env: Record<string, string> };
    assert.ok(args.includes('some-model'));
    assert.ok(input.endsWith(QUESTION.prompt));
    if (name === 'claude') assert.equal(args[args.indexOf('--tools') + 1], '');
    else assert.ok(input.startsWith('You judge.'));
    if (servers !== undefined) assert.ok(args.some((one) => /\bone\b/.test(one)) && !args.some((one) => /\boff\b/.test(one)));
    assert.deepEqual(Object.keys(keys).filter((key) => env[key] !== undefined).sort(), [...signIn].sort());
    assert.equal(env.WHYCHECK_KEY ?? env.SUBQ_API_KEY, undefined);
    assert.equal(env.WHYCHECK_INSIDE, '1');
  }
});

test('a program that is missing or fails says so', async () => {
  const missing = openModels(() => 'codex', { PATH: join(folder, 'nowhere') });
  assert.equal(await missing.ask(QUESTION), null);
  assert.match(missing.problem() ?? '', /codex is not on PATH/);
  fakeProgram(join(folder, 'bad'), 'claude', "console.error('Please sign in');\nprocess.exit(1);\n");
  const failing = openModels(() => 'claude-code', withPath(join(folder, 'bad')));
  assert.equal(await failing.ask(QUESTION), null);
  assert.match(failing.problem() ?? '', /Please sign in/);
});

test('a decision model gives a number for each question, or nothing', async () => {
  const sieve = openSieve(() => 'subq', { WHYCHECK_DECISIONS_ENDPOINT: `${address}/v1` });
  reply = [{ status: 500, body: {} }, { status: 200, body: { answers: { told: { noul: 0.7 } } } }];
  assert.deepEqual(await sieve.ask('m', { fragment: 'x' }, { told: TOLD }), { told: 0.7 });
  assert.equal(got[1]?.url, '/v1/systemone');
  assert.equal(await openSieve(() => 'none', {}).ask('m', {}, { told: TOLD }), null);
  assert.equal(await openSieve(() => 'subq', {}).ask('m', {}, { told: TOLD }), null);
});

test('Windows has its own names for things', () => {
  assert.equal(cmdLine('C:\\a b\\x.cmd', ['', 'c&d']), '"C:\\a^ b\\x.cmd ^^^"^^^" ^^^"c^^^&d^^^""');
  assert.deepEqual(browsersOn('win32', { PROGRAMFILES: 'C:\\P' })[0], 'C:\\P\\Google\\Chrome\\Application\\chrome.exe');
  assert.equal(findProgram('claude', { PATH: '.' }), null);
});
