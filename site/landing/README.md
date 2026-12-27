# The page on the web

This folder is the page at `chrisdudek.com/toolbox/whycheck`. It is plain HTML and CSS, with two short scripts, one for the copy buttons and one that [counts the visits](#count-the-visits). It has no framework, and it asks no other host for anything.

The first screen says what the tool does: you decide, your agent undoes it, Whycheck stops it. The rest of the page is for a reader who wants to know more. The page is built the way the page of [Lawcheck](https://github.com/krzysztofdudek/Lawcheck/tree/main/site/landing) is, and has its look.

## Where the page is served

chrisdudek.com is my own site, and its address of this page is the canonical one. This folder is deployed to a project of its own on Vercel, and chrisdudek.com reads the page from there with a rewrite. A rewrite is no redirect, so the reader stays on chrisdudek.com. A deploy of the page changes what that address shows, and chrisdudek.com needs no deploy of its own.

`/` of the project's own address redirects to the page with a 307, the line `permanent` of its rule in `public/vercel.json`. Nothing else redirects.

For that, these things must stay true here:

- The build puts the page at `toolbox/whycheck/index.html`, with its fonts, icons, card, `llms.txt` and `sitemap.xml` under the same folder. The documentation will lie beside it, in `toolbox/whycheck/docs/`.
- Every address that the page and `404.html` load or link starts with `/toolbox/whycheck`, or names a whole other host. The page lives without a slash at its end, because chrisdudek.com redirects an address with one, so a relative address would point at `/toolbox/`.
- One address lies outside on purpose: `/_vercel/insights/script.js`. chrisdudek.com answers it, so a visit there counts in the statistics of that site.
- `vercel.json` sets neither `trailingSlash` nor `cleanUrls`. Either one can send the reader in a circle between the two sites.
- A cache keeps only files under `assets/` for good, because the name of their folder is a hash. The page, `llms.txt` and `sitemap.xml` are asked for every time.
- The page keeps to the Content-Security-Policy of `public/vercel.json`.

The check of the built folder holds all of these. The path stands in `../theme/address.mjs` and in `public/vercel.json`. When it changes, the rewrite on chrisdudek.com has to change in the same release.

## The files

| Path | What it is |
|---|---|
| `index.html`, `404.html`, `llms.txt` | the words. The build fills a place such as `{{version}}` |
| `facts.ts`, `fragments.ts` | take the facts and the example from README.md, CHANGELOG.md and `package.json` |
| `parts.mjs` | draws the pieces made of facts: the example, the commands with their copy buttons, the choice of an agent, the table |
| `head.mjs` | the head of the page and its structured data |
| `words.mjs`, `words.json`, `date.mjs` | the day the words last changed, how the text is set, and the questions |
| `style.css`, `screens.css`, `page.js` | the look, what changes from one screen to another, and the script of the copy buttons. The build puts all three into the page |
| `build.mjs`, `check.mjs`, `check-data.mjs` | build the page and check the built folder |
| `layout/` | says what the page is made of, for the script that looks at every screen |
| `public/` | the card, and the headers and the redirect of the host |

What the documentation can share lies in `site/theme/`: the colors in `tokens.json`, the fonts, the address, the icons, the data about the site and its author, the sitemap, the script of the visits, the marks in what Whycheck prints, and the script that looks at every screen.

The card is `public/og.png`, a picture of what `site/theme/og.mjs` prints, 1200 by 630 pixels. `design/pictures/story.png` and `story-tall.png`, the picture at the top of the repository's README.md on a wide screen and on a phone, are pictures of what `site/theme/story.mjs wide` and `tall` print, taken at 1280 and 800 pixels wide and twice the scale. The icons in `site/theme/icons/` are drawn from `site/theme/icon.svg`.

## Change it

Run the commands in the dev container, at the root of the repository:

```sh
npm --prefix site ci
npm --prefix site run build
npm --prefix site run check
node --test "site/tests/*.test.mjs"
```

The build stops when a place has no fact and when a fact has no place.

After you change a word, write the day into `words.json`:

```sh
node site/landing/date.mjs
```

A change of README.md can change the page too, because the page repeats some of its sentences. The check then fails and names the same command.

The word "forgets" in the headline stands only in `style.css`. Leave it out of `index.html`: a search engine and a screen reader would read "forgets remembers".

## Count the visits

The page counts its visits with Vercel Web Analytics. `../theme/visits.mjs` puts one script into the head of the page and of the 404 page. On chrisdudek.com and the previews on vercel.app it loads `/_vercel/insights/script.js`, which Vercel answers on the same host. On any other host it loads nothing, so a build on a machine asks for no file that is missing. The check runs that script on both kinds of host.

The script of Vercel sends the address of the page, and on the first page the address the reader came from. The `whycheck` program itself sends nothing about its use.

## Look at every screen

I run `layout/layout.mjs` before each deploy of a changed page. It opens the built page and the 404 page on 26 screens, from 320 to 2560 pixels wide, upright and on the side. It does so in Chromium, WebKit and Firefox, with the headers of `vercel.json`. It opens every question and every tab.

It fails on any of these:

- two texts overlap, or a text is cut off or runs out of its field
- the page scrolls sideways
- the browser reports an error, or the page asks another host

It also names these, and fails when more than one screen in ten has one:

- the headline and the three fields do not fit the first screen
- one short word stands alone in the last line of a text
- a field is more than 40 percent empty
- a text is smaller than 14 pixels, or a button smaller than 44

It needs Playwright, which stays out of this repository. Install it in an empty folder and run the script from there:

```sh
npm install playwright
npx playwright install chromium webkit firefox
node <the repository>/site/landing/layout/layout.mjs                  # everything
node <the repository>/site/landing/layout/layout.mjs webkit 820x1180  # one browser and one screen
```

A script misses what is ugly, so I look at the page as well.
