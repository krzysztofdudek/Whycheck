# Whycheck

A coding agent does what the last message says. It does not know that somebody decided the opposite two months ago, who that was, and what it costs to change it.

Whycheck keeps what was agreed in the repository, as short sentences. Each one quotes the person who said it, with the date. When you ask for a change, the agent holds your words against those sentences first. It tells you what will change, who gets something worse, and who agreed the present rule. Then it asks one question, and only after your answer it writes code. `whycheck check` stops a commit whose code no approved sentence asks for.

One sentence looks like this:

```yaml
lost ticket:
  text: A lost ticket costs 50 zł on top of the whole stay.
  from:
    - { source: "2026-12-26 Ania, lost ticket", quote: "Make it 50." }
  at: src/parking.mjs#fee
```

## Install it

It needs Node 24, git and one of Claude Code, Codex, GitHub Copilot CLI and Google Antigravity, on Linux, macOS or Windows.

1. Install the program: `npm install --global whycheck`.
2. Add the plugin to your agent, and start a new session:
   - Claude Code: `claude plugin marketplace add krzysztofdudek/Whycheck`, then `claude plugin install whycheck@whycheck-marketplace`
   - Codex: `codex plugin marketplace add krzysztofdudek/Whycheck`, then `codex plugin add whycheck@whycheck-marketplace`
   - Copilot CLI: `copilot plugin marketplace add krzysztofdudek/Whycheck`, then `copilot plugin install whycheck@whycheck-marketplace`
   - Antigravity: clone this repository, then `agy plugin install <clone>/plugin`
3. In your repository, `whycheck init` writes the settings and `whycheck hook` puts the check before every commit.

In a repository with `.whycheck/`, every message is then held against the graph before the agent answers. The skill `whycheck` says how to begin a graph, also in a product that is there already.

- `whycheck check` says whether a change is what was agreed. It is quick, and `whycheck hook` puts it before every commit.
- `whycheck review` reads what no run shows, before a release or when somebody asks.
- A text under every message of the person has the agent look at the graph before it answers, and at the end of a turn a hook sends it back when code changed without a decision.

What each command prints is in [design/commands.md](design/commands.md), and how Whycheck is made in [design/architecture.md](design/architecture.md). Its own graph is in [.whycheck/graph](.whycheck/graph).

Whycheck asks no language model itself. The agent you talk with has its helpers build and read, and the program runs, compares and keeps what they found. It cannot prove that a helper answered and not the agent itself. `SUBQ_API_KEY` lets a decision model see when an answer was only promised. `whycheck doctor` says what is missing.

## What it cannot promise

- A model reads the changed lines, so something nobody asked for can slip through when no result shows it.
- It costs time and tokens. In my trials a check of one small change took from half a minute to three minutes and up to 2 dollars at list prices. A whole review of 211 files took ten minutes and 19 dollars.
- It was tried on small products and in trials where a model played the person. No team has worked with it yet.
- A core where many events meet needs a simulator of its own. In the trials exact sentences showed a third of the real defects of such a core.
- Speed under load, networks and a real database are not tried.
- The plugin for Antigravity installs and its hooks answer as its documentation asks. No session of Antigravity has run it yet. The helpers were tried live in Claude Code alone.

## License

[MIT](LICENSE). Made by [Krzysztof Dudek](https://chrisdudek.com).
