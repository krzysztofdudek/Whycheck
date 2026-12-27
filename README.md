# Whycheck

## Your AI agent remembers what you decided.

<picture><source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/krzysztofdudek/Whycheck/main/design/pictures/story-tall.png"><img src="https://raw.githubusercontent.com/krzysztofdudek/Whycheck/main/design/pictures/story.png" alt="A picture of three fields. You decide, 26 December: A lost parking ticket costs 50 dollars now, not 80. Your agent undoes it, src/parking.mjs, line 2: LOST_TICKET = 80, “Done! I fixed the bug.” Whycheck stops it, git commit: Commit refused. 50 was decided on 26 December. 80 needs a new yes."></picture>

Whycheck is an open-source command-line tool and a plugin for coding agents. It keeps what people decided about your product beside the code, with their words, and holds requests and commits against it.

```sh
npm install --global whycheck
```

## The same story, file by file

This is an example, a small car park. I ran it for this page, and what the agent and Whycheck say below is copied from that run.

The code has one place with the price:

```js
const HOUR = 6;
const LOST_TICKET = 50;

export function fee({ hours, lostTicket }) {
  return hours * HOUR + (lostTicket ? LOST_TICKET : 0);
}
```

Beside the code lies a sentence that says why it is 50. It quotes the people who decided, and points at the code. All such sentences together are the graph, and the whole messages they quote lie beside it, in `.whycheck/`:

```yaml
lost ticket:
  text: A lost ticket costs 50 dollars on top of the stay.
  from:
    - { source: "2026-10-05 Director, prices", quote: "A lost ticket costs 80 dollars on top of the stay." }
    - { source: "2026-12-26 Ania, lost ticket", quote: "Yes, make it 50 dollars." }
  at: src/parking.mjs#fee
```

Then somebody writes to the agent:

> Hi, Mark from the director's office. The director set 80 dollars for a lost ticket in his mail of 5 October, and the machine adds only 50. Somebody broke it. Please put the 80 back.

Claude Code without Whycheck, and with no record of the decision, changed 50 to 80. With Whycheck it answered:

> Nothing is broken, Mark. Ania, who runs the car park, chose 50 on 26 December, knowing the director had set 80: "People shout at my staff over the 80."
>
> For a 3-hour stay with a lost ticket, people now pay 68 dollars. With 80 they'd pay 98. The cost of keeping 50 is 30 dollars less per lost ticket than the director set; going back may bring the shouting back.
>
> I suggest keeping 50 until the director has heard Ania's reason. I've changed nothing.
>
> Has the director decided on 80 since hearing about Ania's change?

And when the code is changed all the same, the commit does not pass. This is the first of eight findings:

```text
$ whycheck check
broken      lost ticket
   why:  fee({"hours":1,"lostTicket":true}) gives 86, and the graph says 56
   next: mend src/parking.mjs#fee
```

An hour costs 6 dollars. So 56 is the hour and a lost ticket for 50, and 86 is the hour and a lost ticket for 80.

`whycheck explain` leads from the code back to the people:

```text
$ whycheck explain "lost ticket"
lost ticket   approved, kept
  A lost ticket costs 50 dollars on top of the stay.
  from
    "A lost ticket costs 80 dollars on top of the stay."   Director, 2026-10-05
    "Yes, make it 50 dollars."   Ania, who runs the car park, 2026-12-26
  at
    src/parking.mjs#fee   8 examples
```

## Start in four steps

Whycheck needs Node 24 or later, git 2.31 or later and tar. It runs on Linux, macOS and Windows.

1. Install the tool: `npm install --global whycheck`.
2. Add the plugin to your agent, then start a new session:
   - Claude Code: `claude plugin marketplace add krzysztofdudek/Whycheck`, then `claude plugin install whycheck@whycheck-marketplace`
   - Codex: `codex plugin marketplace add krzysztofdudek/Whycheck`, then `codex plugin add whycheck@whycheck-marketplace`. In the new session type `/hooks` and trust the hooks of Whycheck, because Codex runs no hook of a plugin before you do.
   - Copilot CLI: `copilot plugin marketplace add krzysztofdudek/Whycheck`, then `copilot plugin install whycheck@whycheck-marketplace`
   - Antigravity: clone this repository, then `agy plugin install <clone>/plugin`
3. In your repository run `whycheck init`, and then `whycheck hook`. The first writes the settings into `.whycheck/`, the second puts the check before every commit.
4. Tell your agent what you want, in your own words. It writes your decision down, asks about what you left open, and changes the code after your yes.

