# Changelog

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
