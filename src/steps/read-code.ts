import type { Code } from '../core/checks/places.ts';
import type { FileNames } from '../core/places/names.ts';
import type { Settings } from '../core/settings/settings.ts';
import { matches } from '../core/text/glob.ts';
import type { Outside } from '../ports/outside.ts';

export async function readCode({ files, names }: Outside, paths: readonly string[], folder: string, { covers }: Settings): Promise<Code> {
  const read: FileNames[] = [];
  for (const path of paths.filter((one) => matches(one, covers))) {
    const found = await names.of(path, files.read(folder === '' ? path : `${folder}/${path}`) ?? '');
    if (found !== null) read.push(found);
  }
  return { names: read, files: new Set(paths) };
}
