# The commands

Each command works in the nearest folder above that holds `.whycheck/`. In daily work your agent runs them. `whycheck --help` prints a short list, and `whycheck --version` the version you have. Both work behind a command too, and need no repository. An option that a command does not take stops it with exit 2, and nothing is written.

| Command | What it answers |
|---|---|
| [check](#whycheck-check) | Is this change what was agreed? |
| [review](#whycheck-review) | What does no run show, before a release? |
| [explain](#whycheck-explain) | Who decided this, and where is it in the code? |
| [diff](#whycheck-diff) | Which results come out differently? |
| [open](#whycheck-open) | What waits for somebody? |
| [add](#whycheck-add) | Keep these words |
| [agree](#whycheck-agree) | Keep this yes |
| [say](#whycheck-say) | Keep this answer to a question |
| [stories](#whycheck-stories) and [accept](#whycheck-accept) | Show how it works in life, and keep the yes to that |
| [overrule](#whycheck-overrule) | Set a wrong finding aside |
| [again](#whycheck-again) | One more independent version |
| [owner](#whycheck-owner) | What waits for a person, as JSON |
| [init](#whycheck-init), [hook](#whycheck-hook), [doctor](#whycheck-doctor) | Set up a repository |
| [prime](#whycheck-prime) and [ended](#whycheck-ended) | What the plugin calls |
| [docs](#whycheck-docs) | These pages |

## Exit codes

| Exit | Meaning |
|---|---|
| 0 | done, or as agreed |
| 1 | `check` or `review` found something that is not as agreed |
| 2 | the command could not do it: something has to be judged first, or what you gave it cannot be read |

A command that needs a judgement prints `questions wait` and stops. Have the questions answered and run the same command again ([Questions and helpers](questions.md)).

## whycheck check

`whycheck check [--base <commit or branch>] [--graph] [--full]`

Looks at what your change touches, from the last commit shared with the main branch on: committed, staged and unstaged work, and new files. It looks at the words, the sentences together, the results of your functions and the changed lines.

```output
whycheck: PASS   2 sentences, 13 calls run
```

| Option | Effect |
|---|---|
| `--base <commit or branch>` | measures the change from there |
| `--graph` | reads the sentences alone, before there is code. It also lists what is `needed later`: the version that your code is compared with |
| `--full` | looks at the whole graph and all covered code. What your change did not bring stands first, as debt, and stops nothing |
| `--commit` | what the commit hook uses. It also refuses when changed files would stay out of the commit, and lets a commit through that changes nothing |

Without `--base` the main branch is the first of these that your repository has: `origin/HEAD`, then `main`, `master`, `develop` or `trunk`, each on `origin` or in your clone. If there is none, a repository without a remote is measured from its last commit, and any other stops and asks for `--base`.

[The findings](findings.md) explains the output.

## whycheck review

`whycheck review [--base <commit or branch>] [--full]`

Looks at all that `check` looks at, and then reads each changed file as a whole. It looks for hidden behaviour, for two people at once, and for a stop in the middle. It also asks the [hard questions](files.md#hard-questions) of an assistant in your product. The change is measured from the last tag. Without a tag, or with `--full`, it reads all covered code.

It takes many helpers, about two for each changed file. Run it before a release ([Costs and limits](costs-and-limits.md)).

## whycheck explain

`whycheck explain <sentence or place>`

```text
$ whycheck explain "lost ticket"
```

```output
lost ticket   approved, kept
  A lost ticket costs 50 dollars on top of the stay.
  from
    "A lost ticket costs 50 dollars on top of the stay."   Ania, 2026-12-27
  at
    src/fee.mjs#fee   2 examples
```

A place is a file, `src/fee.mjs`, or a name in it, `src/fee.mjs#fee`. For a place it prints each sentence that leads there.

The state after the name is the first of these that is true:

| State | Meaning |
|---|---|
| `a question waits` | something stands under `asks` |
| `no yes` | something is chosen, and nobody approved it |
| `approved, no place` | the sentence names no place in the code |
| `approved, to be built` | the place it names is not in the code yet |
| `approved, examples not fresh` | the area changed, and `whycheck check` has not made new examples |
| `approved, broken` | the code gives something else than an example |
| `approved, kept` | none of these |

A name it does not know gets the three nearest ones, and exit 2.

## whycheck diff

`whycheck diff [--base <commit or branch>] [--all]`

Runs all known calls on the base and on your code, and shows those that differ:

```output
1 of 4 calls gives another result than at c13dce5b
  fee({"hours":720,"lostTicket":false})  4320 -> 60  near most for a stay
```

The last column names the changed sentence behind the call. `near` stands before a changed sentence of the same area. `nobody asked` means that no sentence changed for it, and `mends it: the graph says so` that the code now gives what was agreed. It shows 14 calls, and all of them with `--all`. It judges nothing, so it exits with 0.

## whycheck open

`whycheck open [<area>]`

Lists what waits, in the whole graph or in one area: questions, choices and stories without a yes, sentences without a place or not built yet, wishes, words nobody read, and names in the code without a sentence. It shows twenty of each at most.

```output
chosen without a yes
  most for a stay  That a lost ticket comes on top of the 60 dollars. A stay costs at most 60 dollars, and a lost ticket comes on top of that.
wishes
  Ania  One day an app would be nice.
areas
  parking  3 sentences  1 needs work
```

When nothing waits and there is no sentence yet, it prints `whycheck: nothing waits`.

## whycheck add

`whycheck add "<who>" "<matter>" --where "<where>" [--answers "<what they were shown>"]`

Keeps words as a [source](concepts.md#source), dated today. The words come on standard input:

```text
$ echo "Nobody should pay more than 60 dollars for a stay. One day an app would be nice." | whycheck add "Ania" "long stays" --where "a mail"
```

```output
kept as   sources/2026-12-27 Ania, long stays.md
unread    Nobody should pay more than 60 dollars for a stay.
unread    One day an app would be nice.

Give each fragment a fate: quote it in a sentence, or cut it in .whycheck/cuts/2026-12-27 Ania, long stays.yaml. whycheck check says what is left.
```

If the words answer something, say under `--answers` what the person was shown. A short yes means nothing without it.

The same words of the same person about one matter are kept once. Words that come after other words about that matter are a new file, so that the last file holds the last word. `agree` and `say` keep words the same way.

## whycheck agree

`whycheck agree "<who>" "<their words>" <sentence>... --answers "<what they were shown>"`

Keeps a person's yes to what the agent chose, and writes `agreed` into each named sentence. Under `--answers` goes what the person was shown or asked, in the words they saw. It is written down as given, and nothing is added. Without it the command stops and writes nothing.

```output
kept as   sources/2026-12-27 Ania, most for a stay.md
approved  most for a stay
```

It refuses a sentence with nothing under `chosen`, because there is nothing to approve. The word `covers` in place of a sentence approves a shorter list of covered files ([Whose yes counts](whose-yes.md#a-yes-to-the-files-that-count)).

## whycheck say

`whycheck say <sentence> "<who>" "<their words>"`

Keeps the answer to the question under `asks` of a sentence. The answer becomes a source of the sentence, and the question goes:

```output
kept as   sources/2026-12-27 Ania, price of a stay.md
answered  price of a stay
now       change its text so that it says what the answer says
```

## whycheck stories

`whycheck stories <area>`

Tells how an area with a [contract](contracts.md) works, as up to fourteen events for a person who does not read code:

```output
1. A driver leaves the car for a whole day and loses the ticket. They pay 110 dollars.
2. A driver parks for two hours and has the ticket. They pay 12 dollars.
3. A driver parks for twelve hours and has the ticket. They pay 60 dollars.

whycheck: show them to the person as they are, as many as they can take in, and ask where it should be otherwise. What they object to is a new source. Then whycheck accept parking-fe8a4c5e "<who>" "<their words>" [--shown <numbers>] [--except <numbers>], where --shown says which they saw, when not all.
```

While stories wait for a yes, the command shows the same ones again.

## whycheck accept

`whycheck accept <set> "<who>" "<their words>" [--shown <numbers>] [--except <numbers>]`

Keeps the yes to a set of stories, without those a person objected to, such as `--except 2,5`. The name of the set stands in the output of `whycheck stories`, so a yes counts only for what was shown.

```output
kept as   sources/2026-12-27 Ania, stories of parking.md
accepted  3 of 3 stories of parking
```

Show a person as many stories as they can take in, and say which with `--shown`, such as `--shown 2,5,7`. The numbers are those that `whycheck stories` printed. The source lists only those stories, only those can be accepted, and `--except` counts by the same numbers. The others go on waiting, and `whycheck stories` shows them next. Without `--shown`, Whycheck writes down that the person saw every waiting story, so leave it out only when they did.

A number that is no waiting story, something that is no number, and an exception that was not shown stop the command with exit 2, and nothing is written.

## whycheck overrule

`whycheck overrule <place> "<who>" "<their words>"`

Sets aside a finding of a helper that is none, on a person's word ([A finding you believe is wrong](findings.md#a-finding-you-believe-is-wrong)). Copy the place from the output of `whycheck check`.

```output
kept as   sources/2026-12-27 Ania, not a fault in src fee.mjs 4.md
set aside 1 finding of one reading at src/fee.mjs:4
```

## whycheck again

`whycheck again <area>`

Asks for one more version of an area, when the sentences are clear and the first version is wrong. The next `whycheck check` has it written. Three versions are the most.

## whycheck owner

`whycheck owner`

Prints what waits for a person as a JSON list, for a program that shows it to them. Each entry has all of these keys, and `null` or an empty list where there is nothing:

```json
[
 {
  "kind": "question",
  "sentence": "price of a stay",
  "area": "parking",
  "asks": "Does a started hour count as a whole one?",
  "context": "The machine counts whole hours today, and the sentence does not say what 70 minutes cost.",
  "options": [
   {
    "choice": "Yes",
    "means": "70 minutes cost 12 dollars."
   },
   {
    "choice": "No",
    "means": "70 minutes cost 7 dollars."
   }
  ],
  "recommend": {
   "choice": "Yes",
   "because": "The machine does it so today."
  },
  "stands": null,
  "until": "A started hour counts as a whole one.",
  "today": "An hour costs 6 dollars.",
  "answer": [
   "whycheck",
   "say",
   "price of a stay",
   "<who>",
   "<words>"
  ]
 }
]
```

`kind` is `question`, `choice` for something chosen without a yes, or `stories`. `answer` is the command that takes the answer, in parts, with `<who>`, `<words>` and, for a choice, `<what they were shown>` to fill in.

## whycheck init

`whycheck init [<files>...]`

Writes `.whycheck/config.yaml` and `.whycheck/.gitattributes`. The names you give become `covers`, such as `whycheck init "lib/**"`. Without them it is all of `src` without its tests. It never writes over settings that are there.

## whycheck hook

`whycheck hook`

Puts `whycheck check --commit` before each commit of this clone ([The commit hook and CI](ci.md)). With `--scope` the hook keeps the folder of the graph ([A graph outside the repository](#a-graph-outside-the-repository)). It writes over no other hook. When your repository runs the check from a hook of its own, say so with [`gate`](files.md#the-settings).

## whycheck doctor

`whycheck doctor`

Tries what Whycheck needs from outside, and says what is missing without it: git, the decision model and the commit hook. It exits with 0, also when something is missing.

```output
  graph           2 sentences, 1 area with a contract
  git             a change is measured from c13dce5b
  decision model  no answer from subq, so nobody sees when an answer is only promised; it takes SUBQ_API_KEY, or WHYCHECK_DECISIONS_ENDPOINT with the address of a gateway
  gate            a commit passes only when check does
```

## whycheck prime

`whycheck prime [--message]`

Prints how to work with the graph: the order of the work, how to answer a person, and the counts of sentences and open questions. With `--message` it prints what to do before answering a message. The plugin gives both texts to the agent. Without a graph it prints nothing.

## whycheck ended

`whycheck ended`

The plugin calls it when the agent ends its turn, with the last message on standard input. It runs the examples and looks for names without a sentence in the work since the last commit. When something is not as agreed, it says so and exits with 1.

## whycheck docs

`whycheck docs [<topic>]`

Lists these pages by section, or prints one. It needs no graph, no repository and no network, because the pages are part of the package. Where a page links to another one, the terminal shows the command that prints it.

## A graph outside the repository

`--scope <folder>` works with each command, and so does the variable `WHYCHECK_SCOPE`. All that lies in `.whycheck/` then lies in that folder, and the repository of the product holds no trace of it. Use it when the repository is not yours to change.

```text
$ whycheck --scope ../decisions/parking init
```

The folder has to lie in a git repository of its own. The sentences are compared with the last commit there, and the code with the base of the product. Give the option to `whycheck hook` too. The hook then keeps the folder, and each commit is checked against the graph there:

```text
$ whycheck --scope ../decisions/parking hook
```

If you move the folder, run it again with the new place.

Next: [The files in .whycheck](files.md)
