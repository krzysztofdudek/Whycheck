# Whycheck in Claude Code

The plugin gives Claude Code the order of the work, holds each of your messages against the [sentences](concepts.md#sentence), and has the [helpers](concepts.md#helper) started when something has to be judged.

## 1. Install both parts

```text
$ npm install --global whycheck
$ claude plugin marketplace add krzysztofdudek/Whycheck
$ claude plugin install whycheck@whycheck-marketplace
```

Start a new session in your repository. If it has no `.whycheck/` yet, run `whycheck init` and `whycheck hook` there, or ask Claude to begin.

## 2. What the plugin does

| Moment | What happens |
|---|---|
| a session starts, is resumed, cleared or compacted | Claude gets the text of `whycheck prime`: how to work with the sentences, in which order, how to answer you, and how many questions are open |
| you send a message | the text of `whycheck prime --message` stands under it: hold these words against every sentence, look for harm, count, propose |
| Claude ends its turn | Whycheck runs the examples and looks for new names without a sentence. If something is not as agreed, Claude is sent back once to mend it |

A message that begins with `/` is a command of Claude Code and gets no such text. In a repository without `.whycheck/` the plugin stays silent.

With a [decision model](questions.md#the-decision-model) the end of a turn has one more check. If Claude's last message only promises an answer, it is sent back once to write it.

You can read both texts yourself: run `whycheck prime` and `whycheck prime --message` in the repository.

## 3. The skill

The plugin also holds the skill `whycheck`. It says how to go through a long ticket, how to begin in an old product, and how to have questions answered. Claude loads it by itself when you talk about how the product works. You can also type `/whycheck:whycheck`.

## 4. The helpers

When a command prints `questions wait`, Claude starts one subagent for each question, all at the same time. A question marked `strong` goes to Sonnet, and one marked `small` goes to Haiku. Each subagent reads one file in `.whycheck/.local/ask/` and writes its answer beside it. Then Claude runs the same command again.

Lead the talk itself with Sonnet or a stronger model.

## If it goes wrong

- Claude says that `whycheck` is not on the `PATH`. Run `npm install --global whycheck` and start a new session.
- Claude answers without looking at the sentences. Look with `claude plugin list` whether the plugin is there and switched on, and whether the repository has a sentence. Without one, nothing stands under your messages.
- Claude answers the questions itself. Tell it to start helpers. Whycheck cannot see who wrote an answer.
- A commit went through that should not have. `whycheck doctor` says in its last line whether the commit hook is set.

## Remove it

```text
$ claude plugin uninstall whycheck@whycheck-marketplace
```

The sentences and the commit hook stay. [Install](install.md#remove-it) says how to take them out.

Next: [Whycheck in Codex, Copilot CLI and Antigravity](other-agents.md)
