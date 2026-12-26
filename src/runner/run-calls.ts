// Runs calls of the product, one JSON line each on standard input, and prints one marked JSON line for each result. It is started by src/adapters/product/ under Node's permission model.
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

async function run(root: string, line: string): Promise<{ gives: unknown } | { throws: string }> {
  const { at, args } = JSON.parse(line) as { at: string; args: unknown[] };
  const [file = '', name = ''] = at.split('#');
  try {
    const module = (await import(pathToFileURL(join(root, file)).href)) as Record<string, unknown>;
    const called = module[name];
    if (typeof called !== 'function') return { throws: `${name} is not exported by ${file}` };
    return { gives: (await (called as (...given: unknown[]) => unknown)(...args)) ?? null };
  } catch (error) {
    return { throws: error instanceof Error ? error.message : String(error) };
  }
}

const [root = '.', mark = ''] = process.argv.slice(2);
for await (const line of createInterface({ input: process.stdin })) {
  const result = await run(root, line);
  process.stdout.write(`\n${mark}${JSON.stringify(result)}\n`);
}
