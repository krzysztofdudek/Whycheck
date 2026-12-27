# Agents in this repository

Whycheck holds a graph of agreed sentences that say how a product works, and holds every change against it. This repository is its own first user.

Design: `design/commands.md`, and the graph `.whycheck/graph/`. Architecture: `design/architecture.md`. Law: `.lawcheck/`. Changes start there, with the skill drawing-board. Whoever writes code does not touch the law, new types included.

- **No code without an approved sentence.** Before you write code, find the sentence it serves. A sentence with `chosen` needs `agreed`. When either is missing, stop and ask. This holds for speed, protection and the fix of a hard bug too.
- Never edit a file in `.whycheck/sources/`. New words are a new file.
- Everything runs in the dev container: `devcontainer up --workspace-folder .`, then `devcontainer exec --workspace-folder . npm test`. Lawcheck runs outside it.
- After a change of the law, run `node .lawcheck/faults.mjs`: it plants the mistakes the law must refuse. A new rule gets its fault there.
- No test calls a model.
- The page of Whycheck on the web lives in this repository, and chrisdudek.com serves it: read "The page on the web" in `design/architecture.md` before you touch it.
