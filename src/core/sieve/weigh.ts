import { QUESTIONS } from './questions.ts';

export interface Weights {
  // The model whose answers these weights were learnt from, and no other.
  model: string;
  middle: readonly number[];
  spread: readonly number[];
  weights: readonly number[];
  bias: number;
  // A step at or above it goes to the judge.
  limit: number;
}

export function features(answers: Readonly<Record<string, number>>): number[] {
  const odds = Object.keys(QUESTIONS).map((name) => Math.log(((answers[name] ?? 0) + 0.01) / (1.01 - (answers[name] ?? 0))));
  const [first = 0, second = 0] = [...odds].sort((a, b) => b - a);
  return [...odds, first, (first + second) / 2];
}

export function suspicion(given: readonly number[], { middle, spread, weights, bias }: Weights): number {
  return weights.reduce((sum, weight, index) => sum + weight * (((given[index] ?? 0) - (middle[index] ?? 0)) / (spread[index] ?? 1)), bias);
}
