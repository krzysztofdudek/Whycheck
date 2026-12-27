import { parse } from 'yaml';
import type { Decisions, ModelsUsed } from './models.ts';
import { readDecisions, readModels } from './models.ts';
import { onlyKeys, record, wrong } from './read-key.ts';

export interface Screen {
  page: string;
  width: number;
  height: number;
}

export interface Settings {
  covers: readonly string[];
  run: Readonly<Record<string, string>>;
  models: ModelsUsed;
  decisions: Decisions;
  // The words of the sources never go to the decision model.
  private: boolean;
  screens: Readonly<Record<string, Screen>>;
}

// The settings of the graph, and those of one machine.
export const [SHARED, OWN] = ['.whycheck/config.yaml', '.whycheck/.local/config.yaml'];
const KEYS = ['covers', 'run', 'models', 'decisions', 'private', 'screens'];

function screensIn(value: unknown): Settings['screens'] {
  if (value === undefined) return {};
  const all = Object.entries(typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : { screens: null });
  const odd = all.find(([, one]) => typeof one !== 'object' || one === null || !('page' in one && typeof one.page === 'string') || !('width' in one && typeof one.width === 'number') || !('height' in one && typeof one.height === 'number') || Object.keys(one).length !== 3);
  if (odd !== undefined) throw wrong(`the screen ${odd[0]} does not hold page, width and height, and nothing else`, 'write screens: { month: { page: "http://localhost:3000/month", width: 390, height: 844 } }');
  return Object.fromEntries(all) as Settings['screens'];
}

function keysIn(text: string): Record<string, unknown> {
  const read: unknown = parse(text) ?? {};
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw wrong('it holds no keys', 'write covers, run and models');
  return read as Record<string, unknown>;
}

// own is the file of one machine, which may name other models and nothing else.
export function readSettings(text: string | null, own: string | null = null): Settings {
  if (text === null) throw wrong('it is not there', 'write it, with covers: the files the graph answers for');
  const [all, mine] = [keysIn(text), keysIn(own ?? '')];
  onlyKeys(all, KEYS, 'it');
  onlyKeys(mine, ['models', 'decisions'], 'the file of this machine');
  const covers = all.covers;
  if (!Array.isArray(covers) || covers.some((one) => typeof one !== 'string')) throw wrong('covers is not a list of patterns', 'write covers: ["src/**"]');
  if (all.private !== undefined && typeof all.private !== 'boolean') throw wrong('private is neither true nor false', 'write private: true, or leave it out');
  return { covers: covers as string[], run: record(all.run, 'run'), models: readModels(all.models, mine.models), decisions: readDecisions(all.decisions, mine.decisions), private: all.private === true, screens: screensIn(all.screens) };
}
