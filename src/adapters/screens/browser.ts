import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, win32 } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Screens } from '../../ports/screens.ts';
import type { Env } from '../processes/find-program.ts';
import { findProgram, variableOf } from '../processes/find-program.ts';
import { readPng } from './png.ts';

const LONGEST = 30_000;
const MAC = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
const NAMES = ['google-chrome', 'chromium', 'chromium-browser', 'chrome', 'microsoft-edge', ...MAC];
const ON_WINDOWS = ['Google\\Chrome\\Application\\chrome.exe', 'Chromium\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe'];

export function browsersOn(platform: NodeJS.Platform, env: Env): string[] {
  if (platform !== 'win32') return NAMES;
  const folders = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map((name) => variableOf(env, name, platform)).filter((folder) => folder !== undefined);
  return ON_WINDOWS.flatMap((path) => folders.map((folder) => win32.join(folder, path)));
}

function findBrowser(env: Env): string | null {
  const own = env.WHYCHECK_BROWSER;
  const there = (own ? [own] : browsersOn(process.platform, env)).map((name) => findProgram(name, env)).filter((one) => one !== null);
  // A name on Linux may be a stand-in that only says how to install it. On Windows --version would open a window.
  return there.find((program) => process.platform === 'win32' || spawnSync(program, ['--version'], { stdio: 'ignore' }).status === 0) ?? null;
}

export function openScreens(real: (path: string) => string, env: Env): Screens {
  let browser: string | null | undefined;
  return {
    draw: async (page, { width, height }) => {
      if (browser === undefined) browser = findBrowser(env);
      if (browser === null) return null;
      const program = browser;
      const folder = mkdtempSync(join(tmpdir(), 'whycheck-screen-'));
      const file = join(folder, 'screen.png');
      const address = /^[a-z]+:\/\//.test(page) ? page : pathToFileURL(real(page)).href;
      try {
        await new Promise<void>((done) => {
          const child = spawn(program, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=5000', `--user-data-dir=${join(folder, 'profile')}`, `--window-size=${width},${height}`, `--screenshot=${file}`, address], { stdio: 'ignore', timeout: LONGEST, killSignal: 'SIGKILL' });
          child.on('error', () => done());
          child.on('close', () => done());
        });
        return existsSync(file) ? readPng(readFileSync(file)) : null;
      } finally {
        rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
      }
    },
  };
}
