import { accessSync, constants, statSync } from 'node:fs';
import { posix, win32 } from 'node:path';

export type Env = Readonly<Record<string, string | undefined>>;

// Windows does not tell the case of a variable apart.
export function variableOf(env: Env, name: string, platform: NodeJS.Platform = process.platform): string | undefined {
  if (platform !== 'win32') return env[name];
  return env[Object.keys(env).find((key) => key.toUpperCase() === name.toUpperCase()) ?? name];
}

function canRun(file: string): boolean {
  try {
    if (!statSync(file).isFile()) return false;
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    // It is not there or not this user's to run, and the search goes on as a shell's would.
    return false;
  }
}

export function findProgram(name: string, env: Env, platform: NodeJS.Platform = process.platform): string | null {
  const windows = platform === 'win32';
  const { isAbsolute, join, delimiter } = windows ? win32 : posix;
  if (isAbsolute(name)) return canRun(name) ? name : null;
  // On Windows a package manager puts name.cmd beside a script called name, which Windows cannot start.
  const endings = !windows || win32.extname(name) !== '' ? [''] : (variableOf(env, 'PATHEXT', platform) ?? '.COM;.EXE;.BAT;.CMD').split(';').filter((ending) => ending !== '');
  // A relative entry names the folder the program starts in, which may be the repository, so it is passed over.
  const folders = (variableOf(env, 'PATH', platform) ?? '').split(delimiter).map((folder) => folder.replace(/^"(.*)"$/, '$1')).filter((folder) => isAbsolute(folder));
  return folders.flatMap((folder) => endings.map((ending) => join(folder, name + ending.toLowerCase()))).find(canRun) ?? null;
}
