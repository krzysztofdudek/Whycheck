# Whose yes counts

Whycheck does not decide who may say yes. It keeps who said it, in which words, when, and to what. Your team decides whose word counts for which part of the product.

## What needs a yes

- What the agent [chose](concepts.md#chosen) itself. A sentence that says only what a person said needs none, because their words are its source.
- [Stories](concepts.md#story), when you want them to guard the product.
- Files that you take out of `covers`.

## How a yes is kept

The agent shows the sentence and what it chose. You answer in the talk, and the agent keeps your words:

```text
$ whycheck agree "Ania" "Yes, the 50 on top is fine." "most for a stay" --answers "A stay costs at most 60 dollars, and a lost ticket comes on top of that. All right?"
```

```output
kept as   sources/2026-12-27 Ania, most for a stay.md
approved  most for a stay
```

The source says under `Answers` what you were shown, as the agent passed it with `--answers`:

```text
Who: Ania
When: 2026-12-27
Where: a talk with an agent
Answers: A stay costs at most 60 dollars, and a lost ticket comes on top of that. All right?

Yes, the 50 on top is fine.
```

Without the yes the commit does not pass:

```output
no yes      most for a stay
   why:  the agent chose "That a lost ticket comes on top of the 60 dollars.", and nobody approved it
   next: show it to a person, then whycheck agree
```

## What counts as one

A [helper](concepts.md#helper) reads the words beside what was shown.

- "Yes" and "Go ahead" count for what was shown.
- A refusal, another wish, or words about another matter do not count.
- A short answer does not count when nobody wrote down what it answers.
- A yes counts for one text. When the text or `chosen` of the sentence changes, the finding `no yes` comes back.
- A commit does not count, because agents commit under a person's name.

## A sentence that only loses a part

When a sentence with something under `chosen` loses a part, it needs a yes too. Leaving out one word, such as "not", can turn a rule around, and Whycheck cannot tell that from a harmless cut.

When your newer words ask for the part to go, those words are that yes. The agent keeps them with what you were shown, in `--answers`, and `whycheck agree` names them for the sentence:

```text
$ whycheck agree "Ania" "Drop the part about discounts." "lost ticket" --answers "A lost ticket costs the whole stay and 50 dollars on top, and no discount applies to it. Is that right?"
```

## What Whycheck cannot see

The agent writes your words down. An agent that made a yes up, or put another name under it, would not be found out by a check. Two things help:

- `whycheck explain` prints whose yes stands behind a sentence, with the day.
- The words are files in `.whycheck/sources/`, so whoever reads your pull request can read them there.

If only some people may decide, say so in the instructions file of your agent, such as `AGENTS.md`: who decides about prices, who about the look. If your repository host can require a review for a folder, require one for `.whycheck/`.

## When somebody else has to agree

Mark wants a change that the director has to approve. The sentence stays as it is. The agent puts the question under [`asks`](files.md#a-question-on-a-sentence) of that sentence, and Mark's words wait for the answer. The answer of the director becomes a source of the sentence:

```text
$ whycheck say "price of a stay" "Ania" "Yes, a started hour is an hour."
```

```output
kept as   sources/2026-12-27 Ania, price of a stay.md
answered  price of a stay
now       change its text so that it says what the answer says
```

## When two people want different things

The newer decision wins when it was made knowingly: the person knew what it replaces. The sentence then quotes both sources, so that the next reader sees the older words too. When a person speaks as if something else had been agreed, the sentence stays, and the agent asks them.

## A yes to the files that count

`covers` in `.whycheck/config.yaml` says which files are held against the sentences. When a change leaves files out that were in it, a person has to approve that. The word `covers` stands in place of a sentence:

```text
$ whycheck agree "Ania" "Yes, leave the old reports out." covers --answers "May the old reports stay out of the check?"
```

A yes to an earlier list does not count for a later one.

Next: [Have your functions run](contracts.md)
