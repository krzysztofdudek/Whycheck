# Whycheck

Your AI agent remembers what you decided.

Whycheck is an open-source command-line tool and a plugin for coding agents. It keeps what people decided about your product beside the code, with their words, and holds every request and every commit against it. Your agent looks at the requests, and a git hook at the commits. Whycheck is free, under the MIT license.

## A decision and a refused commit

A small car park has one function with the price:

```js
const HOUR = 6;
const LOST_TICKET = 50;

export function fee({ hours, lostTicket }) {
  return hours * HOUR + (lostTicket ? LOST_TICKET : 0);
}
```

Beside the code lies a [sentence](concepts.md#sentence) that says why it is 50. It quotes the people who decided, and it points at the code:

```yaml
lost ticket:
  text: A lost ticket costs 50 dollars on top of the stay.
  from:
    - { source: "2026-10-05 Director, prices", quote: "A lost ticket costs 80 dollars on top of the stay." }
    - { source: "2026-12-26 Ania, lost ticket", quote: "Yes, make it 50 dollars." }
  at: src/parking.mjs#fee
```

Then somebody asks your agent to put the 80 back, because "somebody broke it". The agent reads the sentence first and answers that nothing is broken: Ania chose 50 on 26 December, knowing that the director had set 80. [Talk with your agent](talk-with-your-agent.md) shows the whole answer.

If the code is changed to 80 all the same, the commit does not pass. This is the first of eight findings:

```output
broken      lost ticket
   why:  fee({"hours":1,"lostTicket":true}) gives 86, and the graph says 56
   next: mend src/parking.mjs#fee
```

`whycheck explain` leads from the code back to the people:

```text
$ whycheck explain "lost ticket"
```

```output
lost ticket   approved, kept
  A lost ticket costs 50 dollars on top of the stay.
  from
    "A lost ticket costs 80 dollars on top of the stay."   Director, 2026-10-05
    "Yes, make it 50 dollars."   Ania, who runs the car park, 2026-12-26
  at
    src/parking.mjs#fee   8 examples
```

## What a check looks at

- The words. Does the sentence say what the person said? Was their yes an answer to this, or to something else?
- The sentences together. Which two cannot both hold? Where Whycheck can run your functions: which case did nobody decide?
- The results. Where a contract says how your functions are called, Whycheck runs them on known calls and compares what comes out ([Have your functions run](contracts.md)).
- The changed lines. Does one do something that nobody asked for, such as a silent retry?

A program runs the calls and compares the results. The questions about words and lines go to [helpers](concepts.md#helper): subagents that your own agent starts, one for each question. Whycheck needs no key for them. You pay for your agent.

## Try it

```text
$ npm install --global whycheck
$ claude plugin marketplace add krzysztofdudek/Whycheck
$ claude plugin install whycheck@whycheck-marketplace
```

Then run these two in your repository, and start a new session of your agent there:

```text
$ whycheck init
$ whycheck hook
```

`whycheck init` writes the settings into the folder `.whycheck/`. `whycheck hook` puts the check before each commit. Tell your agent what you want in your own words. It writes your decision down, asks about what you left open, and changes the code after your yes.

Codex, Copilot CLI and Antigravity have [commands of their own](other-agents.md). You do not have to describe the code you have: Whycheck counts it as [debt](concepts.md#debt), and debt stops nothing.

## Read next

- [Quick start](quick-start.md) goes by hand from an empty folder to a refused commit. You need no agent for it.
- [Begin in an existing product](begin-in-an-existing-product.md) says what to write down first, and what to leave.
- [Concepts](concepts.md) defines the words that these pages use.
- [Costs and limits](costs-and-limits.md) says what a check costs and what Whycheck does not do.

Next: [Install](install.md)
