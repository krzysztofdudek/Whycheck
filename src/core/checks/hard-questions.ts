import { parse } from 'yaml';
import type { Place } from '../places/place.ts';
import { parsePlace } from '../places/place.ts';
import { Stopped } from '../report/fault.ts';

// Questions for a place where a language model answers. Its answers are never the same twice, so a judge stands in for examples.
export interface HardQuestions {
  area: string;
  at: Place;
  questions: readonly string[];
}

export function readQuestions(area: string, text: string): HardQuestions {
  const read = parse(text) as { at?: unknown; questions?: unknown } | null;
  if (typeof read?.at !== 'string' || !Array.isArray(read.questions) || read.questions.some((one) => typeof one !== 'string')) {
    throw new Stopped({ kind: 'questions', where: `${area}.yaml`, why: 'it lacks at, or questions, a list of texts', next: 'write at: file#name, and questions' });
  }
  return { area, at: parsePlace(read.at), questions: read.questions as string[] };
}
