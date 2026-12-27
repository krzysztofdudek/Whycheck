# Questions and helpers

Whether a sentence says what a person said is a judgement, and a program cannot make it. Whycheck writes each such question into a file, and a [helper](concepts.md#helper) of your agent answers it. Whycheck itself starts no language model and needs no key for one.

## How it goes

```text
$ whycheck check
```

```output
whycheck: NOT YET, questions wait; 1 sentences, 23 calls run

questions wait: 1
  small  .whycheck/.local/ask/b0736c5e.md
   next: start one helper for each, all at the same time, with the words "Read <file> and do what it says." strong is a model as strong as Sonnet, small the cheapest one. Answer none yourself. Then run the same command again.
```

1. The agent starts one helper for each file, all at the same time, with the words "Read `<file>` and do what it says." and nothing else.
2. Each helper writes its answer into the file that the question names.
3. The agent runs the same command again. It goes on with the answers.
4. If a helper found something, one more question waits: a second helper has to confirm it. Only a confirmed finding counts.

`check`, `review`, `stories` and `overrule` can ask. All questions come at once where that is possible, so there are seldom more than two or three rounds.

What stands under `needed later` holds nobody up. It is the version of your functions that the code will be compared with, and a helper can write it while you write the code.

## Who may answer

- A model as strong as Claude Sonnet answers what is marked `strong`. The cheapest model is enough for `small`.
- Whoever wrote the change does not answer about it. The agent that leads the talk wrote it, so it answers nothing itself.
- A helper gets no hint of what somebody hopes for.

Whycheck cannot see who wrote an answer. The file with the question tells each reader these rules.

An answer that is empty or has the wrong form does not count. The question then waits again, with the reason behind the name of the file: `again: the answer holds no JSON list`.

## What the helpers are asked

| Question | Asked by |
|---|---|
| Do the changed sentences, cuts and yeses say what the people said? | `check` |
| Can the changed sentences be kept together with all others, and do they leave a result open? Which calls lie at their limits? | `check` |
| Does a changed meaning of a word decide something? | `check` |
| Write a version of the functions from the sentences and the contract alone | `check`, `stories` |
| Does a changed line do something that no sentence asks for? | `check` |
| Is this finding right? | `check`, `review` |
| Does this whole file do something hidden? Does it break a sentence when two people act at once, or when it stops in the middle? | `review` |
| Does this answer of your assistant break a sentence? | `review` |
| Which events show how the area works? Tell them | `stories` |
| Do these words say that the finding is none? | `overrule` |

## What is saved

What passed becomes a line in `.whycheck/verdicts`, which you commit. The line stands for the exact text that was judged. While that text stays the same, nobody is asked again: not on your colleague's machine, not in CI, not with another model.

A finding that was confirmed is remembered on your machine until something changes. So a finding does not go away because a helper answers otherwise the next time.

## Why a commit by hand can wait

You change a line in an editor and commit. The hook runs the check, a program runs all examples, and they are fine. But nobody has read your line yet, and no verdict covers it. The commit is refused with `questions wait`, because "nobody looked" is no pass.

Ask your agent to run `whycheck check`. After that the commit passes. CI works the same way: it reads the verdicts and starts nobody.

A change that touches no sentence, no source and no covered file asks nothing.

## The decision model

One extra is optional. When your agent ends its turn, a small model outside, SubQ, can read its last message and say whether it only promises an answer. The agent is then sent back once to write it. For this it sends that last message, and nothing else, to `https://api.subq.ai/v1`.

| Variable | Holds |
|---|---|
| `SUBQ_API_KEY` | your key for SubQ. It goes to SubQ alone |
| `WHYCHECK_DECISIONS_ENDPOINT` | the base address of a gateway in place of SubQ, such as `https://gateway.example.com/v1` |
| `WHYCHECK_DECISIONS_KEY` | the key for that gateway. Without a gateway it stands in for `SUBQ_API_KEY` |

With `private: true` in `.whycheck/config.yaml`, or `decisions: { provider: none }`, or without a key, nothing is sent and nobody looks. The rest works the same.

Your helpers read the sentences, the quotes and the code. They are your agent, so that text goes where your agent sends all its text.

Next: [Costs and limits](costs-and-limits.md)