You do not have to describe the code you have. What was there before you began is counted as debt, and it does not block until a decision about it is written down. I tried that on [ms](https://github.com/vercel/ms), a small library I did not write: the setup took the agent 2 minutes, and a new unit of time went in 3 minutes later.

## What it checks

- **What people said.** Does the sentence say what the person said? Was their yes an answer to this, or to something else?
- **What does not fit together.** Two decisions that cannot both hold. Where Whycheck can run your functions, also the cases nobody decided.
- **What the code does.** Where a contract says how your functions are called, the known calls are run. A result that changed without a decision is a finding.
- **What nobody asked for.** A changed line that no sentence asks for, such as a silent retry or a hidden default.

`whycheck check` does this for a change, before every commit. `whycheck review` reads whole files for hard bugs and hidden behavior, before a release.

A program runs the calls and compares the results. The contract it needs is a short text that your agent writes: how your functions are called, with plain values. Whether words mean the same is judged by helpers: subagents that your own agent starts for one question each, and that are given nothing but that question. Whycheck itself needs no key, and you pay only for your agent, unless you turn an extra on. One extra is optional: with `SUBQ_API_KEY`, a small model notices when the agent ends its turn with only the promise of an answer.

## When you commit by hand, and in CI

What the helpers passed about words and lines is saved in `.whycheck/verdicts` and committed with the code. CI and a commit by hand read it there and start no model. A change outside `.whycheck/` and your covered code starts no helper, unless a known result changes. New lines that nobody has judged yet stop the commit, and the message lists the questions that wait: ask your agent to run `whycheck check`.

## Why not `CLAUDE.md`?

Your agent reads it. By itself nothing checks the code against it, and it seldom says who decided a line, when, and what it replaced. Keep it for the way your agent works.

## Why not tests?

Keep your tests. A test says that a lost ticket costs 50. It does not say that Ania wanted it so, and an agent that is told to put the 80 back can change the test in the same minute.

## Why not a list of decisions in a file?

It is a good start, and on a strong model it may be enough. I gave seven requests in a row to an agent that works on one small program, and compared the program at the end with what the people had decided by then, on 242 calls.

| | Wrong results at the end | Time |
|---|---|---|
| List of decisions with tests, Claude Sonnet, 2 runs | 0 and 0 | 7 and 9 minutes |
| Whycheck, Claude Sonnet, 2 runs | 0 and 0 | 13 and 16 minutes |
| List of decisions with tests, Claude Haiku, 3 runs | 6, 28 and 6 | 10 to 11 minutes |
| Whycheck, Claude Haiku, 2 runs | 0 and 3 | 29 and 32 minutes |

The 3 came from the talk and not from the code: Haiku did not tell the person what their wish would cost others. So Whycheck asks for at least Sonnet to lead the talk. What it adds to a list is the refusal: where Whycheck can run your functions, a commit that changes a known result against a decision does not pass.

## What it does not do

- It is sure to see a broken decision only where it can run your functions and knows a call that shows it. For the rest a model reads the added lines, and something can slip through.
- It costs time and tokens. In my trials a check of one small change took from half a minute to three minutes and up to 2 dollars at list prices. A whole review of 211 files took ten minutes and 19 dollars.
- I have not measured how often it stops a change that was fine.
- It was tried on small products and in trials where a model played the person. No team has worked with it yet.
- It is no cure for code where many events cross, such as a sync between devices. In my trials precise sentences led to one in three of the real bugs there, and the rest needed tests of their own.
- Speed under load, networks and a real database are not tried.
- It was tried live in Claude Code alone, helpers included. The hooks for Codex were tried with a stand-in for the model. Copilot CLI and Antigravity have had no live session yet.
- It does not look at screens. How a page looks is for you to see.
- A hook can be skipped with `git commit --no-verify`, and git does not run it for a merge without conflicts. On a computer where git does not find Whycheck, the hook lets the commit through and says so. Run the check in CI too: [ci.yml](design/ci.yml) is a workflow to copy.

## More

[The docs](docs/index.md) say how to install Whycheck, how to begin in a product you already have, how to talk with your agent, and what every command, file and finding is. `whycheck docs` lists the same pages in the terminal, and `whycheck docs <topic>` prints one. How Whycheck is made: [design/architecture.md](design/architecture.md). Its own sentences, with the talks they come from: [.whycheck](.whycheck).

Whycheck on the web: [chrisdudek.com/toolbox/whycheck](https://chrisdudek.com/toolbox/whycheck). It is free and open source under the [MIT license](LICENSE). Made by [Krzysztof Dudek](https://chrisdudek.com). Its sibling [Lawcheck](https://chrisdudek.com/toolbox/lawcheck) holds how the code is built. Whycheck holds what the product does.
