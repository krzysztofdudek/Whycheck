# The commit hook and CI

`whycheck hook` puts the check before each commit of one clone. A job in CI runs the same check for everybody, also when somebody skipped the hook. Neither starts a language model.

## The commit hook

```text
$ whycheck hook
```

```output
made      .git/hooks/pre-commit
from now  a commit passes only when whycheck check does
```

The hook runs `whycheck check --commit`. It refuses three things:

- a change that is not as agreed. The [findings](findings.md) say what and where;
- a change that nobody has judged yet. The output lists the [questions](questions.md) that wait;
- a commit that leaves out changed files, because the check judged all of them. Run `git add -A`, or stash what does not belong to the commit.

A commit that changes nothing goes through, for example an empty one, or one in which you only correct the message. The hook then says that there was nothing to check. `whycheck check` by itself stops with exit 2 in that case, because a job in CI that compares a branch with itself must not look like a pass.

Each clone needs its own `whycheck hook`, because git does not commit hooks. On a machine without the program the commit goes through with the line `whycheck is not on PATH, so this commit was not checked here`.

## A hook you have already

`whycheck hook` writes over no other hook. It prints the lines to add:

```output
hook        .git/hooks/pre-commit
   why:  there is another hook already
   next: add these lines to it:
# whycheck: what is committed is what was agreed
if command -v whycheck > /dev/null 2>&1; then
  whycheck check --commit || exit 1
else
  echo "whycheck is not on PATH, so this commit was not checked here" >&2
fi
```

If your graph lies in [a folder outside the repository](commands.md#a-graph-outside-the-repository), run `whycheck --scope <folder> hook`. The lines then name that folder.

If a tool keeps your hooks in the repository, add the lines to its `pre-commit` file. Then each clone has them. Name that file under `gate` in `.whycheck/config.yaml`, such as `gate: .husky/pre-commit`, and Whycheck stops asking for `whycheck hook` ([The files in .whycheck](files.md#the-settings)).

## When you commit by hand

A change that touches no sentence, no source and no covered code passes at once. For any other change, somebody has to judge the lines or the words. If your agent wrote the change, it has done that, and the verdicts are in `.whycheck/verdicts`.

If you wrote the change yourself, the commit may be refused with `questions wait`. Ask your agent to run `whycheck check`. It has the questions answered, and then your commit passes.

## The job in CI

Write `.github/workflows/whycheck.yml`:

```yaml
# A workflow to copy into .github/workflows/whycheck.yml. The version of Whycheck is pinned, so that a new one cannot change what passes.
name: whycheck
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - name: Is the product what was agreed?
        env:
          BASE: ${{ github.event_name == 'pull_request' && format('origin/{0}', github.base_ref) || github.event.before }}
        run: npx --yes whycheck@0.2.0 check --base "$BASE"
```

If your functions need packages, add a step that installs them before the check. Whycheck runs the functions of your product, so it needs what they import.

For another CI service, three things matter:

- Node 24 and git;
- the whole history. In a shallow clone the check stops and asks for it;
- the base: `whycheck check --base <the branch or commit the change goes to>`.

## What CI can and cannot judge

CI reads the committed [verdicts](concepts.md#verdict) and runs all examples itself. It asks nobody. It exits with:

| Exit | Meaning |
|---|---|
| 0 | all of the change is as agreed |
| 1 | something is not as agreed |
| 2 | somebody has to judge something first, or the check could not run |

With exit 2 and `questions wait`, run `whycheck check` with your agent on the branch, and commit `.whycheck/verdicts`.

## Two branches with verdicts

`whycheck init` writes `.whycheck/.gitattributes` with the line `verdicts merge=union`, so git keeps the verdicts of both branches in a merge. If your graph is older than that file, write the line yourself.

A merge can still bring two sentences together that clash. Each branch was judged without the other. Run `whycheck check` after the merge, or let CI do it for the pull request.

## Going around it

`git commit --no-verify` skips each hook of git, this one too. CI is what holds then. Make the job a required check of your main branch, or a red one stops nobody.

Next: [The commands](commands.md)
