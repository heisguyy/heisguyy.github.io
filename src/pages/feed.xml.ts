import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { essays, essayUrl, fullTitle } from '../lib/essays';

export const GET = async ({ site }: APIContext) => rss({
  title: 'Oluwatosin Olajide',
  description: 'Essays by Oluwatosin Olajide.',
  site: site!,
  items: (await essays()).map((e) => ({ title: fullTitle(e), description: e.data.summary, pubDate: e.data.date, link: essayUrl(e) })),
});
