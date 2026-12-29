# Architecture

For whoever changes the code. What a user meets is drawn in [commands.md](commands.md), and why, in the graph, `.whycheck/graph/`. The law, `.lawcheck/law.yaml`, holds this page's structure.

Whycheck is TypeScript that Node 24 runs without a build. Types are erased and never compiled, so there are no enums and no parameter properties. Its packages are `yaml` for its files, and `@chrisdudek/runes` with `web-tree-sitter` for the names that a file declares and uses.

## The shape

What Whycheck decides stands inside, in `core`, and knows only data. Everything outside it stands behind a port, so a test runs a whole command with nothing real behind it.

| Type | Holds |
|---|---|
| `source` | All code of the program. A file outside the folders below may use nothing. |
| `program` | `src/cli.ts`: reads the arguments and the environment, opens the adapters, runs one command, prints, exits. |
| `command` | One file for each command. It calls steps, and returns a text and an exit code. A command does not use another; what two need is a step. |
| `step` | One thing that needs the outside, done through ports: find the change, compare the areas, read the words, read the lines. |
| `port` | The shape of one thing outside: files, git, models, product runs, names in code, the clock. It declares and does nothing. |
| `core` | Decisions from data alone: the graph, the places, the checks, the prompts, the verdicts, the settings, the texts of the output. |
| `adapter` | One folder for each port, and the only door to the thing. |
| `runner` | The separate process that runs calls of the product and prints their results. |
| `hook` | `plugin/hooks/`: takes the message from the harness, starts the program, hands back its output. |
| `hook-list` | `plugin/hooks/*.json`, `plugin/hooks.json`: which hook each harness starts, and when; `hooks/hooks.json` is for Claude Code, and `hooks.json` beside it, at the top of the plugin, for Antigravity, which reads no other. |
| `skill` | What the plugin tells the agent. |
| `test` | Tests, beside a double of every port. |
| `page` | `site/`: the page on the web, its words, its look, and the scripts and tests that build and check it. It uses nothing of the program. |
| `script` | `scripts/`: what whoever works on Whycheck runs by hand, and the gate that the release workflow runs, each with its test. |
| `command-page` | [commands.md](commands.md): the drawing of what the user meets, for whoever builds Whycheck. |
| `docs-page` | `docs/`: the docs for the user, with `docs/topics.json`, the list of its pages. The command `docs` prints them. |
| `law-document` | This page and the law, which name the same things. |

### Inside core

`graph/` reads and links sentences, and reads the list of words. `checks/` has one file for each kind of fault. `places/` tells which names a sentence leads to. `prompts/` writes every question to a model and reads its answer. `sieve/` holds the question to the decision model. `verdicts/`, `settings/`, `report/`, `examples/`.

### The ports

| Port | Real side |
|---|---|
| files | the disk below the root; with `--scope` the folder of the graph lies elsewhere, and `realPaths` is the one place that knows |
| git | the base, the changed files, a copy of the base in `.whycheck/.local/base/` |
| models | files in `.whycheck/.local/ask/`: a question is written there, and a helper of the agent writes the answer beside it. Nothing here asks a language model |
| product | the runner for JavaScript and TypeScript, else the command from `config.yaml` |
| names | Runes |
| sieve | the services of decision models, each one entry of a table |
| clock | the date of a new source |

A command does not wait for an answer. It asks everything it can at once, gets null where no answer is, and ends; `with-questions.ts` lists what waits. Run again, it takes the same way with the answers in place, so a command has to ask the same question in the same words each time, and may write its result only when nothing it depends on is missing.

A product's code runs in a process of its own with a limit of time, under Node's permission model: it reads the root, writes nothing and starts nothing. A command from `config.yaml` gets one JSON call on each line of its input, `{"at","args"}`, and prints one result on each line, `{"gives"}` or `{"throws"}`.

### check and review

`check` has to be quick enough to stand before every commit, so a program does all it can, every question of a run is asked at once, and a question holds many things of one kind. What needs a question for each file belongs to `review`. Before a check asks something new, a trial has to show what it finds that the rest does not.

What makes a pass hold in CI, where nobody answers, is the verdict for what was compared: for an area it is the hash of its sentences and of every result the code gave, so another behaviour of the code needs a new comparison.

### Two rules for prompts

The graph stands first and is always written the same, so that the provider's cache holds. Words from a source stand inside a fence that `core/prompts/fence.ts` makes, with a mark the words do not contain, and every prompt says that a fenced text is data.

## The rules

