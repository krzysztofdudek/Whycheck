# Whycheck

A graph of agreed sentences says how a product works. Whatever anybody says about the product meets that graph first, and an agent tells them plainly what their words will cause. The code follows the graph: no code is there without an approved sentence behind it.

The name is a working name.

## Use it

It needs Node 24, git and Claude Code. `npm ci && npm run pack` makes `dist/plugin/`, and `claude --plugin-dir <that folder>` starts a session with it. In a repository with `.whycheck/`, every message is then held against the graph before the agent answers. The skill `whycheck` says how to begin a graph.

What each command prints is in [design/commands.md](design/commands.md), and how Whycheck is made in [design/architecture.md](design/architecture.md). Its own graph is in [.whycheck/graph](.whycheck/graph).

## What it does not do yet

- It does not check by itself that a sentence says no more and no less than the words it quotes. The agent and the person do.
- It shows no stories with results to the person, and it makes no random worlds.
- It does not compare screens with drawings.
- It has no step for CI, though `whycheck check` can run there.
