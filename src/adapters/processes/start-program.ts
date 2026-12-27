import type { ChildProcess, SpawnOptions } from 'node:child_process';
import { spawn, spawnSync } from 'node:child_process';
import { join, win32 } from 'node:path';
import type { Env } from './find-program.ts';
import { variableOf } from './find-program.ts';

const CMD_META = /([()\][%!^"`<>&|;, *?])/g;

/*
 * cmdArgument and cmdLine copy the escaping of cross-spawn 7.0.6 (lib/util/escape.js and lib/parse.js,
 * https://github.com/moxystudio/node-cross-spawn): cmd.exe reads the line once, and the %* of a package manager's
 * .cmd file reads it again. cross-spawn's licence:
 *
 * The MIT License (MIT)
 *
 * Copyright (c) 2018 Made With MOXY Lda <hello@moxy.studio>
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
export function cmdArgument(argument: string): string {
  const quoted = argument.replace(/(?=(\\+?)?)\1"/g, '$1$1\\"').replace(/(?=(\\+?)?)\1$/, '$1$1');
  return `"${quoted}"`.replace(CMD_META, '^$1').replace(CMD_META, '^$1');
}

export function cmdLine(program: string, args: readonly string[]): string {
  return `"${[win32.normalize(program).replace(CMD_META, '^$1'), ...args.map(cmdArgument)].join(' ')}"`;
}

function systemProgram(env: Env, name: string): string {
  return join(variableOf(env, 'SystemRoot') ?? 'C:\\Windows', 'System32', name);
}

// Windows starts a .cmd file only through cmd.exe, which would look into the current folder before PATH.
export function startProgram(program: string, args: readonly string[], options: SpawnOptions & { env: Env }): ChildProcess {
  if (process.platform !== 'win32') return spawn(program, args, options);
  const windows: SpawnOptions = { ...options, env: { ...options.env, NoDefaultCurrentDirectoryInExePath: '1' }, windowsHide: true };
  if (!/\.(?:cmd|bat)$/i.test(program)) return spawn(program, args, windows);
  return spawn(variableOf(options.env, 'COMSPEC') ?? systemProgram(options.env, 'cmd.exe'), ['/d', '/s', '/c', cmdLine(program, args)], { ...windows, windowsVerbatimArguments: true });
}

// On Windows the program behind a .cmd file is a child of cmd.exe, and ending cmd.exe alone would leave it running.
export function endProgram(child: ChildProcess, env: Env): void {
  if (process.platform === 'win32' && child.pid !== undefined) spawnSync(systemProgram(env, 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else child.kill('SIGKILL');
}
