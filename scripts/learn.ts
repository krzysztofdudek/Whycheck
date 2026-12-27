// Learns the weights of the sieve from scripts/steps.jsonl, whose steps are labelled, and writes src/core/sieve/weights.ts. Run it when the decision model gets a new version: npm run learn -- <model> [<provider>], with the key or the address it needs in the environment
import { readFileSync, writeFileSync } from 'node:fs';
import { openSieve } from '../src/adapters/sieve/decisions.ts';
import { DECISIONS } from '../src/core/settings/decisions.ts';
import { QUESTIONS } from '../src/core/sieve/questions.ts';
import type { Weights } from '../src/core/sieve/weigh.ts';
import { features, suspicion } from '../src/core/sieve/weigh.ts';
import { WEIGHTS } from '../src/core/sieve/weights.ts';

interface Step {
  field: string;
  good: boolean;
  from: string[];
  sentence: string;
}
interface Read extends Step {
  given: number[];
}

const [ROUNDS, RATE, SHRINK, CAUGHT, FOLDS] = [900, 0.12, 0.03, 0.98, 4];

function mean(all: readonly number[]): number {
  return all.reduce((sum, one) => sum + one, 0) / all.length;
}

function learn(steps: readonly Read[]): Weights {
  const columns = (steps[0]?.given ?? []).map((_, index) => steps.map(({ given }) => given[index] ?? 0));
  const middle = columns.map(mean);
  const spread = columns.map((column, index) => Math.max(1e-6, Math.sqrt(mean(column.map((one) => (one - (middle[index] ?? 0)) ** 2)))));
  const rows = steps.map(({ given }) => given.map((one, index) => (one - (middle[index] ?? 0)) / (spread[index] ?? 1)));
  const goodShare = mean(steps.map(({ good }) => (good ? 1 : 0)));
  let weights = columns.map(() => 0);
  let bias = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const slopes = columns.map(() => 0);
    let lean = 0;
    rows.forEach((row, at) => {
      const spoilt = steps[at]?.good === false;
      const sum = row.reduce((all, one, index) => all + one * (weights[index] ?? 0), bias);
      const off = (1 / (1 + Math.exp(-Math.max(-30, Math.min(30, sum)))) - (spoilt ? 1 : 0)) * (spoilt ? goodShare : 1 - goodShare) * 2;
      lean += off;
      row.forEach((one, index) => (slopes[index] = (slopes[index] ?? 0) + off * one));
    });
    bias -= (RATE * lean) / rows.length;
    weights = weights.map((one, index) => one - RATE * ((slopes[index] ?? 0) / rows.length + SHRINK * one));
  }
  const short = (all: number[]): number[] => all.map((one) => Number(one.toFixed(5)));
  return { middle: short(middle), spread: short(spread), weights: short(weights), bias: Number(bias.toFixed(5)), limit: 0 };
}

function limitFor(scores: readonly { score: number; good: boolean }[]): number {
  const spoilt = scores.filter(({ good }) => !good).map(({ score }) => score).sort((a, b) => b - a);
  return Number((spoilt[Math.floor(CAUGHT * spoilt.length) - 1] ?? 0).toFixed(5));
}

const model = process.argv[2] ?? DECISIONS.model;
const sieve = openSieve(() => process.argv[3] ?? DECISIONS.provider, process.env);
const steps = readFileSync('scripts/steps.jsonl', 'utf8').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line) as Step);
const read = (await Promise.all(steps.map(async (one) => {
  const answers = await sieve.ask(model, { from: one.from, sentence: one.sentence }, QUESTIONS);
  return answers === null ? null : { ...one, given: features(answers) };
}))).filter((one) => one !== null);
// Judged always by weights that have not seen the field of the step.
const fields = [...new Set(read.map(({ field }) => field))];
const scores = Array.from({ length: FOLDS }, (_, fold) => fold).flatMap((fold) => {
  const held = new Set(fields.filter((_, index) => index % FOLDS === fold));
  const weights = learn(read.filter(({ field }) => !held.has(field)));
  return read.filter(({ field }) => held.has(field)).map(({ given, good }) => ({ good, score: suspicion(given, weights) }));
});
const limit = limitFor(scores);
const stopped = scores.filter(({ good, score }) => good && score >= limit).length;
console.log(`${read.length} of ${steps.length} steps read; ${CAUGHT * 100}% of the spoilt caught, ${stopped} of ${scores.filter(({ good }) => good).length} good ones stopped, limit ${limit}`);
const weights = { ...WEIGHTS, [model]: { ...learn(read), limit } };
const written = JSON.stringify(weights, null, 1).replace(/\[\s+([^\]]+?)\s+\]/g, (_, all: string) => `[${all.replace(/\s+/g, ' ')}]`).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'");
writeFileSync('src/core/sieve/weights.ts', `import type { Weights } from './weigh.ts';\n\n// By the name of the decision model whose answers they were learnt from. Written by scripts/learn.ts from scripts/steps.jsonl.\nexport const WEIGHTS: Readonly<Record<string, Weights>> = ${written};\n`);
