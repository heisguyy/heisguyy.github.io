import { useEffect, useRef, useState } from 'preact/hooks';
import { N, START, jumps, tour } from '../lib/knight';
import { contrast, hex } from '../lib/tone';

export default function KnightsTour() {
  const [path, setPath] = useState(START), timer = useRef(0);
  const halt = () => clearInterval(timer.current);
  useEffect(() => halt, []);
  const here = path[path.length - 1], open = jumps(here).filter((p) => !path.includes(p));

  const solve = () => {
    halt();
    const mine = path.length === N * N ? null : tour(path), full = mine ?? tour(START);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setPath(full); return; }
    let n = mine ? path.length : 1;
    setPath(full.slice(0, n));
    timer.current = window.setInterval(() => { setPath(full.slice(0, ++n)); if (n >= full.length) halt(); }, 170);
  };
  const v = {
    cells: Array.from({ length: N * N }, (_, p) => {
      const i = path.indexOf(p), can = open.includes(p), g = 255 - Math.round((i / (N * N - 1)) * 255);
      return {
        bg: i >= 0 ? hex(g) : 'var(--panel)', fg: i < 0 ? 'var(--fg)' : contrast(g, 0) >= contrast(g, 255) ? '#000' : '#fff',
        here: p === here, dot: can, off: !can,
        label: 'ABCDEF'[p % N] + (N - Math.floor(p / N)) + (p === here ? ', knight' : i >= 0 ? ', visited' : can ? ', move here' : ''),
        go: () => { halt(); setPath([...path, p]); },
      };
    }),
    count: String(path.length).padStart(2, '0') + '/36',
    status: path.length === N * N ? 'Every square. Well played.' : open.length ? '' : 'Stuck. Undo and try another way.',
    undo: () => { halt(); if (path.length > 1) setPath(path.slice(0, -1)); },
    reset: () => { halt(); setPath(START); },
    solve,
  };
  return (
<section id="play" style="max-width: 1120px; margin: 0 auto; padding: 0 clamp(20px, 4.5vw, 64px) clamp(104px, 13vw, 192px); display: flex; flex-wrap: wrap; align-items: center; gap: 48px 24px">
<div style="flex: 5 1 340px; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 24px">
<h2 style="margin: 0; font-weight: 500; font-size: clamp(25px, 2.2vw, 32px); line-height: 1.1; letter-spacing: -0.03em">Off the clock, <br /><span style="color: var(--mute)">I play chess, table tennis and I love listening to&nbsp;music.</span></h2>
<p style="margin: 0; max-width: 420px; color: var(--soft)">Take the knight for a walk. Land on every square once, and the board runs from white to black.</p>
<p aria-live="polite" style="margin: 0; display: flex; align-items: baseline; gap: 16px"><span style="font-family: Doto, monospace; font-weight: 900; font-size: 48px; line-height: 1">{v.count}</span><span style="color: var(--soft)">{v.status}</span></p>
<div class="fit" style="display: flex; flex-wrap: wrap; gap: 12px">
<button type="button" onClick={v.undo} style="height: 44px; padding: 0 20px; border-radius: 24px; border: 0; background: var(--fg); color: var(--bg); font-weight: 500">Undo</button>
<button type="button" onClick={v.reset} style="height: 44px; padding: 0 20px; border-radius: 24px; border: 1px solid var(--mute); background: transparent; color: var(--fg); font-weight: 500">Start over</button>
<button type="button" class="more" onClick={v.solve} style="display: inline-flex; align-items: center; gap: 12px; box-sizing: border-box; height: 44px; padding: 0 19px; border: 1px solid var(--mute); border-radius: 24px; background: transparent; color: var(--fg); font-weight: 500; font-size: 16px; line-height: 1; text-decoration: none; white-space: nowrap">Show me how<svg class="arr" aria-hidden="true" viewBox="0 0 20 20" style="width: 16px; height: 16px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h13M11 5l5 5-5 5" /></svg></button>
</div>
</div>
<div style="flex: 7 1 340px; min-width: 0; display: flex; justify-content: flex-end">
<div role="group" aria-label="Six by six board" style="width: 100%; max-width: 420px; margin-left: auto; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px">
{v.cells.map((c) => (<>
<button type="button" aria-label={c.label} disabled={c.off} onClick={c.go} style={`aspect-ratio: 1; padding: 0; border: 0; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); background: ${c.bg}; color: ${c.fg}; display: flex; align-items: center; justify-content: center`}>
{c.here && (<><svg aria-hidden="true" viewBox="0 0 48 48" style="width: 74%; height: 74%"><path d="M13 42h25c1-13-1-25-11-31l-2-6-5 5c-6 3-9 9-13 16-1 3 2 6 5 5l5-3c2 0 4-1 6-2 0 6-9 7-10 16z" fill="currentColor" /><circle cx="20" cy="17" r="1.8" fill={c.bg} /></svg></>)}
{c.dot && (<><span style="width: 24%; height: 24%; border-radius: 50%; background: currentColor" /></>)}
</button>
</>))}
</div>
</div>
</section>

  );
}
