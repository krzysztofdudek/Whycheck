import { jsonIn } from '../../core/prompts/answer.ts';
import { shortHash } from '../../core/text/hash.ts';
import type { Files } from '../../ports/files.ts';
import type { Models, Question, Waiting } from '../../ports/models.ts';

const FOLDER = '.whycheck/.local/ask';

function wrongIn(answer: string, { shape, fits }: Question): string | null {
  if (answer.trim() === '') return 'the answer is empty';
  if (shape === 'words') return null;
  const read = jsonIn(answer, shape === 'list' ? '[' : '{');
  if (typeof read !== 'object' || read === null || Array.isArray(read) !== (shape === 'list')) return `the answer holds no JSON ${shape}`;
  return fits === undefined || fits(read) ? null : 'the answer lacks a part that was asked for';
}

function page({ system, prompt }: Question, answer: string): string {
  return `You answer one question and nothing else. Everything you need stands here, so read no other file. If you wrote what it asks about, do not answer it, and say so.\nWrite the whole answer, exactly in the form that is asked for, into the file ${answer}. Then say only: done.\n\n${system}\n\n${prompt}\n`;
}

// shown gives a path as the agent has to write it.
export function openQuestions(files: Files, shown: (path: string) => string): Models {
  const waiting = new Map<string, Waiting>();
  return {
    waiting: () => [...waiting.values()],
    waits: () => [...waiting.values()].some(({ later }) => !later),
    ask: async (question) => {
      const { who, system, prompt, number = 0, later = false } = question;
      const name = `${FOLDER}/${shortHash(JSON.stringify([who, system, prompt, number]))}`;
      const answer = files.read(`${name}.answer.md`);
      const wrong = answer === null ? null : wrongIn(answer, question);
      if (answer !== null && wrong === null) return answer;
      files.write(`${name}.md`, page(question, shown(`${name}.answer.md`)));
      waiting.set(name, { who, file: shown(`${name}.md`), wrong, later });
      return null;
    },
  };
}
