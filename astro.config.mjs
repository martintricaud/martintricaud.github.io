import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';

export default defineConfig({
  site: 'https://martintricaud.github.io',
  markdown: {
    // Markdown text must render with the characters the author typed: no curly quotes, no dash substitution.
    processor: satteri({ features: { smartPunctuation: false } }),
  },
});