| Rule | Why |
|---|---|
| `outside-through-adapters` | A module of Node or a package imported elsewhere is a second door to the outside, and a test of a command would then touch the real disk or pay for a model. `core` may import `yaml`, which only turns text into data. |
| `inside-is-pure` | The same graph and code must give the same answer on every machine and at every hour, so `core`, `port`, `step` and `command` take the clock, chance and the environment as arguments. |
| `models-are-settings` | The settings say which decision model is asked, and a name in the middle of the code would pass them by. Other models have no name here at all: a question says whether a strong or a small one may answer. |
| `catches-say-why` | A dropped failure of a model or of a run would read as a pass. |
| `functions-stay-small` | A place is what a sentence leads to. A function of more than 60 lines, 15 paths, 3 levels or 4 parameters is the place of too many. |
| `files-stay-small` | A file past 400 lines holds more than one job. |
| `no-import-cycles` | Modules that import each other's values load in an order nobody chose. |
| `document-names-the-law` | Whoever builds reads this page, and a type or rule missing here is one they do not know. |

What the law cannot see: that a command's output is the drawing. The tests hold the parts of each output that an agent acts on; comparing every drawing in `commands.md` with the program is not built yet.

## Tests

`npm test` runs `tests/` with Node's own runner, with doubles for every port, and calls no model. It also runs the tests of the scripts, in `scripts/`. It also runs `site/tests/`, which builds the page with stand-ins for the fonts and opens no browser.

## The plugin

Whycheck comes in two parts. The package `whycheck` on npm is the program: `npm run build` turns `src/` into `dist/`, because Node runs no TypeScript below `node_modules`. The plugin in `plugin/` holds the hooks and the skill, and starts the `whycheck` it finds on `PATH`. CI and the gate before a commit use the same command: [ci.yml](ci.yml) is a workflow to copy.

## A release

A pushed tag `vX.Y.Z` starts `.github/workflows/release.yml`. It runs the jobs of `ci.yml` on Linux, macOS and Windows. Then `scripts/release.ts` stops unless the tag is `v` and the version in `package.json`, the commit is on `origin/main` and `CHANGELOG.md` has a part for the version, and the package is packed once. A job that has no checkout publishes that package to npm by trusted publishing, and passes by a version that npm holds already. The last job makes the GitHub release, with that part of the changelog as its notes.

The page and its docs are deployed by hand after it, because a release made with the workflow's own token does not start `landing.yml`: `gh workflow run landing.yml --ref vX.Y.Z -f production=true`.

## The docs

`docs/` holds the docs of the user, in Markdown. They are one text: a person on the web and an agent in the terminal read the same files, so nothing in them is written for one of the two. `docs/topics.json` lists the pages, each with its title and section. The package carries the folder, and `whycheck docs <topic>` prints a page as it is. Only a link to another page is written as `(whycheck docs <topic>)`, because a terminal follows no link.

A page has at most 30,000 characters. One that grows past that is divided. `docs/changelog.md` is `CHANGELOG.md` with one line at its end, and the command leaves out its oldest releases when it is too long. The tests hold all of this, and run the page `quick-start` as it stands: every command in it has to print what the page shows.

A page says what this version does. How Whycheck is made stands here and not there, and the drawings in `commands.md` are for whoever builds it.

## The page on the web

chrisdudek.com is the hub of the tools, a site with a repository of its own. The page of Whycheck is made for `https://chrisdudek.com/toolbox/whycheck`, beside `/toolbox/lawcheck`, and its documentation for `/toolbox/whycheck/docs` and `/toolbox/whycheck/docs/<topic>`.

- Its source lives here, in `site/`, so that it changes with a release and says what the program does. The build takes every fact, the example and the limits from the [README](../README.md) and stops when a sentence it needs is gone. [site/landing/README.md](../site/landing/README.md) says how to change it.
- The documentation is made by VitePress from the files of `docs/`, which `whycheck docs` prints, so the web and the terminal have one text. It is built after the page, into the same folder, and has the look of Lawcheck's documentation. `site/` holds a title, a description and the links between the pages, and no text of a page.
- Both are built for that path, with every file they ask for below it, and `.github/workflows/landing.yml` deploys them to a project of its own on Vercel, as [A release](#a-release) says.
- chrisdudek.com serves the path from that project by a rewrite, so the reader stays there. The list of tools on its home page, the rewrite and its `robots.txt` change there. The sitemap of everything below the path is built here, with the documentation in it.
- The look is the one that chrisdudek.com and Lawcheck share: the colors of `brand/tokens.json` in Lawcheck, Archivo, Inter and JetBrains Mono. The page is light only. The documentation is light until a reader turns its switch.
- Its tests lie in `site/tests/` and run with `npm test`, because the tests of the program may use nothing outside it.
