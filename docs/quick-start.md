# Quick start

On this page you write down two decisions about a small car park, and then you try to commit code that goes against one of them. You do all of it by hand, so that you see each step. In daily work your agent does these steps, and you only talk with it.

Install the program first. It needs Node 24 or later and git:

```text
$ npm install --global whycheck
```

The commands below are for a shell such as bash.

## 1. Make a small product

```text
$ git init -q -b main parking
$ cd parking
$ mkdir src
```

Write `src/fee.mjs`:

```js
const HOUR = 6;
const LOST_TICKET = 50;

export function fee({ hours, lostTicket }) {
  return hours * HOUR + (lostTicket ? LOST_TICKET : 0);
}
```

```text
$ git add -A
$ git commit -qm "The fee of the car park"
```

## 2. Begin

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

## 3. Keep the words

Ania runs the car park, and she has told you the prices. Keep her words as a [source](concepts.md#source):

```text
$ echo "An hour costs 6 dollars. A lost ticket costs 50 dollars on top of the stay." | whycheck add "Ania" "prices" --where "a talk at the gate"
```

```output
kept as   sources/2026-12-27 Ania, prices.md
unread    An hour costs 6 dollars.
unread    A lost ticket costs 50 dollars on top of the stay.

Give each fragment a fate: quote it in a sentence, or cut it in .whycheck/cuts/2026-12-27 Ania, prices.yaml. whycheck check says what is left.
```

The name of the source begins with the day you do this. On this page that is 2026-12-27, so write your own day in the next step.

## 4. Write the sentences

A [sentence](concepts.md#sentence) says one decision, quotes the words it comes from, and names the place in the code.

Write `.whycheck/graph/parking.yaml`:

```yaml
price of a stay:
  text: An hour costs 6 dollars.
  from:
    - { source: "2026-12-27 Ania, prices", quote: "An hour costs 6 dollars." }
  at: src/fee.mjs#fee

lost ticket:
  text: A lost ticket costs 50 dollars on top of the stay.
  from:
    - { source: "2026-12-27 Ania, prices", quote: "A lost ticket costs 50 dollars on top of the stay." }
  at: src/fee.mjs#fee
```

A [contract](concepts.md#contract) says how the function is called. With it Whycheck can run your code.

Write `.whycheck/contracts/parking.md`:

```markdown
fee({ hours, lostTicket }) returns the fee of one stay in dollars, a number.

- hours: a whole number from 1 to 720, the hours that the stay is charged for.
- lostTicket: true when the driver has no ticket, else false.
```

## 5. Have the sentences read

```text
$ whycheck check --graph
```

```output
whycheck: NOT YET, questions wait; 2 sentences

questions wait: 2
  strong  .whycheck/.local/ask/e61d86da.md
  strong  .whycheck/.local/ask/5a7110e2.md
   next: start one helper for each, all at the same time, with the words "Read <file> and do what it says." strong is a model as strong as Sonnet, small the cheapest one. Answer none yourself. Then run the same command again.
needed later: 1
  small  .whycheck/.local/ask/34fa54e9.md
   next: start a helper for it now, in the background, and go on without waiting.
```

A program cannot judge whether a sentence says what a person said. Whycheck writes such a question into a file and waits. In daily work your agent starts a [helper](concepts.md#helper) for each file, and the helper writes its answer beside the question.

Here you play the three helpers yourself. Open the questions to see what a helper sees, then write these answers. If your files have other names, a text differs from this page: take the name that stands at the top of each question.

The first question asks whether the sentences say what Ania said. They do, so nothing is wrong.

Write `.whycheck/.local/ask/e61d86da.answer.md`:

```json
[]
```

The second asks whether the sentences fit together and leave nothing open. It also asks for calls that would betray wrong code.

Write `.whycheck/.local/ask/5a7110e2.answer.md`:

```json
{
  "exclude": [],
  "open": [],
  "calls": [
    { "n": 0, "name": "fee", "args": [{ "hours": 1, "lostTicket": false }] },
    { "n": 0, "name": "fee", "args": [{ "hours": 720, "lostTicket": false }] },
    { "n": 1, "name": "fee", "args": [{ "hours": 1, "lostTicket": true }] },
    { "n": 1, "name": "fee", "args": [{ "hours": 3, "lostTicket": true }] }
  ]
}
```

The third asks for a version of the function, written from the sentences alone. Whoever writes it does not see your code.

Write `.whycheck/.local/ask/34fa54e9.answer.md`:

````markdown
```js
export function fee({ hours, lostTicket }) {
  const stay = hours * 6;
  return lostTicket ? stay + 50 : stay;
}
```
````

## 6. Check and commit

```text
$ whycheck check
```

```output
whycheck: PASS   2 sentences, 13 calls run
```

Whycheck ran your function and the version from the sentences on 13 calls, and both gave the same. It kept the four calls of the second answer, with their results, as [examples](concepts.md#example). The other nine are variations of those four. Commit all of it together:

```text
$ git add -A
$ git commit -qm "The first sentences"
```

```output
whycheck: PASS   2 sentences, 13 calls run
```

## 7. Go against a decision

Somebody wants a lost ticket to cost 80 again. Change the number in the code and commit:

```text
$ sed -i.old 's/LOST_TICKET = 50/LOST_TICKET = 80/' src/fee.mjs && rm src/fee.mjs.old
$ git commit -qam "Put the 80 back"
```

```output
broken      lost ticket
   why:  fee({"hours":1,"lostTicket":true}) gives 86, and the graph says 56
   next: mend src/fee.mjs#fee

broken      lost ticket
   why:  fee({"hours":3,"lostTicket":true}) gives 98, and the graph says 68
   next: mend src/fee.mjs#fee

whycheck: FAIL   2 faults; 0 sentences, 4 calls run

questions wait: 1
  small  .whycheck/.local/ask/a211d9af.md
   next: start one helper for each, all at the same time, with the words "Read <file> and do what it says." strong is a model as strong as Sonnet, small the cheapest one. Answer none yourself. Then run the same command again.
```

The commit was refused. Each finding names the sentence, the call, what came out and what was agreed. The question at the end is about the changed line, and the refusal did not wait for its answer.

`whycheck explain` says who decided it:

```text
$ whycheck explain "lost ticket"
```

```output
lost ticket   approved, broken
  A lost ticket costs 50 dollars on top of the stay.
  from
    "A lost ticket costs 50 dollars on top of the stay."   Ania, 2026-12-27
  at
    src/fee.mjs#fee   2 examples
```

Take the change back, and the product is as agreed again:

```text
$ git checkout -q HEAD -- src/fee.mjs
$ whycheck diff
```

```output
whycheck: 4 calls give the same as at c13dce5b
```

If Ania wants 80 now, that is a new decision. Her new words become a new source, the sentence changes, and then the code. Your agent does this when she tells it so ([Talk with your agent](talk-with-your-agent.md)).

## If it goes another way

- `there is no git repository here`: `whycheck init` works inside a git repository. Run `git init` first.
- `quote` and `there is no source`: the date in the sentence is not the date in the name of the file in `.whycheck/sources/`.
- `this commit would leave out` some files: the check judged all changed files, and you commit only some of them. Run `git add -A`.
- `whycheck is not on PATH, so this commit was not checked here`: git does not find the program. Install it with `--global`.
- Another number of calls: you wrote other calls into the second answer, and that is fine.

Next: [Concepts](concepts.md)
