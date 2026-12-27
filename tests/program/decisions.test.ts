import assert from 'node:assert/strict';
import type { IncomingHttpHeaders } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { findProgram } from '../../src/adapters/processes/find-program.ts';
import { browsersOn } from '../../src/adapters/screens/browser.ts';
import { openSieve } from '../../src/adapters/sieve/decisions.ts';
import { addressOf } from '../../src/adapters/sieve/keys.ts';
import { TOLD } from '../../src/core/sieve/questions.ts';

const got: { url: string; headers: IncomingHttpHeaders }[] = [];
const replies = [{ status: 500, body: {} }, { status: 200, body: { answers: { told: { noul: 0.7 } } } }];
let address = '';
const server = createServer((request, response) => {
  request.resume().on('end', () => {
    got.push({ url: request.url ?? '', headers: request.headers });
    const { status, body } = replies.shift() ?? { status: 500, body: {} };
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  });
});

before(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

test('a decision model gives a number for each question, or nothing', async () => {
  const sieve = openSieve(() => 'subq', { WHYCHECK_DECISIONS_ENDPOINT: `${address}/v1`, WHYCHECK_DECISIONS_KEY: 'mine', SUBQ_API_KEY: 'usual' });
  assert.deepEqual(await sieve.ask('m', { fragment: 'x' }, { told: TOLD }), { told: 0.7 });
  assert.equal(got[1]?.url, '/v1/systemone');
  assert.equal(got[1]?.headers.authorization, 'Bearer mine');
  assert.equal(await openSieve(() => 'none', {}).ask('m', {}, { told: TOLD }), null);
  assert.equal(await openSieve(() => 'subq', {}).ask('m', {}, { told: TOLD }), null);
});

test('a usual key goes to its own provider alone', () => {
  const [own, subq] = [{ endpoint: 'E', key: 'K' }, { name: 'subq', url: 'https://s/v1', variable: 'S' }];
  assert.deepEqual(addressOf(subq, { S: 'a' }, own), { url: 'https://s/v1', key: 'a' });
  assert.deepEqual(addressOf(subq, { S: 'a', E: 'http://localhost:1/v1/' }, own), { url: 'http://localhost:1/v1', key: null });
  assert.ok('problem' in addressOf(subq, {}, own));
  for (const wrong of ['x', 'file:///a', 'http://a:b@c', 'http://a?b']) assert.ok('problem' in addressOf(subq, { E: wrong, K: 'k' }, own), wrong);
});

test('Windows has its own places for a browser, and a relative folder of PATH is passed over', () => {
  assert.equal(browsersOn('win32', { PROGRAMFILES: 'C:\\P' })[0], 'C:\\P\\Google\\Chrome\\Application\\chrome.exe');
  assert.equal(findProgram('node', { PATH: '.' }), null);
});
