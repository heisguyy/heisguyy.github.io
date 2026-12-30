import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import preact from '@astrojs/preact';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { loadEnv } from 'vite';
import remarkEssay from './src/lib/remark-essay.mjs';

const { PUBLIC_SITE_URL } = loadEnv(process.env.NODE_ENV ?? '', process.cwd(), 'PUBLIC_');
if (!PUBLIC_SITE_URL && process.argv.includes('build')) console.warn('PUBLIC_SITE_URL is not set, so links in the feed and comment threads will use localhost.');

export default defineConfig({
  site: PUBLIC_SITE_URL || 'http://localhost:4321',
  integrations: [preact()],
  markdown: {
    syntaxHighlight: false,
    processor: unified({ remarkPlugins: [remarkMath, remarkEssay], rehypePlugins: [rehypeKatex], smartypants: false }),
  },
  // addresses from the old site. Their .html forms are in public/
  redirects: { '/project': '/projects/', '/blog': '/writing/', '/audio-transcription': '/transcribe/' },
});
