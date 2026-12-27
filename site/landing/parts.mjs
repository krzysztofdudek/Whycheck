// The pieces of the page that are drawn from facts: the example with its lines, the commands with a button that copies them, the choice of an agent, the checks, the limits and the trial.
import { GITHUB, LAWCHECK } from '../theme/brand.ts';
import { DOCS_HOME } from '../theme/address.mjs';
import { depth, printed } from '../theme/printed.mjs';
import { AUTHOR } from '../theme/seo.mjs';

export const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Each line keeps its line feed inside its own span, so that a copy or a reader without styles gets the text of the file.
function lines(text, { marked = () => false, numbered = false, draw = escape } = {}) {
  const rows = text.split('\n').map((row, at, all) => {
    const name = `l${depth(row) ? ` in${depth(row)}` : ''}${marked(row, at + 1) ? ' hit' : ''}`;
    return `<span class="${name}"${numbered ? ` data-n="${at + 1}"` : ''}>${draw(row)}${at + 1 < all.length ? '\n' : ''}</span>`;
  });
  return `<pre class="${numbered ? 'text numbered' : 'text'}"><code>${rows.join('')}</code></pre>`;
}

// A browser breaks a line after a hyphen. A name, a path or an option with one stays whole while it fits on a line of its own.
const whole = (text) => text.replace(/(?<![^ ])(?:[^ <>]*\w-\w[^ <>]*|--[\w-]+)/g, '<i>$&</i>');

const drawn = (row) => printed(whole(escape(row)));

// Who said it and when stays together on a line of its own when the words before it fill theirs.
const signed = (row) => escape(row).replace(/(&quot; {3})(\S.*)$/, '$1<i class="by">$2</i>');

// What people and the agent say in README.md stands in straight marks, and the page sets them as a printer would.
const curly = (text) => escape(text.replace(/"([^"]*)"/g, '“$1”'));

const paragraphs = (texts) => texts.map((text) => `<p>${curly(text)}</p>`).join('');

// llms.txt is Markdown, and the texts of README.md come here as HTML.
export const markdownOf = (text) => text.replace(/<a href="([^"]+)">([^<]+)<\/a>/g, '[$2]($1)').replace(/<\/?code>/g, '`').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export function exampleParts({ code, graph, output, file, line, undone, price, old, day }) {
  return {
    'example:day': day.replace(' ', '&nbsp;'),
    'example:price': price,
    'example:old': old,
    'example:file': escape(file),
    'example:line': line,
    'example:undone': escape(undone).replace(' = ', ' <wbr>=&nbsp;'),
    'example:graph': lines(graph, { marked: (row) => row.includes(' Ania, ') }),
    'example:code': lines(code, { marked: (_, at) => at === Number(line), numbered: true }),
    'example:broken': `<pre class="text numbered"><code><span class="l hit" data-n="${line}">${escape(code.split('\n')[Number(line) - 1].replace(`= ${price}`, `= ${old}`))}</span></code></pre>`,
    'example:output': lines(output, { marked: (row) => row.startsWith('   why:'), draw: drawn }),
  };
}

export function copied(commands, what) {
  const text = commands.map((command, at) => `<span class="l">${whole(escape(command))}${at + 1 < commands.length ? '\n' : ''}</span>`).join('');
  return `<div class="copy${commands.length > 1 ? ' many' : ''}"><pre><code>${text}</code></pre><button type="button" data-copy aria-label="Copy ${what}">Copy</button></div>`;
}

// Radio buttons choose the agent, so the choice works without a script and with the arrow keys.
export function agentTabs(agents, notes) {
  const all = Object.entries(agents).map(([name, commands], at) => ({ name, commands, id: `agent-${at + 1}`, on: at === 0 ? ' checked' : '' }));
  const heads = all.map(({ name, id, on }) => `<input type="radio" name="agent" id="${id}"${on}><label for="${id}">${escape(name)}</label>`);
  const note = (name) => (notes[name] ? `<p class="hint">${notes[name]}</p>` : '');
  const panel = ({ name, commands }) => `<div class="tab" data-for="${escape(name)}">${copied(commands, `the commands for ${name}`)}${note(name)}</div>`;
  return `${heads.join('')}${all.map(panel).join('')}`;
}

