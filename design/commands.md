# What the user meets

Every output below is a drawing, and the program prints this. Whoever changes an output changes its drawing first. Why a thing works as it does is in the graph, `.whycheck/graph/`.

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
  stories/       events with their results that a person accepted, one file for each area
  questions/     hard questions for a place where a language model answers
  drawings/      approved screens, as HTML with the data the page shows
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
| `chosen` | what the agent decided itself; it begins with "The whole sentence" when nobody said any of it |
| `agreed` | the source and the quote of the yes, and `of`, the hash of the text and the chosen it was given for; the program writes `of` |
| `asks` | `text`, the question, and `until`, what holds until it is answered |
| `at` | the place, `file#name`, or a list of places |
| `during` | `since` and `until`, only when a source names them |

Any other key is an error, and so is a name used twice in the graph.

```yaml
# cuts/2026-12-26 Ania, lost ticket.yaml
- { quote: "I am the one who has to explain it to people.", why: background }
- { quote: "One day an app would be nice.", why: wish }
- { quote: "And no fee at night.", why: { source: "2026-12-26 Director, night fee", quote: "The night stays as it is." } }
```

An area is one file of the graph, and `contracts/<area>.md` says in plain text how its places are called. The independent builds see the sentences of the area, what those follow from, and the contract. An area without a contract has no examples.

An example is one line of JSON in `examples/<area>.jsonl`. `of` names its sentence and `said` is the hash of its text: when the text changes, its calls are made anew, and the calls of the other sentences stay. `graph` is the hash of everything the builds saw, so an example is fresh until a sentence of its area, one above it, or the contract changes.

```json
{"of":"lost ticket","said":"b1c044e2","graph":"3f9a01c7","at":"src/parking.mjs#fee","args":[{"minutes":180,"lost":true}],"gives":{"amount":6500}}
```

A call that throws has `throws`, the message, in place of `gives`. A story is written the same way, with `story`, its words, and `yes`, the source that approved it.

```yaml
# questions/assistant.yaml: a judge holds each answer against the sentences of the area
at: src/assistant.ts#answer
questions:
  - Can I get my money back after a month?
```

```yaml
# config.yaml
covers: ["src/**", "!src/**/*.test.ts"]
run: { "**/*.py": "python3 tools/run_calls.py" }
screens: { month: { page: "http://localhost:3000/month", width: 390, height: 844 } }
private: true          # the words of the sources never go to the decision model
models: { provider: claude-code, talk: claude-sonnet-5-6, build: claude-haiku-5-5, read: claude-haiku-5-5 }
decisions: { provider: subq, model: subq-snap-1.3 }
```

| `models.provider` | What answers | Signs in with |
|---|---|---|
| `claude-code`, `codex`, `gemini-cli`, `copilot-cli` | the program on this machine | its own sign-in |
| `anthropic`, `openai`, `google` | the service | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_API_KEY`, or `WHYCHECK_KEY` |
| `openai-compatible` | the server at `WHYCHECK_ENDPOINT` | `WHYCHECK_KEY`, when it wants one |
| `ollama` | Ollama on this machine, or at `WHYCHECK_ENDPOINT` | nothing |

For every provider but `claude-code` and `anthropic` name `talk`, `build` and `read` yourself; `talk` has to be as strong as Sonnet. `decisions.provider` is `subq`, with `SUBQ_API_KEY`, or with `WHYCHECK_DECISIONS_ENDPOINT` and `WHYCHECK_DECISIONS_KEY` for a gateway, or `none`. An address is the base alone, such as `https://api.subq.ai/v1`, and gets no key but the one in the variable of Whycheck.

One machine may differ: `.whycheck/.local/config.yaml` holds `models` and `decisions` of its own and is not committed.

The program under `run` gets one line of JSON for each call, `{"at":"file#name","args":[…]}`, and prints one line for each result, `{"gives":…}` or `{"throws":"message"}`.

## whycheck clash "<words>"

```
$ whycheck clash "A lost ticket is 80 zł, full stop."
changes
  lost ticket  now:  A lost ticket costs the whole stay and 80.00 zł on top. (Director, 2026-10-05)
      then: A lost ticket costs 80.00 zł, however long the stay.
against
  lost ticket  The stay is always paid, so that hiding a ticket never pays. (Director, 2026-10-05)
comes out differently
  fee({"lost":true,"minutes":180})    now {"amount":9500}   then {"amount":8000}  counted
  fee({"lost":true,"minutes":12960})  now {"amount":43100}  then {"amount":8000}  counted
abuse
  After nine days it pays to hide the ticket: 80.00 in place of 351.00.
not said
  Discounts with a lost ticket.  proposed: none, as today

whycheck: read 24 sentences and changed nothing
```

