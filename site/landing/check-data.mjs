// The checks of what the page tells a search engine and a model in data: the JSON-LD and llms.txt.
import { DOCS_HOME, HOME } from '../theme/address.mjs';
import { AUTHOR, jsonLdOf, personProblems, SOFTWARE_ID, WEBSITE } from '../theme/seo.mjs';
import { questionsOf } from './words.mjs';

const IDS = { WebSite: WEBSITE['@id'], WebPage: `${HOME}#page`, SoftwareApplication: SOFTWARE_ID, FAQPage: `${HOME}#questions` };
// Each node says which other one it belongs to, so a search engine reads one graph and not five separate things.
const TIES = [
  ['SoftwareApplication', 'isPartOf', 'WebSite'],
  ['WebPage', 'isPartOf', 'WebSite'],
  ['WebPage', 'mainEntity', 'SoftwareApplication'],
  ['FAQPage', 'isPartOf', 'WebPage'],
];

// chrisdudek.com publishes the WebSite and the Person that these ids name.
export function graphProblems(index) {
  const { nodes, problems: out } = jsonLdOf(index, 'index.html');
  if (out.length > 0) return out;
  const nodeOf = (type) => nodes.find((node) => node['@type'] === type);
  const whole = (value) => nodes.find((node) => value?.['@id'] !== undefined && node['@id'] === value['@id']) ?? value;
  for (const [type, id] of Object.entries(IDS)) {
    const found = nodeOf(type)?.['@id'];
    if (found !== id) out.push(`the ${type} of the JSON-LD has the @id ${JSON.stringify(found)}, not ${id}`);
  }
  for (const [type, key, other] of TIES) {
    if (nodeOf(type)?.[key]?.['@id'] !== IDS[other]) out.push(`the ${type} of the JSON-LD does not name the ${other} as its ${key}`);
  }
  const application = nodeOf('SoftwareApplication');
  if (typeof application?.image !== 'string' || application.image === '') out.push('the SoftwareApplication of the JSON-LD has no image');
  out.push(...personProblems(whole(application?.author), 'the SoftwareApplication of the JSON-LD'));
  for (const type of ['WebPage', 'SoftwareSourceCode']) if (nodeOf(type)?.author?.['@id'] !== AUTHOR['@id']) out.push(`the ${type} of the JSON-LD does not name ${AUTHOR['@id']} as its author`);
  return [...out, ...questionProblems(index, nodeOf('FAQPage'))];
}

// A search engine drops the data of a question that the page does not show in the same words.
export function questionProblems(index, faq) {
  const shown = questionsOf(index);
  const told = (faq?.mainEntity ?? []).map((one) => ({ question: one.name, answer: one.acceptedAnswer?.text }));
  if (shown.length === 0) return ['index.html shows no questions'];
  if (JSON.stringify(shown) === JSON.stringify(told)) return [];
  const differ = shown.find(({ question, answer }) => !told.some((one) => one.question === question && one.answer === answer));
  return [`the FAQPage of the JSON-LD holds ${told.length} questions and the page ${shown.length}${differ ? `, and it lacks "${differ.question}" with the answer the page gives` : ', in another order or with more'}`];
}

export function llmsProblems(text, facts) {
  if (text === null) return ['llms.txt is missing'];
  const out = [];
  const lines = text.split('\n');
  if (lines[0] !== '# Whycheck') out.push('llms.txt does not open with the heading # Whycheck');
  if (!lines.includes(`> ${facts.head.definition}`)) out.push('llms.txt does not say what Whycheck is in the sentence of the page');
  const html = /<\/?[a-z][^>\n]*>|&(?:lt|gt|quot|amp);/.exec(text.replace(/`[^`\n]*`/g, ''));
  if (html) out.push(`llms.txt holds HTML: ${html[0]}`);
  const hasBlock = (commands) => text.includes(['```', ...commands, '```'].join('\n'));
  if (!hasBlock(facts.install)) out.push(`llms.txt does not give the install command ${facts.install.join('; ')}`);
  if (!hasBlock(facts.gate)) out.push('llms.txt does not give the commands of the check before a commit');
  for (const [agent, commands] of Object.entries(facts.agents)) {
    if (!lines.includes(`### ${agent}`) || !hasBlock(commands)) out.push(`llms.txt does not name the agent ${agent} with its commands`);
  }
  const { github, npm } = facts.links;
  const links = [['This page', HOME], ['The documentation', DOCS_HOME], ['GitHub', github], ['Report a problem', `${github}/issues`], ['npm', npm]];
  for (const [name, href] of links) if (!lines.includes(`- [${name}](${href})`)) out.push(`llms.txt does not link ${name} at ${href}`);
  return out;
}
