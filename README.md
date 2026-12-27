# Whycheck

A graph of agreed sentences says how a product works. Whatever anybody says about the product meets that graph first, and an agent tells them plainly what their words will cause. The code follows the graph: no code is there without an approved sentence behind it.

The name is a working name.

## Use it

It needs Node 24, git and one of Claude Code, Codex and GitHub Copilot CLI, on Linux, macOS or Windows. `npm ci && npm run pack` makes `dist/plugin/`, a plugin for all three; `claude --plugin-dir <that folder>` starts a session with it. In a repository with `.whycheck/`, every message is then held against the graph before the agent answers. The skill `whycheck` says how to begin a graph.

What each command prints is in [design/commands.md](design/commands.md), and how Whycheck is made in [design/architecture.md](design/architecture.md). Its own graph is in [.whycheck/graph](.whycheck/graph).

Its own questions go to Claude Code, unless the settings name one of eight other providers. `SUBQ_API_KEY` lets a decision model read the sentences first; without it a stronger and dearer model judges every one. `WHYCHECK_BROWSER` names the browser when none is found. `whycheck doctor` says what is missing.

## What it cannot promise

- A model reads the inside of functions, so something nobody asked for can slip through.
- A core where many events meet needs a simulator of its own. In the trials exact sentences showed a third of the real defects of such a core.
- Speed under load, networks and a real database are not tried.