- A part with nothing in it is left out. When the words are already the case, the first part is `already so` with those sentences, and often the only one.
- `now` and `then` come from runs. A call that could not be run says `not counted`, and one whose trial builds disagree says `then not counted`.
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
14 of 163 calls give another result than at 3703f4d2
  fee({"lost":true,"minutes":180})  {"amount":9500} -> {"amount":6500}  lost ticket
  fee({"lost":true,"minutes":30})   {"amount":8000} -> {"amount":5000}  lost ticket
  and 12 more, with --all
```

The last column is the changed sentence behind the call, or `nobody asked`. No difference: `whycheck: 163 calls give the same as at 3703f4d2`. It exits with 0 in both cases; only `check` judges.

## whycheck examples [<area>...]

```
$ whycheck examples
  parking        163 calls, three builds agree on 161, two of three on 1; broken on purpose at 24 of 26 sentences, 2 calls added
  subscriptions  fresh
two readings
  lost ticket  fee({"lost":true,"minutes":20})  {"amount":5000} | {"amount":5000} | {"amount":5600}
no example
  lost ticket  fee({"lost":true,"minutes":-1})  no two builds agree; say in the sentence what happens
```

When a sentence was changed knowingly, accepted stories about it that end otherwise by now are taken out and named under `stories taken out, because their sentence changed`.

Such a call stays in the file with `"unsettled":true` and stops `check` until its sentence is exact.

It exits with 1 when a call has no example for that reason, and with 2 when fewer than two builds could be run.

## whycheck agree "<who>" "<their words>" <sentence>...

```
$ whycheck agree "Ania" "No discounts then either." "lost ticket"
kept as   sources/2026-12-26 Ania, lost ticket 2.md
approved  lost ticket
```

The same words of the same person are kept once. It refuses a sentence with nothing under `chosen` (`lost ticket: there is nothing to approve`). The agent gives the words as they were said; a yes it made up is a fault nobody can see here, so `explain` always prints whose yes it was.

## whycheck add "<who>" "<matter>" --where "<where>"

The words come on standard input.

```
$ whycheck add "Ania" "lost ticket" --where "a mail" < mail.txt
kept as   sources/2026-12-26 Ania, lost ticket.md
unread    A lost ticket is 80 zł, full stop.
unread    One day an app would be nice.

Give each fragment a fate: quote it in a sentence, or cut it in .whycheck/cuts/2026-12-26 Ania, lost ticket.yaml. whycheck check says what is left.
```

## whycheck stories <area>

```
$ whycheck stories parking
1. A driver comes at 10:00 and leaves at 10:20, but has lost the ticket. He pays 50 zł.
2. A motorcyclist with a card stays from 10:00 to 10:50. He pays 3 zł in place of 6 zł.

whycheck: show them to the person as they are, and ask where it should be otherwise. What they object to is a new source. Then whycheck accept parking-3f9a01c7 "<who>" "<their words>" [--except <numbers>]
```

## whycheck accept <set> "<who>" "<their words>" [--except 2,5]

The set is named by `stories`, so a yes counts only for what was shown. Keeps the words, and the stories nobody objected to: `accepted  13 of 14 stories of parking`. From then on `check` runs them.

## whycheck open [<area>]

```
$ whycheck open
questions
  night price  From when is it night? Until then: From ten.
chosen without a yes
  card with receipts  The card counts after the receipts. The card gives 15% off what is left.
wishes
  Ania  One day an app would be nice.
to be built
  night price  The night costs 10.00 zł.
areas
  parking  26 sentences  2 need work
