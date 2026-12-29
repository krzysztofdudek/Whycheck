import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';

const CONFIG = (covers: readonly string[]): string => `# The files the graph answers for. Every name in them needs a sentence.
covers: ${JSON.stringify(covers)}

# What runs a call of a function, when the file is not JavaScript or TypeScript. The program gets one JSON line for each call,
# {"at":"file#name","args":[...]}, and prints one line for each result, {"gives":...} or {"throws":"message"}.
# run: { "**/*.py": "python3 tools/run_calls.py" }

# The words of the sources never go to the decision model. For a client's product.
# private: true

# Where this repository runs "whycheck check --commit" from a hook of its own, in place of the one of "whycheck hook".
# gate: .husky/pre-commit
`;

export async function init({ files }: Outside, covers: readonly string[]): Promise<Answer> {
  if (files.read('.whycheck/config.yaml') !== null) throw new Stopped({ kind: 'init', where: '.whycheck/config.yaml', why: 'it is already there', next: 'change it by hand' });
  files.write('.whycheck/.gitattributes', 'verdicts merge=union\n');
  files.write('.whycheck/config.yaml', CONFIG(covers.length === 0 ? ['src/**', '!**/*.{test,spec}.*', '!**/{test_*,*_test,*Test,*Tests}.*', '!**/{__tests__,test,tests}/**'] : covers));
  return { text: 'made      .whycheck/config.yaml\nnow       look at covers, run whycheck hook so that a commit has to pass, then whycheck add the first source and write its sentences in .whycheck/graph/<area>.yaml, as whycheck docs files shows\n', exit: 0 };
}
