import type { Clock } from './clock.ts';
import type { Files } from './files.ts';
import type { Git } from './git.ts';
import type { Models } from './models.ts';
import type { Names } from './names.ts';
import type { Product } from './product.ts';
import type { Screens } from './screens.ts';
import type { Sieve } from './sieve.ts';

export interface Outside {
  files: Files;
  git: Git;
  models: Models;
  product: Product;
  names: Names;
  sieve: Sieve;
  screens: Screens;
  // Set when .whycheck/ lies outside the repository of the product: the git that keeps it.
  graphGit: Git | null;
  clock: Clock;
}
