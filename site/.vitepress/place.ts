import { HOME } from '../theme/address.mjs';
import { TOPICS } from '../theme/topics.mjs';
import { heads, HOME_NAME, SITE_NAME } from './head.ts';
import { read } from './markdown.ts';
import groups from './tasks.json' with { type: 'json' };

type Topic = { id: string; title: string };

interface Link {
  text: string;
  link: string;
  target?: string;
}

// What the theme draws around the text of a page. It travels in the front matter, the one part of a page's data that VitePress leaves alone.
export interface Place {
  heading: string;
  title: string;
  slug: string;
  trail: Link[];
  groups?: Array<{ name: string; tasks: Array<Link & { kind?: string }> }>;
  previous?: Link;
  next?: Link;
  related: Link[];
  changed?: { date: string; text: string };
}

const titleOf = (id: string): string => {
  const topic = TOPICS.find((entry: Topic) => entry.id === id);
  if (topic === undefined) throw new Error(`docs site: the page ${id} is not in docs/topics.json`);
  return id === 'index' ? HOME_NAME : topic.title;
};
const pathOf = (id: string): string => (id === 'index' ? '/' : `/${id}`);
const linkTo = (id: string, text = titleOf(id)): Link => ({ text, link: pathOf(id) });

// The steps from the product to the page, the page itself left out.
export const trailOf = (id: string): Link[] => (id === 'index' ? [] : [{ text: SITE_NAME, link: HOME, target: '_self' }, { text: 'Documentation', link: '/' }]);

// Written here and not in the browser, where the first date of a page costs a phone more time than the rest of the block.
const inWords = (date: string) => ({
  date,
  text: new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
});

// One short word alone in the last line of a title looks like a mistake, so the last two words stay together.
const tied = (text: string): string => text.replace(/ (\S+) (\S+)$/, (whole, one: string, two: string) => (one.length + two.length > 18 ? whole : ` ${one}\u00a0${two}`));

const tile = ({ page, text, kind }: { page: string; text: string; kind?: string }) => ({ ...linkTo(page, text), kind });

export function placeOf(id: string, changed?: string): Place {
  const at = TOPICS.findIndex((topic: Topic) => topic.id === id);
  const { slug, next } = read.get(id)!;
  const place: Place = { heading: titleOf(id), title: tied(titleOf(id)), slug, trail: trailOf(id), related: [] };
  if (changed !== undefined) place.changed = inWords(changed);
  if (id === 'index') place.groups = groups.map(({ name, tasks }) => ({ name, tasks: tasks.map(tile) }));
  if (at > 0) place.previous = linkTo(TOPICS[at - 1]!.id);
  if (next !== undefined) place.next = linkTo(next);
  const beside = [place.previous?.link, place.next?.link];
  place.related = heads[at]!.related.map((other) => linkTo(other)).filter(({ link }) => !beside.includes(link));
  return place;
}
