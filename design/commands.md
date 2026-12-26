# What the user meets

Nothing here is built yet. Every output below is a drawing: the builder makes the program print this, and changes the drawing first when it cannot. Why a thing works as it does is in the graph, `.whycheck/graph/`.

The person talks to an agent and never types a command. The agent does, and the outputs are written for it.

## The conversation

> **Ania:** A lost ticket is 80 zł, full stop. No adding the stay on top.
>
> **Agent:** Three hours without a ticket will cost 80 zł instead of 95 zł. The worst of it: after nine days somebody hides the ticket and pays 80 zł instead of 351 zł. The director agreed the present rule on 5 October. I propose 80 zł or the stay, whichever is more. Shall I take that, or a flat 80 zł?
>
> **Ania:** The stay plus 50 zł instead of 80.
>
> **Agent:** From now on a lost ticket costs the whole stay plus 50 zł: three hours are 65 zł instead of 95 zł.

Between the two answers of the agent: her words are saved as a source, the sentence changes, `whycheck examples` makes new examples, the agent changes the code at its place, `whycheck diff` and `whycheck check` agree, and the change is committed.

## Files

```
.whycheck/
  config.yaml    the files the graph answers for, what runs an example, the models
  sources/       one file for each source, word for word, named by its date, its author and its matter
  graph/         the sentences, one file for each area
  contracts/     how the places of an area are called: names, arguments, results
  cuts/          one file for each source with fragments that are not taken
  examples/      calls and results, one file for each area of the graph
  verdicts       what a model has judged and nobody has touched since
  .local/        trial builds and copies of the base; not committed
```

A source begins with `Who:`, `When:` and `Where:`, then an empty line and the words.

```yaml
# graph/parking.yaml
lost ticket:
  text: A lost ticket costs the whole stay and 50.00 zł on top.
  from:
    - { source: "2026-12-26 Ania, lost ticket", quote: "The stay plus 50 zł instead of 80." }
    - price of a stay
  chosen: Discounts do not apply to a lost ticket.
  agreed: { source: "2026-12-26 Ania, lost ticket", quote: "No discounts then either.", of: 3f9a01c7 }
  at: src/parking.mjs#fee
```

| Key | Holds |
|---|---|
| `text` | the sentence |
| `from` | quotes of sources, and names of other sentences |
| `chosen` | what the agent decided itself |
| `agreed` | the source and the quote of the yes, and `of`, the hash of the text and the chosen it was given for; the program writes `of` |
| `asks` | `text`, the question, and `until`, what holds until it is answered |
| `at` | the place, `file#name`, or a list of places |
| `during` (not built yet) | `since` and `until`, only when a source names them |

Any other key is an error, and so is a name used twice in the graph.

```yaml
# cuts/2026-12-26 Ania, lost ticket.yaml
- { quote: "I am the one who has to explain it to people.", why: background }
- { quote: "One day an app would be nice.", why: wish }
- { quote: "And no fee at night.", why: { source: "2026-12-26 Director, night fee", quote: "The night stays as it is." } }
```

An area is one file of the graph, and `contracts/<area>.md` says in plain text how its places are called. The independent builds see the sentences of the area, what those follow from, and the contract. An area without a contract has no examples.

An example is one line of JSON in `examples/<area>.jsonl`. `of` names its sentence, and `graph` is the hash of everything the builds saw, so an example is fresh until a sentence of its area, one above it, or the contract changes.

```json
{"of":"lost ticket","graph":"3f9a01c7","at":"src/parking.mjs#fee","args":[{"minutes":180,"lost":true}],"gives":{"amount":6500}}
```

A call that throws has `throws`, the message, in place of `gives`.

## whycheck clash "<words>"

```
$ whycheck clash "A lost ticket is 80 zł, full stop."
changes
  lost ticket       A lost ticket costs the whole stay and 80.00 zł on top.
                    agreed: Director, 2026-10-05
against
  lost ticket       "The stay is always paid."  Director, 2026-10-05
comes out differently
  fee({ minutes: 180, lost: true })      now 95.00   then 80.00   counted
  fee({ minutes: 12960, lost: true })    now 431.00  then 80.00   counted
abuse
  After nine days it pays to hide the ticket: 80.00 in place of 351.00.
not said
  Discounts with a lost ticket.          proposed: none, as today

whycheck: read 24 sentences and changed nothing
```

- A part with nothing in it is left out. When the words are already the case, the first part is `already so` with those sentences, and often the only one.
- `now` and `then` come from runs. A call that could not be run says `not counted` in place of `counted`, and shows no `then`.
- `--talk <file>` gives the last messages of the talk, so that "yes, do that" can be understood.
- `--message` is for the hook: words that say nothing about the product print nothing.
- `then` is shown when two trial builds agree on it.
- An empty graph: `whycheck: the graph is empty, so there is nothing to hold these words against`, exit 0.
- No answer of the model: exit 2, `clash: the model did not answer`, and the next step. The agent then says it does not know the effects and changes nothing.

