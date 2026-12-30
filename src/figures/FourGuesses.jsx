import { useState } from 'preact/hooks';

const KINDS = ['rabbit', 'squirrel', 'rat'], TRUE = [0, 1, 0, 2];
const GUESS = [[0.75, 0.14, 0.11], [0.44, 0.42, 0.14], [0.39, 0.58, 0.03], [0.01, 0.19, 0.8]];
const two = (n) => n.toFixed(2);

export default function FourGuesses() {
  const [guess, setGuess] = useState(GUESS), hits = guess.map((g, i) => g[TRUE[i]]);
  const v = {
    cards: guess.map((g, i) => {
      const best = g.indexOf(Math.max(...g)), t = TRUE[i];
      return {
        name: KINDS[t], rab: t === 0, squ: t === 1, rat: t === 2, says: best === t ? 'Guessed right' : 'Guessed ' + KINDS[best],
        rows: g.map((p, k) => ({
          t: KINDS[k], hit: k === t, miss: k !== t, v: Math.round(p * 100), w: (p * 100).toFixed(1) + '%', p: two(p), c: '#3f6db3',
          label: `Chance of ${KINDS[k]} for picture ${i + 1}, in percent`,
          // the other two animals share whatever is left, in the same proportion as before
          set: (e) => { const now = Number(e.target.value) / 100, rest = 1 - g[t]; setGuess(guess.map((r, j) => (j === i ? g.map((o, n) => (n === t ? now : (o / rest) * (1 - now))) : r))); },
        })),
      };
    }),
    product: { sum: hits.map(two).join(' × '), is: hits.reduce((x, p) => x * p, 1).toFixed(5) },
  };
  return (<figure><div class="p-grid">{v.cards.map((c) => (<><div style="padding: 18px 20px 16px; border-radius: 24px; background: #fff; color: #111"><div style="display: flex; align-items: center; gap: 16px; margin-bottom: 8px">{c.rab && (<><svg aria-hidden="true" viewBox="0 0 64 64" style="width: 76px; height: 76px; filter: saturate(.3)"><path d="M22 34C14 8 20 2 25 4s7 14 6 26zM42 34C50 8 44 2 39 4s-7 14-6 26z" fill="#d9c2ab" /><path d="M24 28c-4-12-1-19 1-18s3 9 3 17zM40 28c4-12 1-19-1-18s-3 9-3 17z" fill="#f3a9a0" /><circle cx="32" cy="42" r="18" fill="#d9c2ab" /><ellipse cx="32" cy="49" rx="9" ry="7" fill="#fff6ea" /><circle cx="25" cy="39" r="2.600" fill="#111" /><circle cx="39" cy="39" r="2.600" fill="#111" /><path d="M29 45h6l-3 3.500z" fill="#d1605c" /></svg></>)}{c.squ && (<><svg aria-hidden="true" viewBox="0 0 64 64" style="width: 76px; height: 76px; filter: saturate(.3)"><path d="M44 58c20-4 20-30 8-42-8-7-18 0-13 8 4 6 0 12-4 16z" fill="#b8531f" /><path d="M13 28l1-15 10 8zM39 28l-1-15-10 8z" fill="#d9713a" /><circle cx="26" cy="38" r="18" fill="#d9713a" /><ellipse cx="26" cy="46" rx="10" ry="8" fill="#fff0dc" /><circle cx="19" cy="35" r="2.600" fill="#111" /><circle cx="33" cy="35" r="2.600" fill="#111" /><ellipse cx="26" cy="42" rx="3" ry="2.200" fill="#5a2310" /></svg></>)}{c.rat && (<><svg aria-hidden="true" viewBox="0 0 64 64" style="width: 76px; height: 76px; filter: saturate(.3)"><circle cx="14" cy="22" r="12" fill="#8d929c" /><circle cx="50" cy="22" r="12" fill="#8d929c" /><circle cx="14" cy="22" r="7" fill="#f3a9a0" /><circle cx="50" cy="22" r="7" fill="#f3a9a0" /><path d="M12 34c0-12 10-17 20-17s20 5 20 17c0 10-12 25-20 25S12 44 12 34z" fill="#a6abb4" /><circle cx="24" cy="34" r="2.600" fill="#111" /><circle cx="40" cy="34" r="2.600" fill="#111" /><ellipse cx="32" cy="56" rx="4" ry="3" fill="#d1605c" /><path d="M22 50L8 47M22 53L9 56M42 50l14-3M42 53l13 3" stroke="#5d626c" stroke-width="1.500" /></svg></>)}<p style="margin: 0; font-size: 17px; line-height: 1.35"><span style="display: block; font-weight: 600">A {c.name}</span><span style="color: #555">{c.says}</span></p></div>
{c.rows.map((r) => (<><div style="display: grid; grid-template-columns: 66px minmax(0, 1fr) 40px; align-items: center; gap: 10px; height: 32px; font-size: 16px; line-height: 1"><span>{r.t}</span>{r.hit && (<><input class="pick" type="range" min="1" max="99" value={r.v} onInput={r.set} aria-label={r.label} style={`--c: ${r.c}; --v: ${r.w}`} /></>)}{r.miss && (<><span style={`display: block; height: 14px; border-radius: 7px; background: linear-gradient(90deg, #9b9b9b ${r.w}, #e4e4e4 ${r.w})`} /></>)}<span style="text-align: right; font-variant-numeric: tabular-nums">{r.p}</span></div></>))}</div></>))}</div>
<div aria-live="polite" style="margin-top: 20px; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 24px"><span style="font-size: 20px; font-variant-numeric: tabular-nums">{v.product.sum}</span><span style="font-family: Doto, monospace; font-weight: 900; font-size: 48px; line-height: 1">{v.product.is}</span></div><figcaption>Drag the blue bars. Each one is the chance given to the right animal, and the number is all four multiplied.</figcaption></figure>);
}
