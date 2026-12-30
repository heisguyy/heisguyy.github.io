import { readFileSync } from 'node:fs';
import { unified } from '@astrojs/markdown-remark';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { describe, expect, it } from 'vitest';
import remarkEssay, { tint } from '../../src/lib/remark-essay.mjs';
import { START, jumps, tour } from '../../src/lib/knight';
import { contrast, hex, isDark } from '../../src/lib/tone';
import { wav } from '../../src/lib/wav';

const read = async (md: string, frontmatter = {}) => {
  const processor = await unified({ remarkPlugins: [remarkMath, remarkEssay], rehypePlugins: [rehypeKatex], smartypants: false }).createRenderer({ syntaxHighlight: false } as any);
  const { code, metadata } = await processor.render(md, { frontmatter } as any);
  return { html: code, front: metadata.frontmatter as any };
};

describe('essay Markdown', () => {
  it('marks passages, even around other formatting', async () => {
    const { html } = await read('A ==score for **wrong** `x`=={loss} here, and a == b.');
    expect(html).toContain('<mark data-m="loss">score for <strong>wrong</strong> <code>x</code></mark> here, and a == b.');
  });
  it('files parrot lines under their section and keeps them out of the page', async () => {
    const { html, front } = await read('```parrot\nparrot: Hello!\n```\n\n==so=={x}\n\n## Big idea\n\n```parrot\nyou: Why?\nparrot: Because. {x}\n```');
    expect(front.talk).toEqual({ start: [['par', 'Hello!', null]], 'big-idea': [['you', 'Why?', null], ['par', 'Because.', 'x']] });
    expect(html).not.toContain('Because');
  });
  it('stops the build when a parrot line points at a missing passage', async () => {
    await expect(read('```parrot\nparrot: Look. {nowhere}\n```')).rejects.toThrow(/nowhere/);
  });
  it('adds labelled blocks to the contents, and slots figures', async () => {
    const { html, front } = await read('## One\n\n<!-- contents: Try it -->\n```figure\npenalty\n```');
    expect(front.heads).toEqual([{ id: 'one', t: 'One', main: true }, { id: 'try-it', t: 'Try it', main: false }]);
    expect(html).toContain('<div id="try-it" data-toc="Try it"');
    expect(html).toContain('<div data-figure="penalty">');
  });
  it('tints symbols without touching commands or longer names', () => {
    expect(tint('\\sum_{k} k + kk', 'k=gray')).toBe('\\sum_{{\\colorbox{#c9c9c9}{$\\textcolor{#111111}{k}$}}} {\\colorbox{#c9c9c9}{$\\textcolor{#111111}{k}$}} + kk');
  });
  it('renders the real essay with every equation intact', async () => {
    const src = readFileSync('src/content/essays/demystifying-loss-functions.md', 'utf8').replace(/^---[\s\S]*?---\n/, '');
    const { html, front } = await read(src, { colors: 'N=white, k=gray, t_{i,j}=blue, P_{i,j}=black' });
    expect(html).not.toContain('katex-error');
    expect(html).not.toMatch(/==|```|\$\$/);
    expect(html).toContain('background-color:#3f6db3');
    expect(Object.keys(front.talk)).toEqual(['start', 'maximum-likelihood', 'cross-entropy']);
    const voices = JSON.parse(readFileSync('public/media/voices.json', 'utf8'));
    for (const [, line] of Object.values(front.talk).flat() as string[][]) expect(voices, line).toHaveProperty([line]);
  });
});

it('finishes the knight’s tour with legal moves from the start', () => {
  const path = tour(START)!;
  expect(new Set(path).size).toBe(36);
  path.slice(1).forEach((p, i) => expect(jumps(path[i])).toContain(p));
});

it('writes a valid stereo WAV', () => {
  const v = new DataView(wav(new Float32Array([1, 0]), new Float32Array([0, -2]), 24000));
  expect(v.byteLength).toBe(52);
  expect([v.getUint16(22, true), v.getUint32(24, true), v.getUint32(40, true)]).toEqual([2, 24000, 8]);
  expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(50, true)]).toEqual([32767, 0, -32767]);
});

it('knows light from dark', () => {
  expect([isDark(24), isDark(233), hex(233)]).toEqual([true, false, '#e9e9e9']);
  expect(contrast(0, 255)).toBeCloseTo(21);
});