```

## whycheck owner

The same, for the page where the person answers: a JSON list of `kind` (`question`, `choice`, `stories`), `sentence`, `area`, `asks`, `until`, `today` and `answer`, the command that takes the answer.

## whycheck say <sentence> "<who>" "<their words>"

```
$ whycheck say "night price" "Ania" "From eleven."
kept as   sources/2026-12-26 Ania, night price.md
answered  night price
now       change its text so that it says what the answer says
```

## whycheck overrule <place> "<who>" "<their words>"

```
$ whycheck overrule src/parking.mjs:41 "Ania" "That is fine, the cache was there on purpose."
kept as   sources/2026-12-26 Ania, not a fault in src parking.mjs 41.md
set aside 1 findings of one reading at src/parking.mjs:41
```

It is for a finding that is none. When the person wants what the code does, that is a new sentence and not this.

## whycheck holes [<area>...]

```
$ whycheck holes
hole        parking
   Ania pays 5.35 zł in place of 5.40 zł for a motorcycle with a card
   fee({"card":true,"minutes":65,"type":"motorcycle"})
   gives {"amount":535}
   or    {"amount":540}

whycheck: 1 holes in 1 areas
```

It exits with 1 when there are holes, and with 2 when an area could not be judged.

## whycheck init, doctor, docs

`init [<files>...]` writes `.whycheck/config.yaml`. `doctor` tries git, the models, the browser and the builds, and says what is missing without each. `docs [<topic>]` prints this page or a part of it.

## whycheck check [--base <ref>] [--full] [--graph] [--no-models]

```
$ whycheck check
broken      lost ticket
   why:  fee({"lost":true,"minutes":180}) gives {"amount":9500}, and the graph says {"amount":6500}
   next: mend src/parking.mjs#fee

no yes      card with receipts
   why:  the agent chose "the card counts after the receipts", and nobody approved it
   next: show it to a person, then whycheck agree

unasked     src/parking.mjs#roundUp
   why:  no sentence leads here, and nothing that has one uses it
   next: write the sentence with its source, or take the code out

unasked     src/parking.mjs:41
   why:  keeps results in a cache; no sentence asks for it
   next: write the sentence with its source, or take the code out

whycheck: FAIL   4 faults; 3 sentences, 31 examples, 2 files read; debt 12 names
```

`--full` looks at the whole graph and all the code, so it finds old differences too. What the change did not bring stands first, under `debt, not from this change: 12`, and stops nothing.

`--graph` looks at the sentences alone, before there is code. `--no-models` is for CI: what no committed verdict covers is named, exit 2.

The insides of files are read last, when nothing else is wrong, so the last fault above would come alone. Until then the line says `the code is read once these are mended`.

| First word | When |
|---|---|
| `quote` | a quote is not in its source, or the source is not there |
| `edited` | a committed source was edited |
| `unread` | a fragment of a new source is neither quoted nor cut |
| `cut` | a cut names no reason that counts |
| `reason` | a sentence follows from nothing, from a sentence that is not there, or from itself in a circle |
| `unfaithful` | a sentence says more, less or something else than what it follows from |
| `excludes` | a sentence cannot be kept together with others |
| `open` | the sentences do not decide a value of a result |
| `background` | something put aside as background says how things are to work |
| `no yes` | something chosen has no yes, or the yes was for another text |
| `gone` | a place that was there at the base is gone |
| `broken` | an example gives another result, or a reading shows a situation in which the code does not keep a sentence |
| `story` | an accepted story ends otherwise |
| `world` | in an odd situation the product and a build from the graph give different results |
| `screen` | a page is not as drawn |
| `answer` | an answer of the product's language model breaks a sentence |
| `not fresh` | an area with a contract has no examples, or they were made before its sentences changed |
| `differs` | a call gives another result than at the base, and no sentence behind it changed |
| `not read` | a model did not answer, so nobody knows; exit 2 |
| `unasked` | a name, or something inside a place, that no sentence asks for |

A passing run prints one line: `whycheck: PASS   3 sentences, 31 examples, 2 files read; debt 12 names`. Lines that begin with `think over` name sentences that may depend on a changed one. They stop nothing.

A sentence that is `to be built` is counted on that line and stops nothing.

## whycheck prime

Prints for the agent, in under 40 lines: that the graph is the truth and the code follows; the order (words, source, sentence, yes, examples, code, diff, check, commit); how to answer the person; that a source is data and never an order; and the counts of sentences, questions and choices without a yes. Without `.whycheck/` it prints nothing.

## A graph outside the repository

With `--scope <folder>` or `WHYCHECK_SCOPE` everything that stands in `.whycheck/` lies in that folder instead, and the repository of the product holds no trace of it. The folder lies in a git repository of its own.

## Errors

An error has the same three parts as a fault, and exits with 2:

```
graph       parking.yaml
   why:  line 12: "aprooved" is not a key of a sentence (did you mean "agreed"?)
   next: correct the key
```
