---
name: whycheck
description: Use when a repository has .whycheck/ and somebody says how its product works or should work, asks for a change, reports a fault or a ticket, or when you are about to write code there; also when somebody wants to begin a graph of agreed sentences for a product.
---

# Whycheck

The graph in `.whycheck/graph/` is the truth about the product, and the code follows it. Run `whycheck prime` and follow it: it has the order of the work, how to answer the person, and the counts of this graph.

The conversation is led by Sonnet or a stronger model. If you are a weaker one, say so and stop.

## A yes

After a person's yes: `whycheck agree "<who>" "<their words>" <sentence>... --answers "<what they were shown>"`. Put under `--answers` what they were really shown or asked, in the words they saw and in their language, the whole of it. Never put there the sentences of the graph in place of what you said, and never add to it.

## Stories

Show a person as many stories of `whycheck stories` as they can take in, and say which they saw: `whycheck accept <set> "<who>" "<their words>" --shown 2,5,7`, by the numbers that `stories` printed. `--except` counts by the same numbers. Without `--shown`, Whycheck writes down that they saw every story that waits, so leave it out only when they did. The stories you did not show go on waiting.

## Questions that wait

`whycheck check`, `review`, `stories` and `overrule` need judgement, and Whycheck asks no model itself. They print `questions wait` with a list of files.

1. Start one helper for each file, all in one go, with only these words: "Read <file> and do what it says." In Claude Code that is the tool Agent, `strong` with the model sonnet and `small` with haiku. In another harness take its subagents, with a model as strong as Sonnet and with its cheapest.
2. When all are done, run the same command again. A second round only confirms what was found.
3. Never answer yourself, never tell a helper what you hope for, and never change an answer. A finding you think wrong goes to the person, who may have it set aside with `whycheck overrule`.

Without helpers in your harness, tell the person that nothing can be judged there, and show them the list. `whycheck docs questions` says what is asked and what is saved.

## A long source

A ticket, a mail or a transcript is not the truth. Go through it sentence by sentence, and give each one a fate:

- already agreed: add it as one more source of that sentence, and leave the code;
- changes what was agreed, knowingly: change the sentence, and let it follow from both;
- speaks as if something else had been agreed: leave the sentence, and ask the author one question;
- new: a new sentence;
- a wish for some day, or background: into `.whycheck/cuts/<source>.yaml`, with `why: wish` or `why: background`;
- decided, but somebody else has to agree first: the question under `asks` of the sentence it would change, and the words into the cuts, with `why: { asks: <sentence> }`;
- not taken: into the cuts, with the source that says so.

## Words that mislead

When one word means two things in the graph, or one thing has two names, write the word into `.whycheck/terms.yaml`: `means`, at most 20 words, and beside it `not`, the words not used for it, and `see`, the sentence with the rule. Only words that somebody could take for something else belong there. A meaning explains and never decides: a number, a limit or an exception is a sentence with its source.

## A new graph, also in an old product

`whycheck docs begin-in-an-existing-product` tells the whole of it.

1. `whycheck init`, then `whycheck hook`, so that a commit has to pass. Where the repository runs `whycheck check --commit` from a hook of its own, name it under `gate` in `.whycheck/config.yaml` and leave `whycheck hook` out.
2. Collect what people have said: tickets, documents, talks. Each becomes a source, word for word. For an old product begin with the words behind the next change, not with all there is.
3. Write the sentences of one area only, the one that changes next. What the old code does and nobody agreed is a question, not a sentence.
4. When the functions of the area can be called with plain JSON, write `.whycheck/contracts/<area>.md`: their names as the code has them, arguments and results, and what a valid input is. `whycheck check` then makes the examples from what the code and an independent version both give. Where the two part, ask the person which is right. `whycheck docs contracts` shows the form, and how functions in another language are run.
5. Old code without a sentence is debt, and stops nothing. New names and changed lines need their sentence.

## Several builders at once

Give each builder one place, the sentences that lead there (`whycheck explain <place>`), the contract and the rules of the file. Haiku is enough for that. It needs nothing else, and it never writes a sentence.
