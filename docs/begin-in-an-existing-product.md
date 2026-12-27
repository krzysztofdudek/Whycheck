# Begin in an existing product

You do not have to describe the product you have. Begin with the next change, and write down the decisions that this change is about. The code that was there before you began counts as [debt](concepts.md#debt) and stops no commit.

I tried it on [ms](https://github.com/vercel/ms), a small library I did not write. The setup took the agent 2 minutes, and a new unit of time went in 3 minutes later.

## 1. Set it up

Install the program and the plugin ([Install](install.md)), and run both commands in the repository:

```text
$ whycheck init
$ whycheck hook
```

Look at `covers` in `.whycheck/config.yaml`. It names the files that Whycheck holds against the sentences. Begin with the folder of your own code. Leave out generated files and copies of other people's code, for example with `"!src/generated/**"`.

Leaving files out later takes a person's yes, because anything could slip through that way ([Whose yes counts](whose-yes.md#a-yes-to-the-files-that-count)).

Commit the setup. With one old file in `src`, the check prints this:

```output
whycheck: PASS   0 sentences, 0 calls run, debt 1 names
```

## 2. Begin with the next change

Tell your agent what you want to change, or give it the ticket. The agent keeps those words as a [source](concepts.md#source) and writes the sentences of one [area](concepts.md#area) alone: the part of the product that the change is about.

What the old code does and nobody agreed is a question for a person. It is no sentence yet, even when the code has done it for years. Perhaps somebody wanted it so, and perhaps it is a bug.

The agent asks you such a question, or it leaves it under [`asks`](files.md#a-question-on-a-sentence) of the sentence. `whycheck open` lists the open ones.

## 3. Have the area run

If the functions of the area take plain values and return plain values, ask your agent to write a [contract](contracts.md). `whycheck check` then compares the old code with a version written from the sentences alone. Where the two give something different, either the old code breaks what people say, or the sentences do not say enough. The finding `apart` shows the call, and you decide which it is.

## 4. Go on area by area

Do the same with the next change. Old tickets and documents can wait until you touch the part they are about.

`whycheck open` shows the state: the open questions, the words nobody read, the areas that need work, and the names in the code that no sentence leads to.

```text
$ whycheck open
```

```output
questions
  price of a stay  Does a started hour count as a whole one? Until then: A started hour counts as a whole one.
wishes
  Ania  One day an app would be nice.
areas
  parking  3 sentences  1 need work
```

## What stops a commit from the first day

- A new name in a covered file that no sentence leads to, such as a new function. A name that a function with a sentence uses needs no sentence of its own.
- A changed line that does something nobody asked for. An old line in the same file stays debt.
- A new source with words that lead to no sentence and are not put aside.

## A long ticket or a transcript

A ticket is not the truth about the product. Your agent goes through it sentence by sentence and gives each one a fate:

| What the words are | What happens to them |
|---|---|
| agreed already | they become one more source of that sentence, and the code stays |
| a new decision, or a change of an old one made knowingly | the sentence is written or changed |
| written as if something else had been agreed | the sentence stays, and the author gets one question |
| a wish for some day, or background | they go into `.whycheck/cuts/` with that reason |
| decided, but somebody else has to agree first | the question goes under `asks`, and the words wait for the answer |

Nothing of a source is lost without a trace: `whycheck check` names each fragment that has no fate yet as `unread`.

Next: [Talk with your agent](talk-with-your-agent.md)
