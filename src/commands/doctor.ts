import type { Answer } from '../core/report/fault.ts';
import { columns } from '../core/report/fault.ts';
import type { Outside } from '../ports/outside.ts';
import { TOLD } from '../core/sieve/questions.ts';
import { TOP, openWorld } from '../steps/open-world.ts';
import { proven } from '../steps/builds.ts';

// Tries each thing outside that Whycheck needs, and says what is missing without it.
export async function doctor(outside: Outside): Promise<Answer> {
  const { settings, graph, areas } = openWorld(outside.files, TOP);
  const [base, model, decision, screen] = await Promise.all([
    outside.git.base(null),
    outside.models.ask({ model: settings.models.read, effort: 'low', system: 'You answer.', prompt: 'Answer with the word yes.' }),
    settings.private || settings.decisions.provider === 'none' ? null : outside.sieve.ask(settings.decisions.model, { fragment: 'We close at five.' }, { told: TOLD }),
    Object.keys(settings.screens).length === 0 ? undefined : outside.screens.draw('.whycheck/config.yaml', { width: 100, height: 100 }),
  ]);
  const bare = areas.filter((area) => proven(outside, area) === null).map(({ name }) => name);
  const rows = [
    ['graph', `${graph.size} sentences, ${areas.length} areas with a contract`],
    ['git', base === null ? 'no commit yet, so everything counts as new' : `a change is measured from ${base.slice(0, 8)}`],
    ['models', model === null ? `NO ANSWER FROM ${settings.models.provider}: ${outside.models.problem()}; without it nothing is held against the graph` : `${settings.models.provider} answers`],
    ['decision model', settings.private ? 'not asked, the sources are private' : settings.decisions.provider === 'none' ? 'none is set, a stronger and dearer model judges' : decision === null ? `no answer from ${settings.decisions.provider}, a stronger and dearer model judges; it takes SUBQ_API_KEY, or WHYCHECK_DECISIONS_ENDPOINT with the address of a gateway` : `${settings.decisions.provider} answers`],
    ['screens', screen === undefined ? 'none are drawn' : screen === null ? 'NO BROWSER: install Chrome, or name one in WHYCHECK_BROWSER' : 'can be drawn'],
    ['proven builds', bare.length === 0 ? 'at hand' : `missing for ${bare.join(', ')}; until whycheck examples makes them, clash is slower and no worlds are met`],
  ];
  return { text: `${columns(rows)}\n`, exit: model === null || screen === null ? 2 : 0 };
}
