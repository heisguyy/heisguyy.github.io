import { download, wav } from './wav';

// The scripted calls with the parrot: recorded lines, moving sound bars, and a recording to keep.
// Pages decide what is said and in what order. This class says one line at a time.
export type Who = 'par' | 'you';
export interface Recording { l: string; r: string; len: string; secs: number; at: number }
interface Taped { who: Who; clip: AudioBuffer; at: number; len: number; t0: number; end: number }

const HUE: Record<Who, string> = { par: '#7ba3e6', you: '#f2f2f2' };
const VOICES = '/media/voices.json', RATE = 24000;

let loading: Promise<Record<string, AudioBuffer>> | undefined;
const loadVoices = () => (loading ??= (async () => {
  const clips: Record<string, AudioBuffer> = {};
  try {
    const all: Record<string, string> = await (await fetch(VOICES)).json(), C = new OfflineAudioContext(1, 1, RATE);
    await Promise.all(Object.entries(all).map(async ([text, b64]) => {
      clips[text] = await C.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    }));
  } catch { loading = undefined; /* the browser's own voice, or silent captions, take over */ }
  return clips;
})());

export class Call {
  /** Changes whenever the call stops, so anything still waiting knows to give up. */
  run = 0;
  private clips: Record<string, AudioBuffer> = {};
  private out?: AudioContext;
  private src: AudioBufferSourceNode | null = null;
  private still = window.matchMedia('(prefers-reduced-motion: reduce)');
  private hist: Record<Who, number>[] = [];
  private level: Record<Who, number> = { par: 0, you: 0 };
  private who: Who | null = null;
  private env: { data: Float32Array; t0: number } | null = null;
  private beat = 0;
  private seq = 0;
  private tape: Taped[] = [];
  private pcm: [Float32Array, Float32Array] | null = null;
  private words = 0;
  private pause = 0;
  private replaying = 0;

