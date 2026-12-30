import { useState } from 'preact/hooks';

const cx = (p) => p * 600, cy = (p) => 240 - (-Math.log(p) / 4.61) * 225;
const LINE = Array.from({ length: 100 }, (_, i) => (i + 1) / 100).map((p) => cx(p).toFixed(1) + ' ' + cy(p).toFixed(1)).join('L');

export default function Penalty() {
  const [p, setP] = useState(42), q = p / 100;
  const v = {
    curve: {
      v: p, p: q.toFixed(2), loss: Math.abs(Math.log(q)).toFixed(2), w: ((p - 1) / 99) * 100 + '%', set: (e) => setP(Number(e.target.value)),
      x: cx(q), y: cy(q), path: 'M' + LINE, area: 'M' + LINE + 'V240H6z', drop: `M${cx(q)} ${cy(q)}V240`,
    },
  };
  return (<figure><div style="padding: 24px clamp(18px, 3vw, 28px) 20px; border-radius: 28px; background: #fff; color: #111"><div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 32px; font-size: 17px; line-height: 1.3"><p style="margin: 0">Chance given to the right answer<span style="display: block; font-family: Doto, monospace; font-weight: 900; font-size: 44px; line-height: 1.1">{v.curve.p}</span></p><p style="margin: 0">Penalty, <span style="white-space: nowrap">−ln {v.curve.p}</span><span style="display: block; font-family: Doto, monospace; font-weight: 900; font-size: 44px; line-height: 1.1">{v.curve.loss}</span></p></div>
<svg aria-hidden="true" viewBox="0 0 600 250" style="display: block; width: 100%; overflow: visible"><path d="M0 240H600" stroke="#c9c9c9" stroke-width="2" /><path d={v.curve.area} fill="#ededed" /><path d={v.curve.path} fill="none" stroke="#111" stroke-width="6" stroke-linecap="round" /><path d={v.curve.drop} stroke="#111" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" /><circle cx={v.curve.x} cy={v.curve.y} r="12" fill="#3f6db3" stroke="#fff" stroke-width="5" /></svg>
<input class="pick" type="range" min="1" max="100" value={v.curve.v} onInput={v.curve.set} aria-label="Chance given to the right answer, in percent" style={`--c: #111; --v: ${v.curve.w}; margin-top: 10px`} /></div><figcaption>Drag it. A confident right answer costs almost nothing. A confident wrong one costs a lot.</figcaption></figure>);
}
