# Whycheck

A graph of agreed sentences says how a product works. Whatever anybody says about the product meets that graph first, and an agent tells them plainly what their words will cause. The code follows the graph: no code is there without an approved sentence behind it.

The name is a working name.

## Use it

It needs Node 24, git and one of Claude Code, Codex, GitHub Copilot CLI and Google Antigravity, on Linux, macOS or Windows. `npm ci && npm run pack` makes `dist/plugin/`, a plugin for all four; `claude --plugin-dir <that folder>` starts a session with it, and `agy plugin install <that folder>` puts it into Antigravity. Outside Claude Code put `bin/` of that folder on `PATH`, or the gate before a commit cannot find the program and lets the commit through, with a note. In a repository with `.whycheck/`, every message is then held against the graph before the agent answers. The skill `whycheck` says how to begin a graph, also in a product that is there already.

- `whycheck check` says whether a change is what was agreed. It is quick, and `whycheck hook` puts it before every commit.
- `whycheck review` reads what no run shows, before a release or when somebody asks.
- A text under every message of the person has the agent look at the graph before it answers, and at the end of a turn a hook sends it back when code changed without a decision.

What each command prints is in [design/commands.md](design/commands.md), and how Whycheck is made in [design/architecture.md](design/architecture.md). Its own graph is in [.whycheck/graph](.whycheck/graph).

Whycheck asks no language model itself. The agent you talk with has its helpers build and read, and the program runs, compares and keeps what they found. It cannot prove that a helper answered and not the agent itself. `SUBQ_API_KEY` lets a decision model see when an answer was only promised. `whycheck doctor` says what is missing.

## What it cannot promise

- A model reads the changed lines, so something nobody asked for can slip through when no result shows it.
- It was tried on small products and in trials where a model played the person. No team has worked with it yet.
- A core where many events meet needs a simulator of its own. In the trials exact sentences showed a third of the real defects of such a core.
- Speed under load, networks and a real database are not tried.
