# Costs and limits

Whycheck is free. You pay for your agent and its [helpers](concepts.md#helper), with tokens and with time.

## What a check costs

| What | Time | Price at list prices |
|---|---|---|
| a change that touches no sentence, no source and no covered code | no helper | nothing |
| a check of one small change, in my trials | half a minute to three minutes | up to 2 dollars |
| a whole review of 211 files, with 266 questions | ten minutes, with 12 helpers at a time | 19 dollars |

While the rules are still changing, much is asked again. In one day of that, one area of some twenty sentences took about 250 helpers.

What was judged once is not asked again until it changes. So a commit after a passed check starts no helper, and neither does CI.

`whycheck check` is made for each change. `whycheck review` is made for the time before a release.

## Is it worth it?

I gave seven requests in a row to an agent that works on one small program. At the end I compared the program with what the people had decided by then, on 242 calls. The other way was a list of decisions in a file, with tests.

| | Wrong results at the end | Time |
|---|---|---|
| List of decisions with tests, Claude Sonnet, 2 runs | 0 and 0 | 7 and 9 minutes |
| Whycheck, Claude Sonnet, 2 runs | 0 and 0 | 13 and 16 minutes |
| List of decisions with tests, Claude Haiku, 3 runs | 6, 28 and 6 | 10 to 11 minutes |
| Whycheck, Claude Haiku, 2 runs | 0 and 3 | 29 and 32 minutes |

On a strong model and a small program the list did as well, in half the time. What Whycheck adds to a list is the refusal: where it can run your functions, a commit that changes a known result against a decision does not pass. The 3 wrong results came from the talk, where Haiku did not tell the person what their wish would cost others.

## What it does not do

- It is sure to see a broken decision only where it can run your functions ([Have your functions run](contracts.md)) and knows a call that shows it. For the rest a model reads the added lines, and something can slip through.
- I have not measured how often it stops a change that was fine.
- It was tried on small products, and in trials where a model played the person. No team has worked with it yet.
- It is no cure for code where many events cross, such as a sync between devices. In my trials precise sentences led to one in three of the real bugs there. The rest needed tests of their own.
- Speed under load, networks and a real database are not tried.
- It was tried live in Claude Code alone ([Supported environments](support.md#agents)).
- It does not look at screens. How a page looks is for you to see.
- It cannot see whether the person whose yes was kept said it ([Whose yes counts](whose-yes.md#what-whycheck-cannot-see)).
- `git commit --no-verify` goes around the commit hook, git does not run it for a merge without conflicts, and on a computer where git does not find Whycheck the hook lets the commit through and says so. Run the check in CI too ([The commit hook and CI](ci.md)).

## Keep your tests and your rules file

A test says that a lost ticket costs 50. It does not say that Ania wanted it so, and an agent that is told to put the 80 back can change the test in the same minute. Whycheck says who wanted it. It does not replace the tests of what has no sentence.

`CLAUDE.md` or `AGENTS.md` is the place for how your agent works: which commands to run, which style to write in. Decisions about the product belong in sentences, because something checks them there.

For how the code is built, such as which layer may use which, there is [Lawcheck](https://github.com/krzysztofdudek/Lawcheck).

Next: [Supported environments](support.md)
