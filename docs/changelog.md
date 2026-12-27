# Changelog

## Unreleased

### Before you upgrade

- `whycheck docs <command>`, such as `whycheck docs check`, no longer prints the part about one command. Use `whycheck docs commands`, which has all of them.

### Added

- Whycheck has docs: how to install it, a quick start by hand, how to begin in a product you already have, how to talk with your agent, every command, every file and every finding. `whycheck docs` lists the pages by section, and `whycheck docs <topic>` prints one. The pages come with the package, so they fit the version you have and need no network.
- The same pages are on the web, with a search, at [chrisdudek.com/toolbox/whycheck/docs](https://chrisdudek.com/toolbox/whycheck/docs).

### Changed

- `whycheck docs` without a topic prints the list of pages in place of one long page.
- `whycheck init`, and the errors about a missing contract or a wrong setting, name the page that shows the form.
- `whycheck review` has a second helper confirm what it finds in an answer of your product's assistant, as with every other finding. The finding names the question, and `whycheck overrule` can set it aside.
- The commit hook lets a commit through that changes nothing, such as an empty one or one in which you only correct the message.

### Fixed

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
