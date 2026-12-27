# Have your functions run

With a [contract](concepts.md#contract) Whycheck runs the functions of an [area](concepts.md#area) and compares what comes out with what was agreed. A result that changed without a decision is then found by a program and not by a reader.

## When it works

The functions take values that JSON can hold and return such values: numbers, texts, true and false, lists, objects. The same call gives the same result each time. A price, a permission, a date rule or a text built from data are good places.

A function that needs a database, a screen or the clock cannot be run this way. Move the decision into a function of its own that takes what it needs as arguments. For the rest, helpers read the sentences and the changed lines.

## Write the contract

A contract is plain text with the name of its area: `.whycheck/contracts/parking.md` for `.whycheck/graph/parking.yaml`. Say how each function is named in the code, what it takes, what it returns, and which input is valid:

```markdown
fee({ hours, lostTicket }) returns the fee of one stay in dollars, a number.

- hours: a whole number from 1 to 720, the hours that the stay is charged for.
- lostTicket: true when the driver has no ticket, else false.
```

A rule does not belong here. "A lost ticket costs 50 dollars" is a sentence, with the person who said it.

Each function has to be a [place](concepts.md#place) of a sentence of the area, under `at`. In JavaScript and TypeScript it has to be exported.

## What a check does with it

When the sentences of the area changed:

1. A helper names calls at the limits of the changed sentences.
2. Another helper writes a version of the functions from the sentences and the contract alone. It does not see your code.
3. Whycheck runs your code and that version on those calls and on variations of them, such as a number one higher or one lower, up to 1,500 calls.
4. Where both give the same, the calls and results go into `.whycheck/examples/<area>.jsonl`. Where they differ, you get the finding `apart`.

When the sentences did not change, Whycheck runs all examples, and compares their variations with what the code gave at the [base](concepts.md#base). It starts no helper for this unless a result changed.

A variation can lie beside what the contract calls valid, such as 721 hours above. If your code and the version differ only there, say in a sentence what happens at the limit.

## When the two versions differ

```output
apart       parking
   why:  fee({"hours":9,"lostTicket":true}) gives 60, and a version written from the sentences alone gives 104 (9 of 23 calls)
   next: find the sentence that decides it. The code breaks it: mend src/fee.mjs#fee. It can be read in two ways: make it exact, with a yes. It is clear and the version is wrong: whycheck again parking
```

Look for the sentence that decides this call. Here it says that a lost ticket comes on top of the 60 dollars, so the code is wrong.

The version can be wrong too. `whycheck again parking` then asks for one more, up to three. A call passes when at least half of the versions give what your code gives.

## Languages other than JavaScript and TypeScript

Whycheck runs `.js`, `.mjs`, `.cjs`, `.ts`, `.mts` and `.cts` by itself. For another language you write a small program that makes the calls, and name it under `run` in `.whycheck/config.yaml`:

```yaml
run: { "**/*.py": "python3 tools/run_calls.py" }
```

Whycheck starts the program in the root of the repository, or in a copy of an earlier commit when it compares the two. It writes one line of JSON for each call to its input, and reads one line for each result from its output, in the same order:

| Line | Form |
|---|---|
| a call | `{"at":"src/fee.py#fee","args":[5]}` |
| a result | `{"gives":30}` |
| an error | `{"throws":"hours is below 1"}` |

This one is enough for functions in Python files:

```python
import importlib.util
import json
import sys

for line in sys.stdin:
    call = json.loads(line)
    path, name = call["at"].split("#")
    spec = importlib.util.spec_from_file_location("module", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    try:
        print(json.dumps({"gives": getattr(module, name)(*call["args"])}), flush=True)
    except Exception as error:
        print(json.dumps({"throws": str(error)}), flush=True)
```

The version that a helper writes is JavaScript in each case, and Whycheck runs it by itself.

## What a run may do

- Each run is a process of its own and ends after 30 seconds. A call without a result by then counts as not run.
- The code gets no environment variable but `PATH`, and on Windows `SystemRoot`.
- JavaScript and TypeScript run under Node's permission model. They can read the repository, and they can write no file and start no process.
- A program you name under `run` has the rights of whoever runs the check.

Of an error Whycheck compares only that there was one. The words of the message do not count.

## Where a language model answers

An assistant in your product gives other words each time, so examples do not fit. Write hard questions for it into `.whycheck/questions/<area>.yaml`, and `whycheck review` has each answer read against the sentences ([The files in .whycheck](files.md#hard-questions)).

Next: [Whycheck in Claude Code](claude-code.md)
