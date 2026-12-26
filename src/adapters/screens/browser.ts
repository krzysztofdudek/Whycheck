import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Screens } from '../../ports/screens.ts';
import { readPng } from './png.ts';

const LONGEST = 30_000;
const NAMES = ['google-chrome', 'chromium', 'chromium-browser', 'chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];

function findBrowser(own: string | undefined): string | null {
  return (own === undefined ? NAMES : [own]).find((name) => spawnSync(name, ['--version'], { stdio: 'ignore' }).status === 0) ?? null;
}

export function openScreens(real: (path: string) => string, own: string | undefined): Screens {
  let browser: string | null | undefined;
  return {
    draw: async (page, { width, height }) => {
      if (browser === undefined) browser = findBrowser(own);
      if (browser === null) return null;
      const program = browser;
      const folder = mkdtempSync(join(tmpdir(), 'whycheck-screen-'));
      const file = join(folder, 'screen.png');
      const address = /^[a-z]+:\/\//.test(page) ? page : pathToFileURL(real(page)).href;
      try {
        await new Promise<void>((done) => {
          const child = spawn(program, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=5000', `--user-data-dir=${join(folder, 'profile')}`, `--window-size=${width},${height}`, `--screenshot=${file}`, address], { stdio: 'ignore', timeout: LONGEST, killSignal: 'SIGKILL' });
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
