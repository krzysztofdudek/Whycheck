import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

// A program of that name in the folder, as a package manager installs one on this system. It runs the given lines of JavaScript.
export function fakeProgram(folder: string, name: string, lines: string): void {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${name}.mjs`), lines);
  writeFileSync(join(folder, name), `#!/bin/sh\nexec node "$(dirname "$0")/${name}.mjs" "$@"\n`);
  chmodSync(join(folder, name), 0o755);
  writeFileSync(join(folder, `${name}.cmd`), `@node "%~dp0${name}.mjs" %*\r\n`);
}

// The environment of this process with the folder in front of PATH, whatever case Windows gives that name.
export function withPath(folder: string, more: Record<string, string> = {}): NodeJS.ProcessEnv {
  const rest = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH'));
  return { ...rest, PATH: `${folder}${delimiter}${process.env.PATH}`, ...more };
}
