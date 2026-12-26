import { importsOf } from './lib/code.mjs';

const DOORS = ['adapter', 'program', 'runner'];
const TEXT_TO_DATA = 'yaml';

export function check({ files: [file] }) {
  if (DOORS.some((door) => file.is(door))) return [];
  return importsOf(file.text)
    .filter(({ module }) => !module.startsWith('.') && !(module === TEXT_TO_DATA && file.is('core')))
    .map(({ line, module }) => ({ line, message: `imports ${module}; take it through a port of src/ports/, whose adapter may import it` }));
}
