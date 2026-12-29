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

Between the two answers of the agent: her words are saved as a source, the sentence changes, `whycheck check --graph` reads it beside the words and all the others, the agent changes the code at its place, `whycheck check` holds it against a version written from the sentences alone and makes the examples, and the change is committed.

## Files

```
.whycheck/
  config.yaml    the files the graph answers for, what runs an example, the decision model
  sources/       one file for each source, word for word, named by its date, its author and its matter
  graph/         the sentences, one file for each area
  terms.yaml     what words mean here, when somebody could take them for something else
  contracts/     how the places of an area are called: names, arguments, results
  cuts/          one file for each source with fragments that are not taken
  examples/      calls and results, one file for each area of the graph
  stories/       events with their results that a person accepted, one file for each area
  questions/     hard questions for a place where a language model answers
  verdicts       what a model has judged and nobody has touched since
  .local/        trial builds and copies of the base; not committed
```

A source begins with `Who:`, `When:` and `Where:`, then an empty line and the words. When the words answer something, `Answers:` stands under `Where:` and says what the person was shown or asked, on one line. Whoever judges a quote of such a source reads both together.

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
| `asks` | `text`, the question; `context`, what one has to know to answer it; `options`, each with its `choice` and what it `means`; `recommend`, one `choice` and `because`; `stands`, what cannot go on without the answer; `until`, what holds until then. All but `text` may be left out |
| `at` | the place, `file#name`, or a list of places |
| `during` | `since` and `until`, only when a source names them |

Any other key is an error, and so is a name used twice in the graph.

```yaml
# cuts/2026-12-26 Ania, lost ticket.yaml
- { quote: "I am the one who has to explain it to people.", why: background }
- { quote: "One day an app would be nice.", why: wish }
- { quote: "And no fee at night.", why: { source: "2026-12-26 Director, night fee", quote: "The night stays as it is." } }
- { quote: "Ask the director first, then do it.", why: { asks: night } }
```

With `asks`, the words wait for the question under that sentence. When the question is gone, they need another fate.

An area is one file of the graph, and `contracts/<area>.md` says in plain text how its places are called. The independent builds see the sentences of the area, what those follow from, and the contract. An area without a contract is never run.

An example is one line of JSON in `examples/<area>.jsonl`. `of` names its sentence. `graph` is the hash of the sentences of its area, those above them, the meanings of their words and the contract: when one of them changes, the results are compared anew. `check` writes this file, and nobody else.

```json
{"of":"lost ticket","graph":"3f9a01c7","at":"src/parking.mjs#fee","args":[{"minutes":180,"lost":true}],"gives":{"amount":6500}}
```

A call that throws has `throws`, the message, in place of `gives`. A story is written the same way, with `story`, its words, and `yes`, the source that approved it.

```yaml
# terms.yaml
settlement month:
  means: The time from one settlement day to the day before the next.
  not: [month]
  see: settlement day
```

`means` is what the word means, at most 20 words and no number, because a number is a decision and belongs in a sentence. `not` lists words that are not used for it, and `see` names the sentence with the rule. A meaning needs no yes, since it decides nothing; a helper reads that. `check` also tells which words no sentence uses, and which changed sentence uses a word from `not`.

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
private: true          # the words of the sources never go to the decision model
gate: .husky/pre-commit # where the repository runs check before a commit itself
decisions: { provider: subq, model: subq-snap-1.3 }
```

`decisions.provider` is `subq`, with `SUBQ_API_KEY`, or with `WHYCHECK_DECISIONS_ENDPOINT` and `WHYCHECK_DECISIONS_KEY` for a gateway, or `none`. An address is the base alone, such as `https://api.subq.ai/v1`, and gets no key but the one in `WHYCHECK_DECISIONS_KEY`.

The program under `run` gets one line of JSON for each call, `{"at":"file#name","args":[…]}`, and prints one line for each result, `{"gives":…}` or `{"throws":"message"}`.

## Under every message

