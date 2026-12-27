# Concepts

These pages use the words below, each with one meaning. The examples come from the car park of the [quick start](quick-start.md).

## Source

A source is something a person said or wrote about the product: a message, a ticket, a mail, words in a talk. You keep it word for word, with who said it, when and where. It is one file in `.whycheck/sources/`. Nobody edits a source after it is committed. New words are a new file.

A source says what somebody said. It does not say how the product works. Only a sentence does that.

Example: `2026-12-27 Ania, prices.md`, with the words "An hour costs 6 dollars."

## Sentence

A sentence is one decision about how the product works, in plain words. It has a name, a text, the [quotes](files.md#a-sentence) it follows from and the place in the code that keeps it. It can follow from other sentences too.

Example: `lost ticket`, with the text "A lost ticket costs 50 dollars on top of the stay."

## Chosen

People leave things out. What your agent decided to fill a gap stands in the sentence under `chosen`, apart from what the person said. A sentence with something under `chosen` needs a yes.

Example: Ania says that nobody should pay more than 60 dollars for a stay. The agent chooses that the 50 dollars for a lost ticket come on top of the 60, and asks her.

## Yes

A yes is a person's words that accept what an agent chose. Whycheck keeps it as a source, together with what the person was shown. The yes holds for that text alone. When the sentence changes, it needs a new one. A commit is no yes, because agents commit under a person's name ([Whose yes counts](whose-yes.md)).

## Graph

The graph is all the sentences together, with the links between them. It lies in `.whycheck/graph/`. When the graph and the code differ, the graph is right until a person decides otherwise.

## Area

An area is one file of the graph. It holds the sentences about one part of the product. `.whycheck/graph/parking.yaml` is the area `parking`.

## Place

A place is where the code keeps a sentence: a file and a name in it, such as `src/fee.mjs#fee`. The name is a function, a class, a CSS selector or an element with an id. One file can hold the places of many sentences.

## Contract

A contract says how the functions of an area are called: their names, their arguments and their results. It is plain text in `.whycheck/contracts/<area>.md`. With a contract Whycheck can run the code of the area. Without one, helpers read the sentences and the changed lines, and nothing is run ([Have your functions run](contracts.md)).

## Example

An example is one call of a function with its result. `whycheck check` writes the examples itself, once your code and a version written from the sentences alone give the same. From then on it runs them at each check.

Example: `fee({"hours":3,"lostTicket":true})` gives 68.

## Story

A story is an example told as an event, for a person who does not read code: "A driver parks for two hours and has the ticket. They pay 12 dollars." A person can say yes to stories before there is code. An accepted story is run at each check, like an example.

## Helper

A helper is a subagent that your own agent starts for one question. It gets the file with the question and nothing else, so it does not know who wrote the change or what they hope for. Whycheck starts no helper itself ([Questions and helpers](questions.md)).

## Verdict

A verdict is a line in `.whycheck/verdicts` that says: this was judged and it passed. You commit the file with the code. As long as the judged text stays the same, nobody is asked again, on any machine and in CI.

## Finding

A finding is one thing that is not as agreed. It has a first word such as `broken`, a place, the reason and the next step. [The findings](findings.md) explains each first word.

## Debt

Debt is what was not as agreed before your change: code that no sentence asks for, and words that nobody read. Whycheck counts it and stops nothing for it. So you can begin in a product of any age.

## Base

The base is the commit that a change is measured from. It is the last commit that your branch shares with the main branch, or the one you name with `--base`.

Next: [Begin in an existing product](begin-in-an-existing-product.md)
