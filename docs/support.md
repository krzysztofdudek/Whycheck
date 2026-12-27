# Supported environments

Whycheck 0.1.0 runs on Node 24 or later with git, on Linux, macOS and Windows.

## Node, git and the systems

| Program or system | Whycheck needs | What the tests run on |
|---|---|---|
| Node | 24 or later | Node 24 |
| git | 2.31 or later, because it uses `git ls-files --deduplicate` | the git of the machines of GitHub Actions |
| `tar` | on the `PATH`. It unpacks the copy of the base | the same machines |
| Linux | a system that runs Node 24 | each change |
| macOS and Windows | a system that runs Node 24 | for each release |

## Agents

| Agent | State |
|---|---|
| Claude Code | tried live, helpers included |
| Codex | the hooks were tried with a stand-in for the model |
| Copilot CLI | no live session yet |
| Antigravity | the plugin installs, and its hooks answer as its documentation asks. No live session yet |

[Whycheck in Codex, Copilot CLI and Antigravity](other-agents.md) says what differs there.

## Languages of your code

The sentences know no programming language. Two things do:

| What | Languages |
|---|---|
| Reading which names a file declares and uses, so that a new name without a sentence is found | JavaScript, TypeScript, Python, Go, Rust, Java, Kotlin, C#, PHP, Ruby, Swift, CSS, SCSS, HTML |
| Running functions for [examples](concepts.md#example) | JavaScript and TypeScript. Any other language with a small program of yours ([Have your functions run](contracts.md#languages-other-than-javascript-and-typescript)) |

A covered file in another language is still read by helpers, line by line. Its names are not known, so a place in it is the file alone.

The languages of people do not matter. Sources can be in any language, and the agent answers in the language of the person.

## Your data

| What | Where it goes |
|---|---|
| sources, sentences, verdicts | your repository. They are committed with the code |
| questions to helpers, with sentences, quotes and changed code | your own agent, and the model behind it |
| the last message of the agent, when you set up the [decision model](questions.md#the-decision-model) | SubQ, or the gateway you name |

Whycheck sends nothing else and asks no network for anything.

Think of who reads the repository before you keep a mail in it. A source holds people's words and names. If they must not lie beside the code, put the graph into [a folder outside the repository](commands.md#a-graph-outside-the-repository).

## Help

Questions and faults go to the [issues of Whycheck on GitHub](https://github.com/krzysztofdudek/Whycheck/issues). Write which version you have (`npm list --global whycheck`), the command, and what it printed. Leave out words of people that are not yours to show.

Next: [Changelog](changelog.md)
