# Whycheck in Codex, Copilot CLI and Antigravity

One plugin serves four agents. Each gets the text of `whycheck prime` when a session starts, and the text of `whycheck prime --message` under each message of yours. What differs is the end of a turn, and how much was tried:

| Agent | At the end of a turn | Tried |
|---|---|---|
| [Claude Code](claude-code.md) | looks at the code, and at the last message | live, with helpers |
| Codex | looks at the code, and at the last message | the hooks, with a stand-in for the model. No helper has answered a question there |
| Copilot CLI | nothing | no live session |
| Antigravity | looks at the code | the install and the answers of the hooks. No live session |

In each of them you install the program first: `npm install --global whycheck`. The hooks need `node` on the `PATH`.

## Codex

```text
$ codex plugin marketplace add krzysztofdudek/Whycheck
$ codex plugin add whycheck@whycheck-marketplace
```

Start `codex` in the repository, type `/hooks`, and trust the hooks of Whycheck. Codex runs no hook of a plugin before you do. An update that changes a hook needs your trust again.

## Copilot CLI

```text
$ copilot plugin marketplace add krzysztofdudek/Whycheck
$ copilot plugin install whycheck@whycheck-marketplace
```

Copilot CLI does not give a hook the last message of the agent, and the plugin sets no hook for the end of a turn there. The commit hook of git works as everywhere.

## Antigravity

Clone the repository of Whycheck and install the plugin from the clone:

```text
$ git clone https://github.com/krzysztofdudek/Whycheck
$ agy plugin install Whycheck/plugin
```

Antigravity has no event for a message of yours. So the text stands before the first answer of the model in each turn. Its hooks do not give the last message either, so nobody notices an answer that is only promised.

## The helpers

When a command prints `questions wait`, the agent starts one [helper](concepts.md#helper) for each question with these words: `Read <file> and do what it says.` In each agent that means its own subagents, a model as strong as Claude Sonnet for the questions marked `strong`, and the cheapest one for those marked `small`.

If your agent cannot start subagents, a new session can stand in for one: open it, give it those words with the name of the file, and nothing else. Use one session for each question.

## Any other agent

Put this into the file your agent reads at the start, such as `AGENTS.md`:

```text
Run `whycheck prime` at the start of every session and follow it. Before you answer a message about how the product works, run `whycheck prime --message` and follow it.
```

The commit hook and CI work with any agent and without one, because they only need the program.

The hooks also read the folder the way Cursor gives it, since Cursor can run plugins made for Claude Code. No session of Cursor has tried it.

Next: [The commit hook and CI](ci.md)
