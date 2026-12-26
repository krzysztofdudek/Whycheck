import type { Clock } from './clock.ts';
import type { Files } from './files.ts';
import type { Git } from './git.ts';
import type { Models } from './models.ts';
import type { Names } from './names.ts';
import type { Product } from './product.ts';

export interface Outside {
  files: Files;
  git: Git;
  models: Models;
  product: Product;
  names: Names;
  clock: Clock;
}
