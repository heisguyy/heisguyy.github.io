import GithubSlugger from 'github-slugger';
import { toString } from 'mdast-util-to-string';

// What essays can do beyond ordinary Markdown:
//   ==words=={id}                a passage the parrot can light up
//   <!-- contents: Title -->     adds the next block to the contents list
//   ```figure                    a named interactive figure from src/figures
//   ```parrot                    what the parrot and reader say in this section
//   colors: N=white, k=gray      (frontmatter) tints for symbols in equations
const TINTS = { white: ['#ffffff', '#111111'], gray: ['#c9c9c9', '#111111'], blue: ['#3f6db3', '#ffffff'], black: ['#111111', '#ffffff'] };
const LINE = /^\s*(you|parrot):\s*(.*?)\s*(?:\{([\w-]+)\})?\s*$/;

const box = (hName, hProperties, children = []) => ({ type: 'essayBox', data: { hName, hProperties }, children });

export function tint(tex, colors = '') {
  const held = [];
  const tints = colors.split(/,\s+/).map((p) => p.split('=')).filter(([, c]) => TINTS[c]).sort((a, b) => b[0].length - a[0].length);
  for (const [symbol, c] of tints) {
    const safe = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    tex = tex.replace(new RegExp('(?<![\\\\A-Za-z])' + safe + '(?![A-Za-z])', 'g'), () => {
      held.push(`\\colorbox{${TINTS[c][0]}}{$\\textcolor{${TINTS[c][1]}}{${symbol}}$}`);
      return `\u0001${held.length - 1}\u0002`;
    });
  }
  return tex.replace(/\u0001(\d+)\u0002/g, (_, n) => `{${held[n]}}`);
}

function marks(parent) {
  const out = [];
  let open = null;
  const put = (node) => (open ? open.children : out).push(node);
  for (const node of parent.children) {
    if (node.type !== 'text') { put(node); continue; }
    let rest = node.value;
    for (;;) {
      const m = open ? rest.match(/==\{([\w-]+)\}/) : rest.match(/==(?=\S)/);
      if (!m) break;
      if (m.index) put({ type: 'text', value: rest.slice(0, m.index) });
      rest = rest.slice(m.index + m[0].length);
      if (open) { open.data.hProperties['data-m'] = m[1]; out.push(open); open = null; } else open = box('mark', {});
    }
    if (rest) put({ type: 'text', value: rest });
  }
  // "==" that never closes is just text
  if (open) out.push({ type: 'text', value: '==' }, ...open.children);
  parent.children = out;
}

export default function remarkEssay() {
  return (tree, file) => {
    const front = file.data.astro?.frontmatter ?? {}, slugs = new GithubSlugger(), talk = {}, heads = [], out = [];
    let section = 'start', label = '';

    const walk = (node) => {
      if ((node.type === 'math' || node.type === 'inlineMath') && front.colors) {
        node.value = tint(node.value, front.colors);
        const hold = (h) => h.forEach((c) => { if (c.type === 'text') c.value = node.value; else if (c.children) hold(c.children); });
        hold(node.data?.hChildren ?? []);
      }
      if (node.type === 'link' && /^https?:/i.test(node.url)) node.data = { ...node.data, hProperties: { target: '_blank', rel: 'noopener' } };
      if (!node.children) return;
      node.children.forEach(walk);
      if (node.children.some((c) => c.type === 'text')) marks(node);
    };

    for (let node of tree.children) {
      if (node.type === 'html') {
        const m = node.value.match(/^<!--\s*contents:\s*(.+?)\s*-->/);
        if (m) { label = m[1]; continue; }
        if (/^<!--[\s\S]*-->$/.test(node.value.trim())) continue;
      }
      walk(node);
      if (node.type === 'heading') {
        const id = slugs.slug(toString(node));
        node.depth = Math.max(2, node.depth);
        node.data = { ...node.data, hProperties: { id } };
        if (node.depth === 2) { section = id; heads.push({ id, t: toString(node), main: true }); }
      } else if (node.type === 'code' && node.lang === 'parrot') {
        talk[section] = node.value.split('\n').filter((l) => l.trim()).map((l) => {
          const m = l.match(LINE);
          if (!m) file.fail(`Parrot lines start with "you:" or "parrot:", but this one does not: ${l}`, node);
          return [m[1] === 'you' ? 'you' : 'par', m[2], m[3] ?? null];
        });
        continue;
      } else if (node.type === 'code' && node.lang === 'figure') {
        node = box('div', { 'data-figure': node.value.trim() });
      } else if (node.type === 'paragraph' && node.children.length === 1 && node.children[0].type === 'image') {
        const { url, alt, title } = node.children[0], still = title?.match(/^still:\s*(\S+)/);
        const img = box('img', { src: url, alt: alt ?? '' });
        node = box('figure', {}, still
          ? [box('picture', {}, [box('source', { media: '(prefers-reduced-motion: reduce)', srcset: still[1] }), img])]
          : title ? [img, box('figcaption', {}, [{ type: 'text', value: title }])] : [img]);
      } else if (node.type === 'table') node = box('div', { style: 'overflow-x:auto' }, [node]);
      if (label) {
        const id = slugs.slug(label);
        heads.push({ id, t: label, main: false });
        node = box('div', { id, 'data-toc': label, style: 'scroll-margin-top:130px' }, [node]);
        label = '';
      }
      out.push(node);
    }
    tree.children = out;
    const ids = new Set();
    (function find(n) { const id = n.data?.hProperties?.['data-m']; if (id) ids.add(id); n.children?.forEach(find); })(tree);
    Object.values(talk).flat().forEach(([, line, id]) => { if (id && !ids.has(id)) file.fail(`The parrot line "${line}" lights up {${id}}, but no ==passage=={${id}} exists.`); });
    front.talk = talk;
    front.heads = heads;
    front.minutes = Math.max(1, Math.round(toString(tree).trim().split(/\s+/).length / 220));
  };
}
