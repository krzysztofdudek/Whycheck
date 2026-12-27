// The bar at the top and the footer of the page and of the documentation: their links, their words and their markup. Their look is in frame-page.css and frame-docs.css.
import { DOCS, HOME } from './address.mjs';
import { GITHUB, manifest, NPM } from './brand.ts';
import { AUTHOR } from './seo.mjs';

// The page is typeset and filled after these are put into it, so the names in {{}} are those of index.html.
export const pageFrame = {
  'frame:bar': `<header class="bar">
  <a class="name" href="{{path}}">Whycheck</a>
  <nav aria-label="Whycheck"><a href="#start">Start</a><a href="{{docs}}">Docs</a><a href="{{github}}">GitHub</a></nav>
</header>`,
  'frame:lost': `<header class="bar"><a class="name" href="{{path}}">Whycheck</a></header>`,
  'frame:foot': `<footer class="field end" aria-labelledby="end-title">
  <h2 id="end-title">What do you want to do?</h2>
  <div class="two ways"><div><h3>Use Whycheck</h3>
  <ul class="tasks">
    <li><a class="rule" href="#start">Start in four steps</a></li>
    <li><a href="{{docs}}">Read the documentation</a></li>
    <li><a href="{{ci}}">Copy the CI workflow</a></li>
  </ul></div>
  <div class="other"><h3>See its sibling</h3>
  <ul class="tasks">
    <li><a href="{{lawcheck}}">Look at Lawcheck</a></li>
  </ul>
  <p class="aside">Lawcheck holds how the code is built. Whycheck holds what the product does.</p></div></div>
  <div class="made">
    <p>Whycheck is its own first user. The decisions behind it, with the words they come from, lie in <a href="{{github}}/tree/main/.whycheck">its repository</a>.</p>
    <div>
    <p>Made by {{author}}. <span class="keep">Whycheck {{version}}</span>, {{license}}.</p>
    <p class="links"><a href="{{github}}">GitHub</a><a href="{{github}}/issues">Report a problem</a><a href="{{npm}}">npm</a><a href="{{github}}/blob/main/CHANGELOG.md">Changelog</a></p>
    {{ahead}}
    </div>
  </div>
</footer>`,
};

export const docsBar = [
  { text: 'About Whycheck', link: HOME, target: '_self', rel: '' },
  { text: 'GitHub', link: GITHUB },
];

const FOOT_LINKS = [
  ['About Whycheck', HOME],
  ['GitHub', GITHUB],
  ['Report a problem', `${GITHUB}/issues`],
  ['npm', NPM],
  ['Changelog', `${DOCS}/changelog`],
];

export const docsFoot = [
  `<p class="links">${FOOT_LINKS.map(([text, link]) => `<a href="${link}">${text}</a>`).join('')}</p>`,
  `<p>Made by <a href="${AUTHOR.url}">${AUTHOR.name}</a>. These pages describe <span class="version">whycheck ${manifest.version}</span>, free and open source under the MIT license.</p>`,
].join('');