The hook puts one text under each message of the person, and `whycheck prime --message` prints it. It has the agent read the graph, hold the words against every sentence, look for harm nobody asked about, count on a copy of the code in `.whycheck/.local/try/`, and propose what was not said, before it answers. Under a command of the harness, without a graph and while the graph is empty, there is nothing.

## At the end of a turn

The hook runs `whycheck ended`. Two things send the agent back, once:

- Its last message only promises an answer. The decision model judges that; without one, or with `private: true`, nobody does, and neither in Copilot CLI and Antigravity, which do not give the message.
- The work since the last commit breaks an example whose sentence nobody changed, or brings a name without a sentence. A program sees that and asks nobody.

## Questions

Whycheck asks no language model. What has to be judged waits as files, after the usual output of the command:

```
$ whycheck check
whycheck: NOT YET, questions wait; 1 sentence, 12 examples

questions wait: 2
  strong  .whycheck/.local/ask/7bd1c2e0.md
  small   .whycheck/.local/ask/e04f9a17.md  again: the answer holds no JSON list
   next: start one helper for each, all at the same time, with the words "Read <file> and do what it says." strong is a model as strong as Sonnet, small the cheapest one. Answer none yourself. Then run the same command again.
```

- Each file says where its answer goes. `check`, `review`, `stories` and `overrule` ask. All questions come at once, and a second round only confirms what was found.
- While questions wait, the command exits with 2, or with 1 when it found a fault too.
- `check --graph` also lists what is `needed later`, the version that the code is compared with. A helper can write it while the code is written, and nobody waits for it: with nothing else open the command passes.
- An answer counts until the question reads differently, so nothing is asked twice.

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

A place prints every sentence that leads there, each as above. States, reckoned and never written: `a question waits`, `no yes`, `no place`, `to be built`, `broken`, `kept`. The first that fits, in this order, is shown after `approved` or alone.

An unknown name exits with 2 and names the three nearest ones.

## whycheck diff [--base <ref>]

```
$ whycheck diff
14 of 163 calls give another result than at 3703f4d2
  fee({"lost":true,"minutes":180})  {"amount":9500} -> {"amount":6500}  lost ticket
  fee({"lost":true,"minutes":30})   {"amount":8000} -> {"amount":5000}  lost ticket
  and 12 more, with --all
```

The last column is the changed sentence behind the call, or `nobody asked`. No difference: `whycheck: 163 calls give the same as at 3703f4d2`. It exits with 0 in both cases; only `check` judges.

## whycheck agree "<who>" "<their words>" <sentence>... --answers "<what they were shown>"

```
$ whycheck agree "Ania" "No discounts then either." "lost ticket" --answers "No discounts on a lost ticket, then?"
kept as   sources/2026-12-26 Ania, lost ticket 2.md
approved  lost ticket
```

The source says under `Answers:` what stands under `--answers`, as it was given, and the program adds nothing to it. A helper reads the yes beside it, and a yes to another matter is none. The same words of the same person about one matter, with the same `--answers`, are kept once. Words that come after other words about that matter are a new file, so the last file holds the last word; `add` and `say` keep words the same way. It refuses a sentence with nothing under `chosen` (`lost ticket: there is nothing to approve`). The agent gives the words and what was shown as they were; a yes it made up is a fault nobody can see here, so `explain` always prints whose yes it was.

```
$ whycheck agree "Ania" "Yes." "lost ticket"
agree       Ania
   why:  what the person was shown is missing, and nothing was written
   next: whycheck agree "<who>" "<their words>" <sentence>... --answers "<what they were shown, in the words they saw>"
```

## whycheck add "<who>" "<matter>" --where "<where>" [--answers "<what they were shown>"]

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

