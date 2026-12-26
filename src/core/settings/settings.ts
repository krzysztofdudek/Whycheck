import { parse } from 'yaml';
import { Stopped } from '../report/fault.ts';

export interface Screen {
  page: string;
  width: number;
  height: number;
}

export interface Settings {
  covers: readonly string[];
  run: Readonly<Record<string, string>>;
  models: { talk: string; build: string; read: string; sieve: string };
  // The words of the sources never go to the decision model.
  private: boolean;
  screens: Readonly<Record<string, Screen>>;
}

export const MODELS = { talk: 'claude-sonnet-5-6', build: 'claude-haiku-5-5', read: 'claude-haiku-5-5', sieve: 'subq-snap-1.3' };
const KEYS = ['covers', 'run', 'models', 'private', 'screens'];

function wrong(why: string, next: string): Stopped {
  return new Stopped({ kind: 'settings', where: 'config.yaml', why, next });
}

function record(value: unknown, key: string): Record<string, string> {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value) || Object.values(value).some((one) => typeof one !== 'string')) {
    throw wrong(`${key} holds something other than names and texts`, `write ${key} as in design/commands.md`);
  }
  return value as Record<string, string>;
}

function screensIn(value: unknown): Settings['screens'] {
  if (value === undefined) return {};
  const all = Object.entries(typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : { screens: null });
  const odd = all.find(([, one]) => typeof one !== 'object' || one === null || !('page' in one && typeof one.page === 'string') || !('width' in one && typeof one.width === 'number') || !('height' in one && typeof one.height === 'number') || Object.keys(one).length !== 3);
  if (odd !== undefined) throw wrong(`the screen ${odd[0]} does not hold page, width and height, and nothing else`, 'write screens: { month: { page: "http://localhost:3000/month", width: 390, height: 844 } }');
  return Object.fromEntries(all) as Settings['screens'];
}

export function readSettings(text: string | null): Settings {
  if (text === null) throw wrong('it is not there', 'write it, with covers: the files the graph answers for');
  const read: unknown = parse(text) ?? {};
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw wrong('it holds no keys', 'write covers, run and models');
  const all = read as Record<string, unknown>;
  const odd = Object.keys(all).find((key) => !KEYS.includes(key));
  if (odd !== undefined) throw wrong(`"${odd}" is not a setting`, `use ${KEYS.join(', ')}`);
  const covers = all.covers;
  if (!Array.isArray(covers) || covers.some((one) => typeof one !== 'string')) throw wrong('covers is not a list of patterns', 'write covers: ["src/**"]');
  const named = record(all.models, 'models');
  const unknown = Object.keys(named).find((key) => !Object.hasOwn(MODELS, key));
  if (unknown !== undefined) throw wrong(`models has no "${unknown}"`, `use ${Object.keys(MODELS).join(', ')}`);
  const models = { ...MODELS, ...named };
  if (/haiku/i.test(models.talk)) throw wrong(`models.talk is ${models.talk}, and a talk is never led by a model weaker than Sonnet`, `set models.talk to ${MODELS.talk} or a stronger one`);
  if (all.private !== undefined && typeof all.private !== 'boolean') throw wrong('private is neither true nor false', 'write private: true, or leave it out');
  return { covers: covers as string[], run: record(all.run, 'run'), models, private: all.private === true, screens: screensIn(all.screens) };
}
