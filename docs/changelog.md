# Changelog

## 0.2.1 (2026-12-29)

### Before you upgrade

- `whycheck accept --except` now stops with exit 2 and writes nothing when you give it a word, an empty value or a number of no waiting story. Before, it passed over them and accepted the rest. Remove them from your scripts.

### Added

- `whycheck accept` takes `--shown 2,5,7`, the numbers of the stories you saw, as `whycheck stories` printed them. Only those are accepted, and the source that keeps your yes lists them with their numbers. `--except` counts by the same numbers. The other stories go on waiting.
- The docs say that a sentence which only loses a part needs a yes too, and which of your words can be that yes (`whycheck docs whose-yes`). They also say how many helpers a day of changing rules took (`whycheck docs costs-and-limits`).

### Changed

- `whycheck stories`, `whycheck prime` and the skill ask your agent to show you as many stories as you can take in, and to say which.

### Fixed

- When you accepted stories, the source listed every waiting story as shown to you, also those you never saw.
- When newer words took back older ones, the question Whycheck asked about it did not mark which were which, and the model could take the newer words for the ones put aside.

## 0.2.0 (2026-12-29)

### Before you upgrade

- `whycheck agree` needs `--answers "<what they were shown>"` and stops without it. Add it to every script or instruction of your own that calls `agree`.
- An option that a command does not take now stops the command with exit 2. Before, an option of another command was ignored. Remove such options from your scripts.
- The `answer` of a choice in `whycheck owner` ends with `--answers` and `<what they were shown>`. A program that fills in this command has to fill that in too.
- `whycheck docs <command>`, such as `whycheck docs check`, no longer prints the part about one command. Use `whycheck docs commands`, which has all of them.

### Added

- The setting `gate` in `.whycheck/config.yaml` names the hook in which your repository runs `whycheck check --commit` itself. Then Whycheck does not ask you to run `whycheck hook`, and `whycheck doctor` names that place.
- `whycheck --version` prints the version, and `whycheck --help` the list of commands. Both work behind a command and without a repository.
- Whycheck has docs: how to install it, a quick start by hand, how to begin in a product you already have, how to talk with your agent, every command, every file and every finding. `whycheck docs` lists the pages by section, and `whycheck docs <topic>` prints one. The pages come with the package, so they fit the version you have and need no network.
- The same pages are on the web, with a search, at [chrisdudek.com/toolbox/whycheck/docs](https://chrisdudek.com/toolbox/whycheck/docs).

### Changed

- The source that `whycheck agree` writes holds under `Answers:` only what you passed. Before, it held the text of each sentence.
- When Whycheck has a model judge whether a sentence follows from a quote, the model now sees what the quoted words answered, so a short yes counts for what was shown.
- `whycheck docs` without a topic prints the list of pages in place of one long page.
- `whycheck init`, and the errors about a missing contract or a wrong setting, name the page that shows the form.
- `whycheck review` has a second helper confirm what it finds in an answer of your product's assistant, as with every other finding. The finding names the question, and `whycheck overrule` can set it aside.
- The commit hook lets a commit through that changes nothing, such as an empty one or one in which you only correct the message.

### Fixed

- A "No." said again after a "Yes." about the same matter was not kept as a new source, so the last file held the "Yes.". `whycheck add`, `say` and `agree` now keep it anew.
- With `--scope`, the hook that `whycheck hook` wrote refused every commit with "there is no graph here", unless `WHYCHECK_SCOPE` was set too. It now keeps the folder of the graph. Run `whycheck --scope <folder> hook` again in each clone that has the old hook.
- The first `whycheck check` of a new area printed `no example` while the question that brings the examples was still waiting.
- Counts of one read "1 faults" or "1 sentences".

## 0.1.0 (2026-12-27)

The first release. Your AI agent forgets what you decided, and Whycheck remembers. It needs Node 24 and git, and runs on Linux, macOS and Windows.

### Added

- `whycheck init` begins a graph of agreed sentences in your repository, in `.whycheck/`. Each sentence quotes the person who said it, with the date, and a yes is kept with the question it answered.
- `whycheck check` says whether a change is what was agreed. It finds sentences that do not say what the person said, sentences that contradict each other, results that changed without a decision, and code that no sentence asks for.
- `whycheck hook` puts that check before every commit. A commit that does not pass is refused.
- `whycheck review` reads whole files for hard bugs and hidden behaviour. It is meant for the time before a release and takes many helpers: 266 questions for a product of 211 files.
- `whycheck diff` shows which results a change alters, and which sentence is behind each. `whycheck explain` leads from a place in the code to the words it comes from, and back.
- `whycheck stories` tells the rules of an area as events with dates and sums, so that a person can say yes to them before there is code.
- `whycheck owner` and `whycheck say` give the questions that wait for a person as data, with options and a recommendation, and take the answer.
- A plugin for Claude Code, Codex, GitHub Copilot CLI and Google Antigravity has the agent look at the graph before it answers a message about the product. In Antigravity no live session has run it yet.
- Old code does not block. Names that were there before you began are counted as debt.
- Whycheck calls no language model of its own. Helpers of your agent answer its questions, so it needs an agent that can start them.
- An optional decision model, SubQ, notices when the agent ends its turn with the promise of an answer. It takes `SUBQ_API_KEY`. With `private: true` nothing is sent to it.

Next: [Whycheck](index.md)
