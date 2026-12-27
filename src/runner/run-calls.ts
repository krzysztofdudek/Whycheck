// Runs calls of the product, one JSON line each on standard input, and prints one marked JSON line for each result. It is started by src/adapters/product/ under Node's permission model.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

async function run(line: string): Promise<{ gives: unknown } | { throws: string }> {
  const { at, args } = JSON.parse(line) as { at: string; args: unknown[] };
  const [file = '', name = ''] = at.split('#');
  try {
    const module = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
    const called = module[name];
    if (typeof called !== 'function') return { throws: `${name} is not exported by ${file.split(/[\\/]/).at(-1)}` };
    return { gives: (await (called as (...given: unknown[]) => unknown)(...args)) ?? null };
  } catch (error) {
    return { throws: error instanceof Error ? error.message : String(error) };
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  const result = await run(line);
  process.stdout.write(`\n${process.argv[2] ?? ''}${JSON.stringify(result)}\n`);
}
