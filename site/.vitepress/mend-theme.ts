import type { Plugin } from 'vite';

interface Patch {
  file: RegExp;
  from: RegExp;
  to: string;
}

const PATCHES: Patch[] = [
  // chrisdudek.com serves the first page without a slash at its end and redirects the address with one, so no link and no step of the history has it.
  {
    file: /[\\/]client[\\/]app[\\/]utils\.js$/,
    from: /: joinPath\(siteDataRef\.value\.base, path\);/,
    to: ": joinPath(siteDataRef.value.base, path).replace(/\\/(?=#|$)/, '');",
  },
  {
    file: /[\\/]client[\\/]app[\\/]router\.js$/,
    from: /return url\.pathname \+ url\.search \+ url\.hash;/,
    to: "return url.pathname.replace(/\\/$/, '') + url.search + url.hash;",
  },
  {
    file: /[\\/]client[\\/]app[\\/]router\.js$/,
    from: /(let actualPathname = [\s\S]*?'\$1'\));/,
    to: "$1; actualPathname = actualPathname.replace(/\\/$/, '');",
  },
  { file: /[\\/]VPLocalSearchBox\.vue$/, from: /:href="p\.id"/, to: `:href="p.id.replace(/\\/(?=#|$)/, '')"` },
  // The theme sets each sidebar group's name in an h2, and the sidebar comes before the page in the document, so the first heading of a page would be the group's name and not its h1.
  {
    file: /[\\/]VPSidebarItem\.vue$/,
    from: /const textTag = computed\(\(\) => \{[\s\S]*?\n\}\)\n/,
    to: "const textTag = computed(() => 'p')\n",
  },
  // The list "On this page" is filled in the browser only, so its words are missing from the HTML that a reader without scripts gets; it starts from the h2 of the page instead.
  {
    file: /[\\/]VPDocAsideOutline\.vue$/,
    from: /const \{ frontmatter, theme \} = useData\(\)\n\nconst headers = shallowRef<MenuItem\[\]>\(\[\]\)\n/,
    to: "const { frontmatter, page, theme } = useData()\n\nconst headers = shallowRef<MenuItem[]>(page.value.headers.filter((h) => h.level === 2).map(({ title, link }) => ({ title, link, level: 2 })) as MenuItem[])\n",
  },
  // The bar learns that the page has a menu only when the script runs, and its parts would move then.
  {
    file: /[\\/]VPNavBar\.vue$/,
    from: /const classes = ref<Record<string, boolean>>\(\{\}\)\n/,
    to: "const classes = ref<Record<string, boolean>>({ 'has-sidebar': hasSidebar.value })\n",
  },
  // The menu of a phone hands the focus to its frame, which Safari does not let take it. The list inside the frame can.
  {
    file: /[\\/]VPSidebar\.vue$/,
    from: /( {4}:class="\{ open \}"\n) {4}ref="navEl"\n([\s\S]*?<nav\n)/,
    to: '$1$2      ref="navEl"\n',
  },
  // The theme's <main> holds the text alone, and here the title of the page stands in the band above the text, so <main> takes in the band.
  { file: /[\\/]VPDoc\.vue$/, from: /<div\n {4}class="VPDoc"/, to: '<main\n    id="main"\n    tabindex="-1"\n    class="VPDoc"' },
  { file: /[\\/]VPDoc\.vue$/, from: /<main class="main">([\s\S]*?)<\/main>/, to: '<div class="main">$1</div>' },
  { file: /[\\/]VPDoc\.vue$/, from: /(<slot name="doc-bottom" \/>\n) {2}<\/div>/, to: '$1  </main>' },
  // The site bar of chrisdudek.com is the banner of the page and holds the link that skips the bars, so the bar of the theme is no second banner and brings no second link. Like the bar of the tool on the page, it is one navigation with the name in it.
  { file: /[\\/]VPNav\.vue$/, from: /<header (v-if="hasNavbar" class="VPNav">[\s\S]*?)<\/header>/, to: '<nav aria-label="Whycheck" $1</nav>' },
  { file: /[\\/]VPSkipLink\.vue$/, from: / {2}<a\n[\s\S]*?<\/a>\n/, to: '' },
  {
    file: /[\\/]VPNavBarMenu\.vue$/,
    from: /<nav\n( {4}v-if="theme\.nav"\n) {4}aria-labelledby="main-nav-aria-label"\n([\s\S]*?) {4}<span id="main-nav-aria-label"[\s\S]*?<\/span>\n([\s\S]*?)<\/nav>/,
    to: '<div\n$1$2$3</div>',
  },
  // The theme only colors the link of the place a reader is in. "Docs" is that page on the first one, and the part it belongs to on the others.
  {
    file: /[\\/]VPNavBarMenuLink\.vue$/,
    from: / {4}tabindex="0"\n/,
    to: `    :aria-current="item.link !== '/' ? undefined : page.relativePath === 'index.md' ? 'page' : 'true'"\n`,
  },
  // The search box calls itself a button with a list of options inside, and each option holds a link. A screen reader then finds no link and no field in it.
  {
    file: /[\\/]VPLocalSearchBox\.vue$/,
    from: /role="button"\n\s+:aria-owns="[^"]*"\n\s+aria-expanded="true"\n\s+aria-haspopup="listbox"\n/,
    to: 'role="dialog"\n      aria-modal="true"\n',
  },
  {
    file: /[\\/]VPLocalSearchBox\.vue$/,
    from: /aria-autocomplete="both"\n/,
    to: 'role="combobox"\n            aria-autocomplete="list"\n            :aria-expanded="results?.length ? \'true\' : \'false\'"\n',
  },
  {
    file: /[\\/]VPLocalSearchBox\.vue$/,
    from: /:id="'localsearch-item-' \+ index"\n\s+:aria-selected="[^"]*"\n\s+role="option"\n/,
    to: 'role="presentation"\n',
  },
  {
    file: /[\\/]VPLocalSearchBox\.vue$/,
    from: /:aria-label="\[\.\.\.p\.titles[^"]*"\n/,
    to: ':id="\'localsearch-item-\' + index"\n              :aria-selected="selectedIndex === index ? \'true\' : \'false\'"\n              role="option"\n',
  },
  // The box takes the focus before its trap notes who had it, so the trap gives it back to a field that is gone, and a reader with a keyboard starts at the top again.
  {
    file: /[\\/]VPLocalSearchBox\.vue$/,
    from: /const vitePressData = useData\(\)\n/,
    to: `const vitePressData = useData()
const opener = document.activeElement as HTMLElement | null
onBeforeUnmount(() => setTimeout(() => {
  if (document.activeElement === document.body) opener?.focus({ preventScroll: true })
}))
`,
  },
  { file: /[\\/]VPLocalSearchBox\.vue$/, from: /<kbd :aria-label=/g, to: '<kbd role="img" :aria-label=' },
  {
    file: /[\\/]VPLocalNavOutlineDropdown\.vue$/,
    from: /<div v-if="open" ref="items" class="items"/,
    to: '<div v-if="open" ref="items" class="items" role="navigation" :aria-label="resolveTitle(theme)"',
  },
];

// VitePress gives no setting for any of these. An update that changes the lines read here stops the build.
export function mendTheme(): Plugin {
  return {
    name: 'whycheck-mend-theme',
    enforce: 'pre',
    transform(code, id) {
      const patches = PATCHES.filter((patch) => patch.file.test(id));
      if (patches.length === 0) return;
      return patches.reduce((text, { from, to }) => {
        if (!from.test(text)) throw new Error(`docs site: ${id} no longer reads the way site/.vitepress/mend-theme.ts expects`);
        return text.replace(from, to);
      }, code);
    },
  };
}
