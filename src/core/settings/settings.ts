import { parse } from 'yaml';
import type { Decisions } from './decisions.ts';
import { readDecisions } from './decisions.ts';
import { onlyKeys, record, wrong } from './read-key.ts';

export interface Settings {
  covers: readonly string[];
  run: Readonly<Record<string, string>>;
  decisions: Decisions;
  // The yes to files that covers leaves out.
  agreed: { source: string; quote: string; of: string } | null;
  // The words of the sources never go to the decision model.
  private: boolean;
  // Where the repository runs check before a commit by itself, so that nobody asks for whycheck hook.
  gate: string | null;
}

const KEYS = ['covers', 'run', 'decisions', 'private', 'agreed', 'gate'];

function agreedIn(value: unknown): Settings['agreed'] {
  const all = record(value, 'agreed');
  if (value === undefined) return null;
  onlyKeys(all, ['source', 'quote', 'of'], 'agreed');
  const { source, quote, of } = all;
  if (source === undefined || quote === undefined || of === undefined) throw wrong('agreed has no source, quote and of', 'use whycheck agree');
  return { source, quote, of };
}

// What an earlier version of the settings covered. Nothing else of them decides anything.
export function coveredBefore(text: string | null): Settings {
  const { covers, agreed } = text === null ? { covers: [] } : (keysIn(text) as { covers?: unknown; agreed?: unknown });
  return { ...readSettings('covers: []'), covers: Array.isArray(covers) ? covers.filter((one) => typeof one === 'string') : [], agreed: agreedIn(agreed) };
}

function keysIn(text: string): Record<string, unknown> {
  const read: unknown = parse(text) ?? {};
  if (typeof read !== 'object' || read === null || Array.isArray(read)) throw wrong('it holds no keys', 'write covers: ["src/**"]');
  return read as Record<string, unknown>;
}

export function readSettings(text: string | null): Settings {
  if (text === null) throw wrong('it is not there', 'write it, with covers: the files the graph answers for');
  const all = keysIn(text);
  onlyKeys(all, KEYS, 'it');
  const covers = all.covers;
  if (!Array.isArray(covers) || covers.some((one) => typeof one !== 'string')) throw wrong('covers is not a list of patterns', 'write covers: ["src/**"]');
  if (all.private !== undefined && typeof all.private !== 'boolean') throw wrong('private is neither true nor false', 'write private: true, or leave it out');
  if (all.gate !== undefined && (typeof all.gate !== 'string' || all.gate.trim() === '')) throw wrong('gate does not name a place', 'write gate: .husky/pre-commit, or leave it out');
  return { covers: covers as string[], run: record(all.run, 'run'), decisions: readDecisions(all.decisions), private: all.private === true, agreed: agreedIn(all.agreed), gate: all.gate === undefined ? null : all.gate.trim() };
}