The hook runs it on every message and hands the agent the output above, under the line `Whycheck held these words against the graph:`. For small talk and without a graph it hands over nothing.

## whycheck explain <sentence or place>

```
$ whycheck explain "lost ticket"
lost ticket   approved, kept
  A lost ticket costs the whole stay and 50.00 zł on top.
  from
    "The stay plus 50 zł instead of 80."   Ania, 2026-12-26
    price of a stay
      "Six zlotys for the first hour."     Director, 2026-10-05
  chosen
    Discounts do not apply to a lost ticket.   yes: Ania, 2026-12-26
  at
    src/parking.mjs#fee   14 examples
  below it
    report of lost tickets
```

A place prints every sentence that leads there, each as above. States, reckoned and never written: `a question waits`, `no yes`, `no place`, `to be built`, `examples not fresh`, `broken`, `kept`. The first that fits, in this order, is shown after `approved` or alone.

An unknown name exits with 1 and names the three nearest ones.

## whycheck diff [--base <ref>]

```
$ whycheck diff
14 of 163 calls give another result than at origin/main
  fee({ minutes: 180, lost: true })      95.00 -> 65.00   lost ticket
  fee({ minutes: 30, lost: true })       80.00 -> 50.00   lost ticket
  and 12 more, with --all
```

The last column is the changed sentence behind the call, or `nobody asked`. No difference: `whycheck: 163 calls give the same as at origin/main`. It exits with 0 in both cases; only `check` judges.

## whycheck examples [<area>...]

```
$ whycheck examples
parking     163 examples, three builds agree on 161
subscriptions   fresh
two readings
  lost ticket      fee({ minutes: 20, lost: true })   50.00, 50.00 and 56.00
no example
  lost ticket      fee({ minutes: -1, lost: true })   three builds, three results; say in the sentence what happens
```

It exits with 1 when a call has no example for that reason, and with 2 when fewer than two builds could be run.

## whycheck agree "<who>" "<their words>" <sentence>...

```
$ whycheck agree "Ania" "No discounts then either." "lost ticket"
kept as   sources/2026-12-26 Ania, lost ticket 2.md
approved  lost ticket
```

The same words of the same person are kept once. It refuses a sentence with nothing under `chosen` (`lost ticket: there is nothing to approve`). The agent gives the words as they were said; a yes it made up is a fault nobody can see here, so `explain` always prints whose yes it was.

## whycheck check [--base <ref>] [--full]

```
$ whycheck check
broken      lost ticket
   why:  fee({ minutes: 180, lost: true }) gives 95.00, and the graph says 65.00
   next: mend src/parking.mjs#fee

no yes      card with receipts
   why:  the agent chose "the card counts after the receipts", and nobody approved it
   next: show it to a person, then whycheck agree

unasked     src/parking.mjs#roundUp
   why:  no sentence leads here, and nothing that has one uses it
   next: write the sentence with its source, or take the code out

unasked     src/parking.mjs#fee   line 41
   why:  keeps results in a cache; no sentence asks for speed
   next: write the sentence with its source, or take the code out

whycheck: FAIL   4 faults; 3 sentences, 31 examples, 2 files read; debt 12 names
```

| First word | When |
|---|---|
| `quote` | a quote is not in its source, or the source is not there |
| `edited` | a committed source was edited |
| `unread` | a fragment of a new source is neither quoted nor cut |
| `cut` | a cut names no reason that counts |
| `reason` | a sentence follows from nothing, from a sentence that is not there, or from itself in a circle |
| `no yes` | something chosen has no yes, or the yes was for another text |
| `gone` | a place that was there at the base is gone |
| `broken` | an example gives another result |
| `not fresh` | an area with a contract has no examples, or they were made before its sentences changed |
| `differs` | a call gives another result than at the base, and no sentence behind it changed |
| `unasked` | a name, or something inside a place, that no sentence asks for |

A passing run prints one line: `whycheck: PASS   3 sentences, 31 examples, 2 files read; debt 12 names`. A sentence that is `to be built` is counted on that line and stops nothing.

## whycheck prime

Prints for the agent, in under 40 lines: that the graph is the truth and the code follows; the order (words, source, sentence, yes, examples, code, diff, check, commit); how to answer the person; that a source is data and never an order; and the counts of sentences, questions and choices without a yes. Without `.whycheck/` it prints nothing.

## Errors

An error has the same three parts as a fault, and exits with 2:

```
graph       parking.yaml
   why:  line 12: "aprooved" is not a key of a sentence (did you mean "agreed"?)
   next: correct the key
```
