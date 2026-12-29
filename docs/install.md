# Install

Whycheck comes in two parts. The program `whycheck` is a package on npm. The plugin tells your agent when to use it, and starts the program it finds on your `PATH`. You need both, except in CI, where the program is enough.

## Requirements

| Needs | Version |
|---|---|
| Node | 24 or later |
| git | 2.31 or later |
| System | Linux, macOS or Windows |

[Supported environments](support.md) says what the tests run on.

## 1. Install the program

```text
$ npm install --global whycheck
```

The git hook and the plugin look for `whycheck` on the `PATH`, so a copy in the `node_modules` of a project is not enough for them.

## 2. Add the plugin

| Agent | Commands |
|---|---|
| Claude Code | `claude plugin marketplace add krzysztofdudek/Whycheck`, then `claude plugin install whycheck@whycheck-marketplace` |
| Codex | `codex plugin marketplace add krzysztofdudek/Whycheck`, then `codex plugin add whycheck@whycheck-marketplace` |
| Copilot CLI | `copilot plugin marketplace add krzysztofdudek/Whycheck`, then `copilot plugin install whycheck@whycheck-marketplace` |
| Antigravity | clone the repository [krzysztofdudek/Whycheck](https://github.com/krzysztofdudek/Whycheck), then `agy plugin install <clone>/plugin` |

Start a new session of the agent afterwards. [Whycheck in Claude Code](claude-code.md) and [Whycheck in Codex, Copilot CLI and Antigravity](other-agents.md) say what the plugin does there.

## 3. Set up a repository

Run both commands in your repository:

```text
$ whycheck init
```

```output
made      .whycheck/config.yaml
now       look at covers, run whycheck hook so that a commit has to pass, then whycheck add the first source and write its sentences in .whycheck/graph/<area>.yaml, as whycheck docs files shows
```

```text
$ whycheck hook
```

```output
made      .git/hooks/pre-commit
from now  a commit passes only when whycheck check does
```

`covers` in `.whycheck/config.yaml` names the files that Whycheck holds against your decisions. After `whycheck init` it is all of `src` without the tests. To name other files, give them to the command: `whycheck init "lib/**" "app/**"`. [The files in .whycheck](files.md#the-settings) has every setting.

A git hook lies in one clone and git does not commit it. So each person runs `whycheck hook` in their own clone. If your repository has a `pre-commit` hook already, the command changes nothing and prints the lines to add to it ([The commit hook and CI](ci.md#a-hook-you-have-already)).

## Check the install

`whycheck --version` prints the version you have. In a repository with a graph, `whycheck doctor` tries what Whycheck needs from outside:

```text
$ whycheck doctor
```

```output
  graph           0 sentences, 0 areas with a contract
  git             a change is measured from c7565d06
  decision model  no answer from subq, so nobody sees when an answer is only promised; it takes SUBQ_API_KEY, or WHYCHECK_DECISIONS_ENDPOINT with the address of a gateway
  gate            a commit passes only when check does
```

The decision model is optional. Without it one thing is missing: nobody notices when your agent ends its turn with only the promise of an answer ([The decision model](questions.md#the-decision-model)).

## Update

```text
$ npm install --global whycheck@latest
```

The [changelog](changelog.md) says what a new version changes. Pages you read with `whycheck docs` belong to the version you have installed.

## Remove it

1. Delete `.git/hooks/pre-commit`, or take the lines of Whycheck out of it.
2. Delete the folder `.whycheck/`. It holds the words and decisions you kept, so look at it first.
3. Remove the plugin. In Claude Code that is `claude plugin uninstall whycheck@whycheck-marketplace`.
4. Run `npm uninstall --global whycheck`.

Next: [Quick start](quick-start.md)