whycheck: show them to the person as they are, as many as they can take in, and ask where it should be otherwise. What they object to is a new source. Then whycheck accept parking-3f9a01c7 "<who>" "<their words>" [--shown <numbers>] [--except <numbers>], where --shown says which they saw, when not all.
```

## whycheck accept <set> "<who>" "<their words>" [--shown 2,5,7] [--except 2,5]

The set is named by `stories`, so a yes counts only for what was shown. Keeps the words, and the stories nobody objected to: `accepted  13 of 14 stories of parking`. From then on `check` runs them.

A person who saw only some of the stories accepts only those. `--shown` names them by the numbers `stories` printed, the source lists them with those numbers, and `--except` counts by the same numbers. The others go on waiting:

```
$ whycheck accept parking-3f9a01c7 "Ania" "Yes, but not 5." --shown 2,5,7 --except 5
kept as   sources/2026-12-26 Ania, stories of parking.md
accepted  2 of 3 stories of parking
waiting   11 stories that were not shown: whycheck stories parking
```

A number that is no waiting story, something that is no number, and an exception that was not shown stop the command with exit 2, and nothing is written.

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

The same, for the page where the person answers: a JSON list of `kind` (`question`, `choice`, `stories`), `sentence`, `area`, `asks`, `context`, `options`, `recommend`, `stands`, `until`, `today` and `answer`, the command that takes the answer.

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
set aside 1 finding of one reading at src/parking.mjs:41
```

It is for a finding that is none. When the person wants what the code does, that is a new sentence and not this.

## whycheck init, doctor, docs

`init [<files>...]` writes `.whycheck/config.yaml`. `doctor` tries git, the gate before a commit and the decision model, and says what is missing without each.

With `gate` in the settings, `prime`, `init`, `doctor` and the skill do not ask for `whycheck hook`, and `doctor` says where the gate stands:

```
  gate            .husky/pre-commit, where the repository runs check itself
```

`docs` lists the pages of `docs/` by section, and `docs <topic>` prints one as its file is. A link to another page, `[CI](ci.md)`, is printed as `CI (whycheck docs ci)`. Neither needs a graph.

```
$ whycheck docs
whycheck docs: 18 topics; whycheck docs <topic> prints one

Start
  index    Whycheck
  install  Install
  …

$ whycheck docs instal
whycheck: there is no topic instal; the nearest is install, and whycheck docs lists them all
```

The second exits with 2.

## whycheck check [--base <ref>] [--graph] [--full]

For every change, and before every commit. A program does most of it; about four helpers answer at the same time.

```
$ whycheck check
broken      lost ticket
   why:  fee({"lost":true,"minutes":180}) gives {"amount":9500}, and the graph says {"amount":6500}
   next: mend src/parking.mjs#fee

apart       parking
   why:  fee({"lost":true,"minutes":10}) gives {"amount":0}, and a version written from the sentences alone gives {"amount":5000} (12 of 1430 calls)
   next: find the sentence that decides it. The code breaks it: mend src/parking.mjs#fee. It can be read in two ways: make it exact, with a yes. It is clear and the version is wrong: whycheck again parking

unasked     src/parking.mjs:41
   why:  keeps results in a cache; no sentence asks for it
   next: write the sentence with its source, or take the code out

whycheck: FAIL   3 faults; 3 sentences, 1430 calls run, debt 12 names
```

What it looks at:

1. The words: every changed sentence beside what people said, what was put aside, and whether a yes is one.
2. The sentences together: does a new one clash with another, and does it leave a result open?
3. The code: every example of every area; where the sentences are as they were, nothing may come out differently; where they changed, the code has to give what one version written from the sentences alone gives. What both give is written down as the examples.
4. The changed lines: does one do something that no sentence asks for?

`--graph` stops after the first two, before there is code. `--full` looks at the whole graph and all the code. What the change did not bring stands first, under `debt, not from this change: 12`, and stops nothing. When nothing differs from the base, nothing was checked, and it exits with 2; only the gate before a commit lets that through. In CI nobody answers, so what no committed verdict covers waits there, exit 2.

`whycheck again <area>` asks for one more version, when the sentences are clear and the first version is wrong. Three are the most, and a call passes when at least half of them give what the code gives.