const CHECK_LOOKS = ['rule', 'script', 'code', 'stop'];

// Who answers each check: a program compares results, and a helper judges words.
const JUDGES = ['Read by a helper', 'Read by a helper', 'Run by a program', 'Read by a helper'];

export function checkFields(checks) {
  if (checks.length !== CHECK_LOOKS.length) throw new Error(`site/landing: README.md lists ${checks.length} checks, and the page has fields for ${CHECK_LOOKS.length}`);
  return checks.map(({ name, text }, at) => `<div class="field ${CHECK_LOOKS[at]}"><h3>${escape(name)}</h3><p>${text}</p><p class="when">${JUDGES[at]}</p></div>`).join('\n');
}

export const limitItems = (limits) => limits.map(({ name, text }) => `<li><h3>${escape(name)}</h3><p>${text}</p></li>`).join('\n');

// A phone sets each row of the table in two lines, and the roles keep it a table for a screen reader.
export function trialTable([[, ...heads], ...rows]) {
  const head = heads.map((text) => `<th scope="col" role="columnheader">${escape(text)}</th>`).join('');
  const row = ([name, ...cells]) => {
    const [what, model, runs] = name.split(', ');
    return `<tr role="row"${what === 'Whycheck' ? ' class="own"' : ''}><th scope="row" role="rowheader">${escape(what)} <span>${escape(model)}, ${escape(runs).replace(' ', '&nbsp;')}</span></th>${cells.map((cell) => `<td role="cell">${escape(cell).replace(/^[\d, andto]*\d/, '<span class="keep">$&</span>')}</td>`).join('')}</tr>`;
  };
  return `<table role="table"><thead role="rowgroup"><tr role="row"><td role="cell"></td>${head}</tr></thead><tbody role="rowgroup">${rows.map(row).join('')}</tbody></table>`;
}

const AHEAD = (version) =>
  `<p class="ahead">The changelog lists under Unreleased what ${version} does not have yet.</p>`;

export function factParts(shown) {
  const { github, npm } = shown.links;
  return {
    ...exampleParts(shown.example),
    ...Object.fromEntries(Object.entries(shown.said).map(([name, text]) => [`said:${name}`, text])),
    ...Object.fromEntries(Object.entries(shown.agents).map(([name, commands]) => [`llms:${name.toLowerCase().replace(' ', '-')}`, commands.join('\n')])),
    explained: lines(shown.explained, { marked: (row) => row.includes(' Ania, '), draw: signed }),
    asked: paragraphs(shown.asked),
    answered: paragraphs(shown.answered.slice(1)),
    'answered:first': curly(shown.answered[0]),
    checks: checkFields(shown.checks),
    limits: limitItems(shown.limits),
    'cost:check': shown.cost.check,
    'cost:review': shown.cost.review,
    'cost:check:most': shown.cost.most,
    'cost:review:sum': shown.cost.sum,
    table: trialTable(shown.table),
    install: copied(shown.install, 'the install command'),
    agents: agentTabs(shown.agents, shown.notes),
    gate: copied(shown.gate, 'the commands for the check before a commit'),
    version: `<span class="version">${shown.head.version}</span>`,
    ahead: shown.head.ahead ? AHEAD(shown.head.version) : '',
    license: shown.license,
    author: `<a href="${AUTHOR.url}">${AUTHOR.name}</a>`,
    'llms:install': shown.install.join('\n'),
    'llms:codex-note': shown.notes.Codex,
    'llms:author': `[${AUTHOR.name}](${AUTHOR.url})`,
    'llms:topics': shown.topics.map(({ id, title }) => `- [Documentation: ${title}](${DOCS_HOME}/${id})`).join('\n'),
    'llms:gate': shown.gate.join('\n'),
    'llms:limits': shown.limits.map(({ text }) => `- ${text}`).join('\n'),
    definition: shown.head.definition,
    github,
    npm,
    lawcheck: LAWCHECK,
    ci: `${github}/blob/main/design/ci.yml`,
  };
}
