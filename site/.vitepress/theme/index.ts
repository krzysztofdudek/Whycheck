import DefaultTheme from 'vitepress/theme-without-fonts';
import { useData } from 'vitepress';
import { h, onMounted, provide, watch } from 'vue';
import 'virtual:whycheck-brand.css';
import '../../theme/navigation/bars.css';
import '../../theme/headline.css';
import '../../theme/fonts.css';
import '../../theme/frame-docs.css';
import './frame.css';
import './text.css';
import Onward from './Onward.vue';
import Opening from './Opening.vue';

const Wordmark = (): unknown => h('span', { class: 'name' }, 'Whycheck');

// The menu is longer than most screens, and the page a reader is on can stand below its edge.
function showPlace(): void {
  requestAnimationFrame(() => {
    const menu = document.querySelector('.VPSidebar');
    const here = menu?.querySelector('.is-active > .item > .link')?.getBoundingClientRect();
    if (!menu || !here) return;
    const { top, bottom, height } = menu.getBoundingClientRect();
    if (here.top < top || here.bottom > bottom) menu.scrollTop += here.top - top - height / 3;
  });
}

// The fonts of a first visit come after the browser has gone to the place in the address, and the text above that place then changes its height.
async function keepPlace(): Promise<void> {
  if (location.hash === '') return;
  const left = new AbortController();
  for (const kind of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(kind, () => left.abort(), { once: true, passive: true, signal: left.signal });
  await document.fonts.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!left.signal.aborted) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    left.abort();
  }));
}

export default {
  extends: DefaultTheme,
  Layout: {
    setup() {
      const { isDark, page, theme } = useData();
      onMounted(showPlace);
      onMounted(keepPlace);
      watch(() => page.value.relativePath, showPlace, { flush: 'post' });
      // The parts of a page would fade to the other colors at different speeds.
      provide('toggle-appearance', () => {
        const { classList } = document.documentElement;
        classList.add('switching');
        isDark.value = !isDark.value;
        requestAnimationFrame(() => requestAnimationFrame(() => classList.remove('switching')));
      });
      return () => h(DefaultTheme.Layout, null, {
        'nav-bar-title-before': Wordmark,
        'doc-top': () => h(Opening),
        'doc-after': () => h(Onward),
        'layout-bottom': () => h('section', { class: 'foot', 'aria-label': 'About this documentation', innerHTML: theme.value.end }),
      });
    },
  },
};