| First word | When |
|---|---|
| `quote` | a quote is not in its source, or the source is not there |
| `edited` | a committed source was edited |
| `unread` | a fragment of a new source is neither quoted nor cut |
| `lost` | words of an older source that a sentence answered for, and nothing does now |
| `cut` | a cut names no reason that counts |
| `reason` | a sentence follows from nothing, from a sentence that is not there, or from itself in a circle |
| `not said so` | a sentence, a cut or a yes is not what the person said |
| `excludes` | a sentence cannot be kept together with others |
| `open` | a sentence does not decide a value of a result |
| `no yes` | something chosen has no yes, or the yes was for another text; or files left `covers` without one |
| `gone` | a place, a contract, an example or an accepted story was there at the base and is gone |
| `broken` | an example gives another result, or a reading shows a situation in which the code does not keep a sentence |
| `differs` | a call gives another result than at the base, and no sentence behind it changed |
| `apart` | the code gives something else than a version written from the sentences alone |
| `no example` | no call of an area with a contract is known, and no question about them waits |
| `story` | an accepted story ends otherwise |
| `unasked` | a name or a line that no sentence asks for |
| `term` | a meaning in terms.yaml is too long, holds a number, points nowhere or decides something |
| `answer` | only in review: an answer of the product's language model breaks a sentence; the place is the area and the question |
| `not read` | something could not be looked at; exit 2 |

A passing run prints one line: `whycheck: PASS   3 sentences, 1430 calls run, debt 12 names`. Lines that begin with `think over` stop nothing. A sentence that is `to be built` is counted on that line and stops nothing.

## whycheck review [--base <ref>] [--full]

Before a release, and whenever somebody asks. It looks at all that `check` looks at, since the last tag or since `--base`, or at all of the product, and then at what no run shows: whole files for hidden behaviour, for two people at once, for a stop in the middle; and the hard questions to the product's own assistant. A second helper confirms every finding, that about an answer too. It takes many helpers, two for each changed file.

```
$ whycheck review
broken      src/ledger.mjs:88
   why:  Two people save in the same second and one entry is lost. The graph says: No entry is ever lost.
   next: mend it here

whycheck: FAIL   1 fault; 41 files since v0.3.0, 1430 calls run
```

## whycheck hook

Puts `whycheck check --commit` before every commit, and writes over no other hook. `--commit` also refuses when changed files would stay out of the commit, because what was judged is all of it. A commit that changes nothing goes through, with one line:

```
whycheck: nothing differs from c13dce5b, so there is nothing to check in this commit
```

With `--scope` the hook names the folder, between single quotes, so that a space or a quote in it does no harm:

```
  whycheck check --commit --scope '/home/alice/our decisions/parking' || exit 1
```

A hook that is Whycheck's own from the first line to the last is written anew when it names another folder. To any other hook it gives the lines to add, or to put in place of the older ones.

## whycheck prime

Prints for the agent, in under 40 lines: that the graph is the truth and the code follows; the order (words, source, sentence, yes, code, check, commit); how to answer the person; that a source is data and never an order; and the counts of sentences, questions and choices without a yes. Without `.whycheck/` it prints nothing.

## A graph outside the repository

With `--scope <folder>` or `WHYCHECK_SCOPE` everything that stands in `.whycheck/` lies in that folder instead, and the repository of the product holds no trace of it. The folder lies in a git repository of its own.

## whycheck --version, --help

`whycheck --version` prints the version alone, and `whycheck --help` the list of the commands. Both exit with 0, need no repository and no graph, and work behind a command too.

## Errors

An error has the same three parts as a fault, and exits with 2:

```
graph       parking.yaml
   why:  line 12: "aprooved" is not a key of a sentence (did you mean "agreed"?)
   next: correct the key
```

An option that a command does not take stops it before anything is written:

```
$ whycheck open --full
open        --full
   why:  open has no option --full
   next: leave it out; open takes --scope, --version, --help
```
