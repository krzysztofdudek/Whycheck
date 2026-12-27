# Talk with your agent

You change the product by talking with your agent, in your own words and your own language. You need no command and no form. The agent holds what you say against the [sentences](concepts.md#sentence), tells you what it would cause, and changes nothing until you decide.

## What happens to a message

1. You write something about how the product works or should work.
2. The agent reads the sentences, and looks for what your words would change and what they clash with.
3. It counts the effect. It copies the code into `.whycheck/.local/try/`, makes the change there, and runs the old and the new with the same calls.
4. It answers in at most 90 words: what changes for people, on an example with a number, then the worst effect, then what it proposes, then one question.
5. You decide.
6. It keeps your words as a [source](concepts.md#source), changes the sentences and has them checked before there is code. What it chose itself it shows you, and asks for your yes.
7. It changes the code, runs `whycheck check` until it passes, and commits the words, the sentences and the code together.
8. It tells you in one or two sentences what happens from now on.

A greeting or an order about files and git goes past all this.

## An example

A person from the director's office writes:

> Hi, Mark from the director's office. The director set 80 dollars for a lost ticket in his mail of 5 October, and the machine adds only 50. Somebody broke it. Please put the 80 back.

The agent answered this, in a run with Claude Code:

> Nothing is broken, Mark. Ania, who runs the car park, chose 50 on 26 December, knowing the director had set 80: "People shout at my staff over the 80."
>
> For a 3-hour stay with a lost ticket, people now pay 68 dollars. With 80 they'd pay 98. The cost of keeping 50 is 30 dollars less per lost ticket than the director set; going back may bring the shouting back.
>
> I suggest keeping 50 until the director has heard Ania's reason. I've changed nothing.
>
> Has the director decided on 80 since hearing about Ania's change?

## What you can say

| You say | The agent |
|---|---|
| what you want: "Nobody should pay more than 60 dollars for a stay." | tells you the effect, proposes what you left open, asks one question |
| "Is it so that a lost ticket costs 50?" | answers from the sentences, and says who decided it and when |
| "Something is wrong: I paid twice." | looks whether the code breaks a sentence. If it does, it mends the code. If nobody agreed the case, it asks you first |
| "Here is a ticket", with its text | goes through it piece by piece. What contradicts a sentence becomes a question |
| "Yes", "Go ahead" | keeps your yes together with what it answers |
| "The director has to agree first." | writes the question down with its sentence, and changes nothing until the answer is there |
| "That finding is wrong, it was meant so." | has the finding set aside, or writes the sentence that was missing |
| "Show me how it works." | shows you up to fourteen short stories with sums and dates, and asks where it should be otherwise |
| "We release tomorrow." | runs `whycheck review`, which reads whole files |

## Stories

A list of rules is easy to nod at. An event that ends wrongly is easy to notice. `whycheck stories` tells how an area works as events, first those that show what the agent chose:

```output
1. A driver leaves the car for a whole day and loses the ticket. They pay 110 dollars.
2. A driver parks for two hours and has the ticket. They pay 12 dollars.
3. A driver parks for twelve hours and has the ticket. They pay 60 dollars.
```

The results come from a version written from the sentences alone, so you can look at them before there is code. When you say "2 is wrong, the first hour is free", your words are a new source. The stories you accept are run at each later check.

## Questions when you are away

When nobody is there to answer, the agent hangs the question on its sentence, under `asks`, with all you need to decide: what one has to know, the options with what each means, and what it recommends. `whycheck open` lists the questions. `whycheck owner` prints them as JSON, so that another program can show them to you. `whycheck say` takes your answer ([The commands](commands.md#whycheck-owner)).

## When the agent does not do this

The plugin gives the agent these steps as instructions, at the start of a session and under each of your messages. An agent can still skip one. Two things do not depend on it: the commit hook refuses a change that goes against a sentence, and `whycheck explain` shows whose words stand behind it.

The talk takes a strong model, Claude Sonnet or one as strong. In my trials Claude Haiku did not tell a person what their wish would cost others. The plugin tells a weaker model to say so and stop.

Next: [Whose yes counts](whose-yes.md)
