---
name: whycheck
description: Use when a repository has .whycheck/ and somebody says how its product works or should work, asks for a change, reports a fault or a ticket, or when you are about to write code there; also when somebody wants to begin a graph of agreed sentences for a product.
---

# Whycheck

The graph in `.whycheck/graph/` is the truth about the product, and the code follows it. Run `whycheck prime` and follow it: it has the order of the work, how to answer the person, and the counts of this graph.

The conversation is led by Sonnet or a stronger model. If you are a weaker one, say so and stop.

## A long source

A ticket, a mail or a transcript is not the truth. Go through it sentence by sentence, and give each one a fate:

- already agreed: add it as one more source of that sentence, and leave the code;
- changes what was agreed, knowingly: change the sentence, and let it follow from both;
- speaks as if something else had been agreed: leave the sentence, and ask the author one question;
- new: a new sentence;
- a wish for some day, or background: into `.whycheck/cuts/<source>.yaml`, with `why: wish` or `why: background`;
- not taken: into the cuts, with the source that says so.

## A new graph

1. Write `.whycheck/config.yaml` with `covers`, the files the graph answers for.
2. Collect what people have said: tickets, documents, talks. Each becomes a source, word for word.
3. Write the sentences of one area only, the one that changes next. What the old code does and nobody agreed is a question, not a sentence.
4. When the functions of the area can be called with plain JSON, write `.whycheck/contracts/<area>.md`: their names, arguments and results. Then `whycheck examples`.
5. Old code without a sentence is debt, and stops nothing. New code needs its sentence.

## Several builders at once

Give each builder one place, the sentences that lead there (`whycheck explain <place>`), the contract and the rules of the file. Haiku is enough for that. It needs nothing else, and it never writes a sentence.
