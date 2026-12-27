import { onlyKeys, record, wrong } from './read-key.ts';

export interface ModelsUsed {
  provider: string;
  talk: string;
  build: string;
  read: string;
}

// Who decides simple questions with a number, and with which model.
export interface Decisions {
  provider: string;
  model: string;
}

const CLAUDE = { talk: 'claude-sonnet-5-6', build: 'claude-haiku-5-5', read: 'claude-haiku-5-5' };
const NAMED_BY_HAND = null;
const PROVIDERS: Readonly<Record<string, typeof CLAUDE | null>> = {
  'claude-code': CLAUDE, codex: NAMED_BY_HAND, 'gemini-cli': NAMED_BY_HAND, 'copilot-cli': NAMED_BY_HAND,
  anthropic: CLAUDE, openai: NAMED_BY_HAND, google: NAMED_BY_HAND, 'openai-compatible': NAMED_BY_HAND, ollama: NAMED_BY_HAND,
};
const DECIDERS: Readonly<Record<string, string>> = { subq: 'subq-snap-1.3', none: '' };

// The small models of the makers whose names tell their size.
const WEAK = /haiku|terra|hydrogen|(?<![a-z])(?:mini|nano|lite|flash)(?![a-z])/i;

export const DECISIONS: Decisions = { provider: 'subq', model: 'subq-snap-1.3' };

// own is what one person set for their machine. A provider of their own brings its own models, because the names of another do not fit it.
export function readModels(shared: unknown, own: unknown): ModelsUsed {
  const [given, mine] = [record(shared, 'models'), record(own, 'models')];
  for (const one of [given, mine]) onlyKeys(one, ['provider', 'talk', 'build', 'read'], 'models');
  const named = mine.provider === undefined ? { ...given, ...mine } : mine;
  const provider = named.provider ?? 'claude-code';
  if (!Object.hasOwn(PROVIDERS, provider)) throw wrong(`models.provider is ${provider}, which nobody knows`, `use one of ${Object.keys(PROVIDERS).join(', ')}`);
  const { talk, build, read } = { ...PROVIDERS[provider], ...named };
  if (talk === undefined || build === undefined || read === undefined) throw wrong(`models does not name talk, build and read for ${provider}`, 'name a strong model for talk, and small ones for build and read');
  if (WEAK.test(talk)) throw wrong(`models.talk is ${talk}, and a talk is never led by a model weaker than Sonnet`, `set models.talk to ${provider === 'claude-code' || provider === 'anthropic' ? CLAUDE.talk : 'one as strong as Sonnet'} or a stronger one`);
  return { provider, talk, build, read };
}

export function readDecisions(shared: unknown, own: unknown): Decisions {
  const [given, mine] = [record(shared, 'decisions'), record(own, 'decisions')];
  for (const one of [given, mine]) onlyKeys(one, ['provider', 'model'], 'decisions');
  const named = mine.provider === undefined ? { ...given, ...mine } : mine;
  const provider = named.provider ?? DECISIONS.provider;
  const usual = DECIDERS[provider];
  if (usual === undefined) throw wrong(`decisions.provider is ${provider}, which nobody knows`, `use one of ${Object.keys(DECIDERS).join(', ')}`);
  return { provider, model: named.model ?? usual };
}
