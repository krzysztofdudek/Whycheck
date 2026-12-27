# The findings

`whycheck check` and `whycheck review` print one block for each finding. The first word says what kind it is, and after it stands the sentence or the place:

```output
no yes      most for a stay
   why:  the agent chose "That a lost ticket comes on top of the 60 dollars.", and nobody approved it
   next: show it to a person, then whycheck agree
```

The last line says how it ended:

| Last line | Exit | Meaning |
|---|---|---|
| `whycheck: PASS` | 0 | the change is as agreed |
| `whycheck: FAIL` | 1 | at least one finding stops it |
| `whycheck: NOT YET, questions wait` | 2 | somebody has to judge something first ([Questions and helpers](questions.md)) |
| `whycheck: STOPPED` | 2 | something could not be looked at |

Behind it stand counts: the sentences and calls of this change, `to be built` for sentences whose place is not in the code yet, and `debt` for old names without a sentence. Findings under `debt, not from this change` stop nothing.

When a program finds something wrong with the words or the sentences, Whycheck runs nothing and asks nothing else. Mend those first.

## The words

| Finding | Meaning | What to do |
|---|---|---|
| `unread` | words of a new source lead nowhere | quote them in a sentence, or cut them with a reason |
| `quote` | a quote is not in its source, or there is no such source | copy the words as they stand there |
| `edited` | somebody changed or deleted a committed source | take the change back. New words are a new source |
| `cut` | a [cut](files.md#cuts) has no reason that counts, or its words are not in the source | give one of the reasons, or copy the words exactly |
| `lost` | a sentence answered for these words, and now nothing does | bring the sentence back, or cut the words with the newer words that take them back |
| `not said so` | a helper read that a sentence, a cut or a yes is not what the person said | write what was said. What you decided goes under `chosen`, with a yes |
| `term` | a [meaning](files.md#words-of-the-product) is too long, holds a number, points at no sentence, or decides something | say only what the word means, and put the rule into a sentence |

## The sentences

| Finding | Meaning | What to do |
|---|---|---|
| `reason` | a sentence follows from nothing, from a sentence that is not there, or from itself | quote the words it follows from, or take it out |
| `no yes` | something under `chosen` has no yes, or the yes was for another text. At `covers`: files were left out without a yes | show it to a person, then [`whycheck agree`](commands.md#whycheck-agree) |
| `excludes` | two or more sentences cannot be kept at once | ask a person which one holds |
| `open` | an ordinary case is left open: the sentences do not decide a value of a result | propose what happens, put it under `chosen`, ask for a yes |

## The code

| Finding | Meaning | What to do |
|---|---|---|
| `broken` | a call gives something else than its example. In a review: a helper found a situation in which the code does not keep the sentence | mend the code at the place it names |
| `differs` | a call gives another result than before, and no sentence behind it changed | take the change back, or change the sentence first, with a source |
| `apart` | the code gives something else than a version written from the sentences alone | find the sentence that decides the call ([When the two versions differ](contracts.md#when-the-two-versions-differ)) |
| `story` | a story that somebody accepted ends otherwise now | mend the code. If the person wants it so, show them new stories |
| `unasked` | a name or a line does something that no sentence asks for | write the sentence with its source, or take the code out |
| `gone` | a place, a contract, an example or an accepted story was there and is gone | bring it back. If code moved, write its new place under `at` |
| `no example` | no call of an area with a contract is known | have the waiting questions answered first, because the calls come from there. If it stays, name the functions in the contract as the code names them |
| `answer` | in a review: a helper read that an answer of your product's assistant breaks a sentence | mend the assistant |
| `not read` | something could not be looked at | run `whycheck doctor`, then the check again |

`no example` can stand beside `questions wait` at the first check of a new area. It goes away with the answers.

Lines that begin with `think over` are no findings. They name a word that no sentence uses, or an area with a function that is not built yet.

## A finding you believe is wrong

A program finds most of these, and such a finding is right about the facts: the call did give that result. If the result is what people want, the sentence has to change, with their words.

A helper finds `not said so`, `excludes`, `open`, `unasked` at a line, and `broken` in a review. A second helper confirmed each of them, and both can be wrong. You have three ways:

- It is right. Mend what it names.
- The code does what people want, and nobody wrote it down. Write the sentence, with the person's words as its source.
- It is no fault at all. A person says so, and the agent keeps their words:

```text
$ whycheck overrule src/fee.mjs:4 "Ania" "That is fine, the prices are to be kept in memory."
```

```output
kept as   sources/2026-12-27 Ania, not a fault in src fee.mjs 4.md
set aside 1 findings of one reading at src/fee.mjs:4
```

First a helper reads whether the words say that. The finding stays away until the text that was judged changes. Do not bend the code for a finding you do not believe.

## Errors

What Whycheck cannot read stops the command with exit 2. An error has the same three parts:

```output
graph       parking.yaml
   why:  line 6: "att" is not a key of a sentence (did you mean "at"?)
   next: correct the key
```

| First word | What it could not read |
|---|---|
| `graph`, `source`, `cuts`, `examples`, `stories`, `questions`, `term`, `settings` | a file in `.whycheck/`. [The files in .whycheck](files.md) shows the form of each |
| `git` | the base. There is no main branch it knows, the clone is shallow, or `--base` names a commit that shares nothing with yours |
| `check` | nothing differs from the base, so nothing was checked. Name another `--base`, or use `--full` |
| `code`, `file` | a file of the product or of the graph |
| `whycheck` | there is no git repository or no graph here, or the command line has an option it does not know |
| the name of a command, such as `agree` or `explain` | what you gave to that command |

Next: [Questions and helpers](questions.md)
