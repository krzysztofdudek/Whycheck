// What the head of the page tells a browser, a search engine and a site that shows a link to it.
import tokens from '../theme/tokens.json' with { type: 'json' };
import { DOCS_HOME, HOME, PATH } from '../theme/address.mjs';
import { GITHUB, manifest, NPM } from '../theme/brand.ts';
import { CARD, cardHead, twitterHead } from '../theme/card.mjs';
import { AUTHOR, iconHead, jsonLdText, SOFTWARE_ID, WEBSITE } from '../theme/seo.mjs';
import { countVisits } from '../theme/visits.mjs';

const [PAGE, QUESTIONS] = ['page', 'questions'].map((name) => `${HOME}#${name}`);
const ref = (id) => ({ '@id': id });

const attribute = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pair = ([key, value]) => (value === '' ? ` ${key}` : ` ${key}="${attribute(value)}"`);
const tag = ([name, attributes]) => `<${name}${Object.entries(attributes).map(pair).join('')}>`;

const software = ({ definition, version, systems, node, git, tar, date: released }) => ({
  '@type': 'SoftwareApplication',
  '@id': SOFTWARE_ID,
  isPartOf: ref(WEBSITE['@id']),
  name: 'Whycheck',
  description: definition,
  url: HOME,
  image: CARD.url,
  applicationCategory: 'DeveloperApplication',
  applicationSubCategory: 'Command-line tool',
  operatingSystem: systems.replace(' and ', ', '),
  softwareVersion: version,
  dateModified: released,
  softwareRequirements: `${node}, ${git}, ${tar}`,
  softwareHelp: { '@type': 'WebSite', '@id': `${DOCS_HOME}#website`, name: 'Whycheck', alternateName: 'Whycheck documentation', url: DOCS_HOME },
  releaseNotes: `${DOCS_HOME}/changelog`,
  license: `https://spdx.org/licenses/${manifest.license}.html`,
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  downloadUrl: NPM,
  sameAs: [GITHUB, NPM],
  author: ref(AUTHOR['@id']),
});

const source = () => ({
  '@type': 'SoftwareSourceCode',
  '@id': `${HOME}#source`,
  name: 'Whycheck',
  codeRepository: GITHUB,
  programmingLanguage: 'TypeScript',
  license: `https://spdx.org/licenses/${manifest.license}.html`,
  targetProduct: ref(SOFTWARE_ID),
  author: ref(AUTHOR['@id']),
});

const webPage = ({ title, description }, date) => ({
  '@type': 'WebPage',
  '@id': PAGE,
  url: HOME,
  name: title,
  description,
  inLanguage: 'en',
  dateModified: date,
  isPartOf: ref(WEBSITE['@id']),
  about: ref(SOFTWARE_ID),
  mainEntity: ref(SOFTWARE_ID),
  primaryImageOfPage: { '@type': 'ImageObject', url: CARD.url, width: CARD.width, height: CARD.height },
  author: ref(AUTHOR['@id']),
});

const faq = (questions) => ({
  '@type': 'FAQPage',
  '@id': QUESTIONS,
  inLanguage: 'en',
  isPartOf: ref(PAGE),
  mainEntity: questions.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
});

export function structured(shown, questions, date) {
  const graph = [WEBSITE, webPage(shown.head, date), software(shown.head), source(), AUTHOR, faq(questions)];
  return { '@context': 'https://schema.org', '@graph': graph };
}

// What every page asks for before it paints. The fonts are named here so that they arrive in time for the first text.
export const earlyTags = (fonts, styles) => [
  ...iconHead(PATH).map(tag),
  tag(['meta', { name: 'theme-color', content: tokens.colors.paper }]),
  tag(['meta', { name: 'color-scheme', content: 'light' }]),
  ...fonts.map((href) => tag(['link', { rel: 'preload', href, as: 'font', type: 'font/woff2', crossorigin: '' }])),
  `<style>${styles}</style>`,
  `<script>${countVisits}</script>`,
].join('\n');

export function headTags(shown, questions, date) {
  const { title, description } = shown.head;
  const tags = [
    ['link', { rel: 'canonical', href: HOME }],
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' }],
    ['meta', { name: 'author', content: AUTHOR.name }],
    ['link', { rel: 'author', href: AUTHOR.url }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: WEBSITE.name }],
    ['meta', { property: 'og:locale', content: 'en_US' }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { property: 'og:url', content: HOME }],
    ...cardHead(),
    ...twitterHead(title, description),
  ];
  return [...tags.map(tag), `<script type="application/ld+json">${jsonLdText(structured(shown, questions, date))}</script>`].join('\n');
}
