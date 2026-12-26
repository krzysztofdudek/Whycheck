import type { Fault } from '../core/report/fault.ts';
import { comparePictures } from '../core/screens/compare.ts';
import { matches } from '../core/text/glob.ts';
import type { Screen } from '../core/settings/settings.ts';
import type { Outside } from '../ports/outside.ts';
import type { Change } from './find-change.ts';

// Two drawings of the same page differ by a hundredth of a percent, and a wrong build differed by eleven percent.
const MOST = 0.005;

function drawing(name: string): string {
  return `.whycheck/drawings/${name}.html`;
}

// Every screen beside its approved drawing, when the change touches the code or a drawing.
export async function checkScreens({ files, screens }: Outside, { now: { settings }, files: changed }: Change): Promise<{ faults: Fault[]; silent: string[]; drawn: number }> {
  const all = Object.entries(settings.screens);
  const touched = [...changed].some((path) => matches(path, settings.covers) || path.startsWith('.whycheck/drawings/') || path === '.whycheck/config.yaml');
  if (all.length === 0 || !touched) return { faults: [], silent: [], drawn: 0 };
  const read = await Promise.all(all.map(async ([name, screen]: [string, Screen]) => {
    if (files.read(drawing(name)) === null) return { fault: { kind: 'screen', where: name, why: 'it has no approved drawing', next: `write ${drawing(name)}, with the data the page shows` } };
    const [wanted, given] = await Promise.all([screens.draw(drawing(name), screen), screens.draw(screen.page, screen)]);
    if (wanted === null || given === null) return { silent: name };
    const { part, frame } = comparePictures(wanted, given);
    if (part <= MOST) return {};
    return { fault: { kind: 'screen', where: name, why: `${(part * 100).toFixed(1)}% of ${screen.page} is not as drawn, between ${frame.left},${frame.top} and ${frame.right},${frame.bottom}`, next: `compare it with ${drawing(name)} there, and mend the screen` } };
  }));
  return { faults: read.flatMap(({ fault }) => (fault === undefined ? [] : [fault])), silent: read.flatMap(({ silent }) => (silent === undefined ? [] : [silent])), drawn: all.length };
}
