import { getCollection, type CollectionEntry } from 'astro:content';

type Essay = CollectionEntry<'essays'>;
/** Every essay, newest first. */
export const essays = async () => (await getCollection('essays')).sort((a, b) => +b.data.date - +a.data.date);
export const essayUrl = (e: Essay) => `/blog/${e.id}/`;
export const fullTitle = (e: Essay) => e.data.title + (e.data.subtitle ? ': ' + e.data.subtitle : '');
export const longDate = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