  constructor() {
    const load = () => { loadVoices().then((c) => { this.clips = c; }); };
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 3000 }); else setTimeout(load, 500);
  }

  /** Call this straight from a click: browsers only allow sound that starts with one. */
  async start(): Promise<number> {
    this.stop();
    this.hist = []; this.tape = [];
    const run = this.run;
    try { this.audio(); } catch { /* no sound here, captions still run */ }
    await Promise.race([loadVoices().then((c) => { this.clips = c; }), new Promise((ok) => setTimeout(ok, 2500))]);
    return run;
  }

  /** Waits, then runs `then` unless the call has stopped or moved on. */
  after(ms: number, then: () => void) {
    const run = this.run;
    clearTimeout(this.pause);
    this.pause = window.setTimeout(() => { if (run === this.run) then(); }, ms);
  }

  stop() {
    this.run++; this.who = null; this.env = null;
    clearInterval(this.words); clearInterval(this.replaying); clearTimeout(this.pause);
    this.quiet();
    try { window.speechSynthesis.cancel(); } catch { /* not supported */ }
  }

  /** Says one line. onWord gets how many words have been said so far. */
  say(who: Who, text: string, onWord: (n: number) => void, onEnd: () => void) {
    const run = this.run, bits = text.split(' '), n = bits.length;
    const word = (w: number) => { if (run === this.run) { onWord(w); this.hit((bits[w - 1] || '').length); } };
    let w = 1, done = false, began = false, mute = false;
    const end = () => { if (done || run !== this.run) return; done = true; clearInterval(this.words); word(n); this.who = null; onEnd(); };
    const count = (finish: boolean) => {
      clearInterval(this.words);
      this.words = window.setInterval(() => { if (w < n) word(++w); else if (finish) end(); }, who === 'you' ? 260 : 310);
    };
    const silent = () => { if (!mute && !done && run === this.run) { mute = true; count(true); } };
    this.who = who;
    word(1);
    if (this.playClip(text, who, word, end)) return;
    if (who === 'you') { silent(); return; }
    try {
      const synth = window.speechSynthesis, u = new SpeechSynthesisUtterance(text), v = synth.getVoices();
      u.voice = v.find((x) => /en.NG/i.test(x.lang)) || v.find((x) => /^en/i.test(x.lang)) || null;
      u.lang = 'en'; u.pitch = 1.5; u.rate = 1;
      u.onstart = () => { began = true; if (!mute) count(false); };
      u.onboundary = (e) => { if (mute) return; w = Math.max(w, text.slice(0, e.charIndex + 1).split(' ').length); word(w); };
      u.onend = () => { if (!mute) end(); };
      u.onerror = silent;
      synth.speak(u);
      setTimeout(() => { if (!began) { silent(); if (run === this.run && mute) synth.cancel(); } }, 1200);
    } catch { silent(); }
  }

  /** Plays a single recorded word outside a call. Returns its length in ms, or 0 without a recording. */
  greet(text: string): number {
    const clip = this.clips[text];
    if (!clip) return 0;
    try { this.play(clip); return clip.duration * 1000; } catch { return 0; }
  }

  audio(): AudioContext {
    this.out ??= new AudioContext();
    this.out.resume();
    return this.out;
  }

  /** Turns the call into a recording: parrot on the left channel, visitor on the right. */
  finish(): Recording | null {
    const tape = this.tape, last = tape[tape.length - 1];
    if (!last) return null;
    last.len = Math.min(last.len, Math.max(0.05, (performance.now() - last.t0) / 1000));
    const size = Math.ceil((last.at + last.len + 0.2) * RATE), L = new Float32Array(size), R = new Float32Array(size);
    tape.forEach((x) => { const from = Math.round(x.at * RATE); (x.who === 'par' ? L : R).set(x.clip.getChannelData(0).subarray(0, Math.min(Math.floor(x.len * RATE), size - from)), from); });
    this.pcm = [L, R]; this.tape = [];
    const draw = (d: Float32Array) => {
      let p = '';
      for (let i = 0; i < 88; i++) {
        let top = 0;
        for (let k = Math.floor((i / 88) * size); k < ((i + 1) / 88) * size; k += 6) top = Math.max(top, Math.abs(d[k] || 0));
        const h = Math.max(0.6, Math.min(18, top * 26));
        p += `M${i * 5 + 2.5} ${(20 - h).toFixed(1)}V${(20 + h).toFixed(1)}`;
      }
      return p;
    };
    const sec = Math.max(1, Math.round(size / RATE));
    return { l: draw(L), r: draw(R), len: Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), secs: size / RATE, at: -1 };
  }

  /** Plays the recording back. onAt gets progress from 0 to 1, then -1 when it stops. */
  replay(secs: number, onAt: (at: number) => void) {
    if (!this.pcm) return;
    const [L, R] = this.pcm, b = this.audio().createBuffer(2, L.length, RATE);
    b.copyToChannel(L as Float32Array<ArrayBuffer>, 0); b.copyToChannel(R as Float32Array<ArrayBuffer>, 1);
    this.play(b);
    const t0 = performance.now();
    clearInterval(this.replaying);
    this.replaying = window.setInterval(() => { const at = (performance.now() - t0) / 1000 / secs; if (at >= 1) { this.stopReplay(); onAt(-1); } else onAt(at); }, 80);
    onAt(0);
  }
  stopReplay() { clearInterval(this.replaying); this.quiet(); }
  save() { if (this.pcm) download(wav(...this.pcm, RATE), 'audio/wav', 'call-with-the-parrot.wav'); }
  close() { this.stop(); this.out?.close(); }

  /** Draws one frame of sound bars on each canvas. They travel left, away from whoever is talking. */
  draw(canvases: [HTMLCanvasElement | null | undefined, Who[], number][]) {
    const now = performance.now(), step = 50;
    if (!this.still.matches) {
      if (!this.beat || now - this.beat > 400) this.beat = now;
      while (now - this.beat >= step) { this.push(); this.beat += step; }
    }
    const f = this.still.matches ? 0 : (now - this.beat) / step;
    canvases.forEach(([c, keys, gap]) => { if (c && c.clientWidth) this.bars(c, keys, gap, f); });
  }

  private playClip(text: string, who: Who, onWord: (n: number) => void, onEnd: () => void) {
    const clip = this.clips[text];
    if (!clip) return false;
    try { this.play(clip); } catch { return false; }
    const run = this.run, t0 = performance.now(), size = text.split(' ').map((b) => b.length + 1.5), all = size.reduce((a, b) => a + b, 0);
    const last = this.tape[this.tape.length - 1], gap = last ? Math.min(1, Math.max(0, (t0 - last.end) / 1000)) : 0;
    this.tape.push({ who, clip, at: last ? last.at + last.len + gap : 0, len: clip.duration, t0, end: t0 + clip.duration * 1000 });
    this.env = { data: clip.getChannelData(0), t0 };
    clearInterval(this.words);
    let w = 0;
    this.words = window.setInterval(() => {
      if (run !== this.run) return;
      const f = (performance.now() - t0) / 1000 / clip.duration;
      if (f >= 1) { clearInterval(this.words); this.env = null; onEnd(); return; }
      let sum = 0, n = 0;
      while (n < size.length - 1 && sum + size[n] < f * all) sum += size[n++];
      if (n + 1 !== w) { w = n + 1; onWord(w); }
    }, 40);
    return true;
  }
  private play(buffer: AudioBuffer) {
    const A = this.audio();
    this.quiet();
    const s = this.src = A.createBufferSource();
    s.buffer = buffer; s.connect(A.destination); s.start();
  }
  private quiet() { try { this.src?.stop(); } catch { /* already over */ } this.src = null; }

  private hit(letters: number) {
    if (!this.who) return;
    this.level[this.who] = Math.min(1, 0.55 + letters * 0.06);
    if (this.still.matches) { this.push(); this.beat = 0; }
  }
  private push() {
    const s = {} as Record<Who, number>;
    for (const k of ['par', 'you'] as const) {
      const on = this.who === k;
      s[k] = this.env ? (on ? this.loudness() : 0) : this.level[k] * (0.35 + 0.65 * Math.abs(Math.sin(this.seq * (k === 'par' ? 0.9 : 0.55)))) * (0.7 + 0.3 * Math.random());
      this.level[k] = on ? Math.max(0.3, this.level[k] * 0.93) : this.level[k] * 0.6;
    }
    this.seq++;
    this.hist.unshift(s);
    if (this.hist.length > 260) this.hist.pop();
  }
  private loudness() {
    const { data: d, t0 } = this.env!, i = Math.floor(((performance.now() - t0) / 1000) * RATE);
    let sum = 0, n = 0;
    for (let k = Math.max(0, i - 500); k < i + 500 && k < d.length; k += 4) { sum += d[k] * d[k]; n++; }
    return n ? Math.min(1, Math.sqrt(sum / n) * 4.2) : 0;
  }
  private bars(c: HTMLCanvasElement, keys: Who[], gap: number, f: number) {
    const d = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const g = c.getContext('2d')!;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineWidth = gap * 0.55;
    for (let i = 0; i * gap < W + gap; i++) {
      const x = W - gap / 2 - (i + f - 1) * gap, h = this.hist[i] || { par: 0, you: 0 };
      const k = keys.length > 1 && h.you > h.par ? 'you' : keys[0];
      const y = Math.max(0.5, h[k] * (H / 2 - gap * 0.4));
      g.strokeStyle = HUE[k]; g.globalAlpha = Math.max(0, (h[k] < 0.04 ? 0.4 : 1) * Math.min(1, 0.25 + x / (W * 0.4)));
      g.beginPath(); g.moveTo(x, H / 2 - y); g.lineTo(x, H / 2 + y); g.stroke();
    }
    g.globalAlpha = 1;
  }
}

export const spell = (line: { text: string; w: number } | null, speaking: boolean) =>
  line ? line.text.split(' ').map((t, i) => ({ t: t + ' ', c: i < line.w && speaking ? '#fff' : '#9c9c9c' })) : [];
