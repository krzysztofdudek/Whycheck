# The files in .whycheck

All that Whycheck knows lies in the folder `.whycheck/`, as text you can read and change. Commit it with the code.

```text
.whycheck/
  config.yaml    the settings
  sources/       what people said, one file for each source
  graph/         the sentences, one file for each area
  cuts/          words of the sources that lead to no sentence, with the reason
  terms.yaml     what words mean in this product
  contracts/     how the functions of an area are called
  examples/      calls and results; whycheck check writes them
  stories/       events that a person accepted
  questions/     hard questions for an assistant in your product
  verdicts       what was judged and passed; whycheck writes it
  .local/        questions, copies and trial versions; git ignores it
```

Only `config.yaml` has to be there. A key that Whycheck does not know is an error, so a typing mistake does not pass unseen.

## The settings

`.whycheck/config.yaml`:

```yaml
covers: ["src/**", "!src/**/*.test.ts"]
run: { "**/*.py": "python3 tools/run_calls.py" }
private: true
decisions: { provider: subq, model: subq-snap-1.3 }
```

| Key | Holds |
|---|---|
| `covers` | the files that are held against the sentences. `!` leaves files out, `*` stands for any part of a name, `**` for any folders, and `{a,b}` for either of two. This key is required |
| `run` | the program that runs calls in files of another language ([Have your functions run](contracts.md#languages-other-than-javascript-and-typescript)) |
| `private` | with `true`, nothing goes to the [decision model](questions.md#the-decision-model) |
| `gate` | where your repository runs `whycheck check --commit` from a hook of its own, such as `.husky/pre-commit`. Then nothing asks you to run `whycheck hook`, and `whycheck doctor` names that place |
| `decisions` | the decision model: `provider` is `subq` or `none`, and `model` its name |
| `agreed` | the yes to a shorter `covers`. `whycheck agree` writes it |

## A source

`.whycheck/sources/2026-12-27 Ania, prices.md`:

```text
Who: Ania
When: 2026-12-27
Where: a talk at the gate

An hour costs 6 dollars. A lost ticket costs 50 dollars on top of the stay.
```

`Who`, `When` and `Where` are required, then an empty line and the words as they were said. If the words answer something, `Answers:` stands under `Where:` and says what the person was shown or asked, in one line. `whycheck add` writes such a file.

The name of the file is the name of the source. Nobody edits a source after it is committed.

## A sentence

`.whycheck/graph/parking.yaml`:

```yaml
most for a stay:
  text: A stay costs at most 60 dollars, and a lost ticket comes on top of that.
  from:
    - { source: "2026-12-27 Ania, long stays", quote: "Nobody should pay more than 60 dollars for a stay." }
    - lost ticket
  chosen: That a lost ticket comes on top of the 60 dollars.
  agreed: { source: "2026-12-27 Ania, most for a stay", quote: "Yes, the 50 on top is fine.", of: 1c85e6a9 }
  at: src/fee.mjs#fee
```

| Key | Holds |
|---|---|
| `text` | the decision, with its number, its limit and what happens at the limit. Required |
| `from` | what it follows from: quotes of sources, names of other sentences, or both |
| `chosen` | what the agent decided itself. When nobody said any of it, it begins with "The whole sentence" |
| `agreed` | the yes to `chosen`. `whycheck agree` writes it, with `of`, the mark of the text it was given for |
| `asks` | a question that waits for a person |
| `at` | the place in the code, `file#name` or a file, or a list of places |
| `during` | `since`, `until` or both, for a rule that holds only in a period: `{ since: 2027-01-01, until: 2027-03-31 }` |

The name of a sentence is unique in the whole graph. A quote has to stand in its source word for word. Line breaks, spaces and the shape of quotation marks may differ.

A sentence whose place is not in the code yet is to be built, and stops nothing. So you can agree on sentences before the work begins.

## A question on a sentence

```yaml
price of a stay:
  text: An hour costs 6 dollars.
  from:
    - { source: "2026-12-27 Ania, prices", quote: "An hour costs 6 dollars." }
  at: src/fee.mjs#fee
  asks:
    text: Does a started hour count as a whole one?
    context: The machine counts whole hours today, and the sentence does not say what 70 minutes cost.
    options:
      - { choice: "Yes", means: "70 minutes cost 12 dollars." }
      - { choice: "No", means: "70 minutes cost 7 dollars." }
    recommend: { choice: "Yes", because: "The machine does it so today." }
    until: A started hour counts as a whole one.
```

| Key | Holds |
|---|---|
| `text` | the question. Required |
| `context` | what one has to know to answer it |
| `options` | each with its `choice` and what it `means` |
| `recommend` | one of the choices, and `because` |
| `stands` | what cannot go on without the answer |
| `until` | what holds until the answer is there |

A question stops no commit. `whycheck say` takes the answer and removes the question.

## Cuts

Each piece of a source leads to a sentence or is cut with a reason. The file has the name of the source, `.whycheck/cuts/2026-12-27 Ania, long stays.yaml`:

```yaml
- { quote: "One day an app would be nice.", why: wish }
```

| `why` | When |
|---|---|
| `background` | the words say nothing about how the product is to work |
| `wish` | somebody would like it some day. `whycheck open` lists it |
| `answer` | the words only answer Whycheck, such as a yes to stories. The commands write this |
| `{ source: "…", quote: "…" }` | newer words take these back |
| `{ asks: <sentence> }` | the words wait for the answer to the question under that sentence |

A helper reads what was cut, so that no demand is put aside as background.

## Words of the product

`.whycheck/terms.yaml` says what a word means here, when somebody could take it for something else:

```yaml
settlement month:
  means: The time from one settlement day to the day before the next.
  not: [month]
  see: settlement day
```

`means` has at most 20 words and no digit, because a number is a decision and belongs in a sentence. `not` lists words that are not used for it. `see` names the sentence with the rule. A meaning decides nothing, so it needs no yes. When a changed sentence uses a word from `not`, `whycheck check` prints a line that begins with `think over`, and it stops nothing.

## Contracts and examples

`.whycheck/contracts/<area>.md` is plain text that says how the functions of an area are called ([Have your functions run](contracts.md)).

`.whycheck/examples/<area>.jsonl` holds one call in each line. `whycheck check` writes it, so do not edit it:

```json
{"of":"lost ticket","graph":"a2fa9712","at":"src/fee.mjs#fee","args":[{"hours":1,"lostTicket":true}],"gives":56}
```

`of` is the sentence that the call shows, and `graph` the mark of the sentences and the contract it was made for. A call that ends in an error has `throws` in place of `gives`.

`.whycheck/stories/<area>.jsonl` has the same form, with `story`, the words, and `yes`, the source that holds the yes. `whycheck stories` and `whycheck accept` write it.

## Hard questions

If a language model answers in your product, `.whycheck/questions/<area>.yaml` holds questions for it:

```yaml
at: src/assistant.ts#answer
questions:
  - Can I get my money back after a month?
```

`whycheck review` calls the place with each question as its one argument. A helper then reads the answer beside the sentences of the area.

## Verdicts

`.whycheck/verdicts` has one line for each thing that was judged and passed. Commit it, or the next machine and CI have to ask again. `.whycheck/.gitattributes` makes git keep the lines of both sides in a merge. Do not write into the file yourself.

## The local folder

`.whycheck/.local/` holds the questions and answers in `ask/`, the versions that helpers wrote in `builds/`, a copy of the base in `base/`, the agent's trials in `try/`, and the findings that nobody has mended yet in `failed.json`. It keeps itself out of git. If you delete it, open questions are asked again. A finding of a helper goes with it, and the next check has the same text judged anew.

Next: [The findings](findings.md)
