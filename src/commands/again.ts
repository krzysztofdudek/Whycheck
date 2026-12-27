import type { Answer } from '../core/report/fault.ts';
import { Stopped } from '../core/report/fault.ts';
import { nearest } from '../core/text/words.ts';
import type { Outside } from '../ports/outside.ts';
import { MOST_BUILDS, wantAnother } from '../steps/builds.ts';
import { TOP, openWorld } from '../steps/open-world.ts';

// Another independent version of an area, when the sentences are clear and the first version is wrong. Not without an end, or one could ask until one agrees.
export async function again(outside: Outside, name: string): Promise<Answer> {
  const { areas } = openWorld(outside.files, TOP);
  const area = areas.find((one) => one.name === name);
  if (area === undefined) throw new Stopped({ kind: 'again', where: name === '' ? 'no area' : name, why: 'it is no area with a contract', next: areas.length === 0 ? 'write .whycheck/contracts/<area>.md, as whycheck docs contracts shows' : `use one of ${nearest(name, areas.map((one) => one.name), 3).join(', ')}` });
  if (!wantAnother(outside, area)) throw new Stopped({ kind: 'again', where: name, why: `there are ${MOST_BUILDS} versions already, and that is the most`, next: 'the code or the sentence is wrong: mend it, or ask the person' });
  return { text: `whycheck: one more version of ${name} is wanted. Run whycheck check, and a call passes when at least half of the versions agree with the code\n`, exit: 0 };
}
