import { parse } from 'yaml';
import { Stopped } from '../report/fault.ts';

export interface Settings {
  covers: readonly string[];
  run: Readonly<Record<string, string>>;
  models: { talk: string; build: string; read: string };
}

const MODELS = { talk: 'claude-sonnet-5-6', build: 'claude-haiku-5-5', read: 'claude-haiku-5-5' };
const KEYS = ['covers', 'run', 'models'];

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

export function readSettings(text: string | null): Settings {
  if (text === null) throw wrong('it is not there', 'write it, with covers: the files the graph answers for');
  const read: unknown = parse(text) ?? {};
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw wrong('it holds no keys', 'write covers, run and models');
  const all = read as Record<string, unknown>;
  const odd = Object.keys(all).find((key) => !KEYS.includes(key));
  if (odd !== undefined) throw wrong(`"${odd}" is not a setting`, `use ${KEYS.join(', ')}`);
  const covers = all.covers;
  if (!Array.isArray(covers) || covers.some((one) => typeof one !== 'string')) throw wrong('covers is not a list of patterns', 'write covers: ["src/**"]');
  const models = { ...MODELS, ...record(all.models, 'models') };
  if (/haiku/i.test(models.talk)) throw wrong(`models.talk is ${models.talk}, and a talk is never led by a model weaker than Sonnet`, `set models.talk to ${MODELS.talk} or a stronger one`);
  return { covers: covers as string[], run: record(all.run, 'run'), models };
}
