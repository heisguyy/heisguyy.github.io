import { Component } from 'preact';
import { BOOKING, RESUME } from '../config';
import { Call, spell } from '../lib/call';
import Recording from './Recording';

// [picture, words]
const TALKS = {
  hello: [['hi', 'Hello! I speak for Oluwatosin.'], ['bus', 'He lives in Lagos,'], ['ear', 'and he builds AI that sees, listens and talks back.'], ['ask', 'Go on, ask me something.']],
  build: [['test', 'An examiner that quizzes doctors out loud.'], ['two', 'And support agents that know when to call a human.']],
  langs: [['lost', 'Plenty of machines miss the local context.'], ['words', 'So his team works on captions in twenty African languages.']],
  chess: [['knight', 'He plays chess.'], ['down', 'You can too. Keep scrolling.']],
};
const ASKS = { build: 'What does he build?', langs: 'Why languages?', chess: 'What about weekends?' };
const ORDER = ['hello', ...Object.keys(ASKS)];
// language, greeting, its name, the recording, then browser voices to try in order: [language, text spelled for that voice]
const BIRDS = [
  ['en', 'Hello', 'English', 'Hello!', [['en-NG', 'Hello!'], ['en-GB', 'Hello!'], ['en', 'Hello!']]],
  ['yo', 'Báwo ni', 'Yoruba', '', [['yo', 'Báwo ni?'], ['it', 'Báuo ní?'], ['es', '¿Báuo ni?'], ['en', 'Bah-woh nee?']]],
  ['pcm', 'How far', 'Nigerian Pidgin', 'How far?', [['pcm', 'How far?'], ['en-NG', 'How far?'], ['en-GB', 'How fah?'], ['en', 'How fah?']]],
];

export default class Hero extends Component {
  state = { talk: null, par: null, you: null, rec: null, bird: 1, chat: false, booking: false };
  els = {};
  refs_ = Object.fromEntries(['par', 'you', 'mini', 'stage'].map((k) => [k, (el) => { this.els[k] = el; }]));

  componentDidMount() {
    this.call = new Call();
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)');
    try { window.speechSynthesis.getVoices(); } catch { /* not supported */ }
  }
  componentWillUnmount() { cancelAnimationFrame(this.raf); clearTimeout(this.greeting); this.call.close(); }

  // ---- the call ----
  toggle = async () => {
    if (this.state.talk) { this.hangUp(); return; }
    clearTimeout(this.greeting);
    this.setState({ rec: null, chat: false, par: null, you: null, talk: { live: false, who: 'par' } });
    const el = this.els.stage, b = el.getBoundingClientRect();
    if (b.bottom > window.innerHeight + 24 || b.top < 0) el.scrollIntoView({ block: b.height < window.innerHeight ? 'nearest' : 'start', behavior: this.still.matches ? 'auto' : 'smooth' });
    cancelAnimationFrame(this.raf);
    const frame = () => {
      this.raf = requestAnimationFrame(frame);
      this.call.draw([[this.els.par, ['par'], 10], [this.els.you, ['you'], 10], [this.els.mini, ['par', 'you'], 7]]);
    };
    frame();
    const run = await this.call.start();
    if (run === this.call.run) this.say('hello', 0);
  };
  /** Line i of a talk. -1 is the visitor's question that opens it. */
  say(key, i) {
    const lines = TALKS[key];
    if (i >= lines.length) {
      this.setState((s) => ({ talk: { ...s.talk, live: false } }));
      const then = ORDER[ORDER.indexOf(key) + 1];
      this.call.after(then ? 900 : 1400, () => (then ? this.say(then, -1) : this.hangUp()));
      return;
    }
    const who = i < 0 ? 'you' : 'par', [pic, text] = i < 0 ? [null, ASKS[key]] : lines[i];
    this.call.say(who, text,
      (w) => this.setState({ talk: { live: true, who }, [who]: { text, w, pic } }),
      () => this.call.after(450, () => this.say(key, i + 1)));
  }
  hangUp() {
    cancelAnimationFrame(this.raf);
    const rec = this.call.finish();
    this.call.stop();
    this.setState({ talk: null, par: null, you: null, rec });
    if (rec) setTimeout(() => document.querySelector('[aria-label="Your recording"]')?.scrollIntoView({ block: 'nearest', behavior: this.still.matches ? 'auto' : 'smooth' }), 80);
  }

  // ---- the birds on the wire ----
  greet(i) {
    const quiet = () => { clearTimeout(this.greeting); this.setState({ chat: false }); };
    clearTimeout(this.greeting);
    this.setState({ bird: i, chat: true });
    const [, , , recorded, voices] = BIRDS[i], ms = this.call.greet(recorded);
    if (ms) { this.greeting = setTimeout(quiet, ms); return; }
    try {
      const synth = window.speechSynthesis, all = synth.getVoices();
      const like = (tag) => all.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(tag.toLowerCase()));
      const pick = voices.find(([tag]) => like(tag));
      if (!pick) throw new Error('no voice');
      const u = new SpeechSynthesisUtterance(pick[1]);
      u.voice = like(pick[0]); u.lang = u.voice.lang; u.pitch = 1.35; u.rate = 0.9;
      u.onend = quiet; u.onerror = quiet;
      synth.cancel(); synth.speak(u);
      this.greeting = setTimeout(quiet, 4000);
    } catch { this.chirp(i); this.greeting = setTimeout(quiet, 700); }
  }
  chirp(k) {
    try {
      const A = this.call.audio();
      [0, 0.13].forEach((d, j) => {
        const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + d, f = 900 + k * 130 + j * 260;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.05); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.11);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g).connect(A.destination); o.start(t); o.stop(t + 0.13);
      });
    } catch { /* no sound here */ }
  }

  render(_, state) {
    const { talk, par, you, bird, chat, booking } = state;
    const v = {
      idle: !talk, busy: !!talk, toggle: this.toggle,
      birdCls: talk && talk.live && talk.who === 'par' ? 'talking' : '',
      talkLabel: talk ? 'Stop the parrot' : 'Talk to the parrot',
      is: talk && par ? { [par.pic]: true } : {},
      parWords: spell(par, talk?.who === 'par'),
      youWords: you ? spell(you, talk?.who === 'you') : [{ t: 'You’re up next.', c: '#9c9c9c' }],
      miniRef: this.refs_.mini, parRef: this.refs_.par, youRef: this.refs_.you, stageRef: this.refs_.stage,
      sky: talk ? '#161616' : '#dcdcdc', town: talk ? 'translateY(105%)' : 'none', day: talk ? 0 : 1, night: talk ? 1 : 0, seen: talk ? 'visible' : 'hidden',
      capA: talk ? 'On the line.' : 'The welcoming committee.',
      capB: talk ? 'The parrot in blue, you in white. This call is recorded, only for you to keep.' : 'Pick a bird and it says hello in its own language.',
      call: {
        shut: !booking, on: booking, pick: booking, ask: 'How long do you need?',
        open: () => this.setState({ booking: true }), back: () => this.setState({ booking: false }),
        opts: BOOKING.map(([t, href], i) => ({ t, href, d: i * 0.05 + 's' })),
      },
      birds: BIRDS.map(([lang, say, name], i) => ({
        lang, say, name, on: i === bird && !talk, label: 'Say hello in ' + name, cls: i === bird && chat ? 'bird talking' : 'bird',
        fly: talk ? `translate(${(i - 1) * 160}px, -460px) rotate(${(i - 1) * 14}deg)` : 'none', wait: i * 0.05 + 's', vis: talk ? 'hidden' : 'visible',
        go: () => this.greet(i),
      })),
    };
    return (<>
<section class="intro" style="max-width: 1120px; margin: 0 auto; padding: clamp(56px, 8vw, 112px) clamp(20px, 4.5vw, 64px) 72px; display: flex; flex-direction: column; gap: 36px">
<p class="hint-s" aria-hidden="true" style="margin: 0 0 -16px; font-family: 'Gochi Hand', 'Comic Sans MS', cursive; font-size: 24px; line-height: 1.2; color: var(--soft); transform: rotate(-2deg)">psst, tap the parrot. It talks!</p>
<h1 style="margin: 0; font-weight: 500; font-size: clamp(34px, 3.9vw, 56px); line-height: 1.14; letter-spacing: -0.035em">I build <span style="white-space: nowrap">interactive, <button type="button" class={v.birdCls} data-look aria-label={v.talkLabel} onClick={v.toggle} style="position: relative; display: inline-flex; align-items: center; justify-content: flex-end; width: 2.45em; height: 0.94em; padding: 0 0.22em 0 0; border: 0; border-radius: 0.47em; background: #000; color: #fff; box-shadow: 0 0 0 1px var(--line); vertical-align: middle; letter-spacing: 0">{v.idle && (<><span class="hint" aria-hidden="true" style="position: absolute; left: 0.42em; bottom: calc(100% + 0.16em); display: flex; align-items: flex-start; gap: 0.1em; color: var(--soft); white-space: nowrap; line-height: 1"><svg class="hint-arrow" viewBox="0 0 60 64" style="flex: none; width: 0.72em; height: 0.77em; overflow: visible" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M56 12C40 6 20 10 24 22s22 6 16-4S10 22 12 56" /><path d="M3 45l9 13 11-11" /></svg><span style="font-family: 'Gochi Hand', 'Comic Sans MS', cursive; font-weight: 400; font-size: 0.4em; transform: rotate(-4deg)">click here, I talk!</span></span></>)}<svg aria-hidden="true" viewBox="24 6 72 72" style="position: absolute; left: 0.06em; bottom: 0; width: 1.06em; height: 1.06em"><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#3a3a40" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg>{v.idle && (<><svg aria-hidden="true" viewBox="0 0 96 64" style="width: 1.02em; height: 0.68em"><circle cx="58" cy="32" r="30" fill="#fff" /><path d="M49 17v30l25-15z" fill="#000" /></svg></>)}{v.busy && (<><canvas ref={v.miniRef} aria-hidden="true" style="width: 1.06em; height: 0.62em" /></>)}</button></span> <span style="color: var(--mute)">culturally grounded multimodal&nbsp;AI.</span></h1>
<p class="bio" style="margin: 0; max-width: 700px; font-size: 21px; line-height: 1.5; color: var(--soft)">I’m Oluwatosin Olajide, a Machine Learning Engineer and applied AI researcher in Lagos. My work focuses on multimodality for the African context, omni-models, and real-time interaction models—shipping practical systems from evaluation and fine-tuning to production serving.</p>
<div class="hero" aria-live="polite" style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px; min-height: 52px">
{v.call.shut && (<>
<button type="button" onClick={v.call.open} style="height: 46px; padding: 0 22px; border: 0; border-radius: 26px; background: var(--fg); color: var(--bg); font-weight: 500">Schedule a call</button>
<a href={RESUME} target="_blank" rel="noopener" class="cv" style="display: inline-flex; align-items: center; gap: 12px; box-sizing: border-box; height: 46px; padding: 0 19px; border: 1px solid var(--mute); border-radius: 26px; background: transparent; color: var(--fg); font-weight: 500; text-decoration: none">Download my resume<svg aria-hidden="true" viewBox="0 0 20 20" style="width: 18px; height: 18px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="drop" d="M10 2v10M6 8.5l4 4 4-4" /><path d="M3 17h14" /></svg></a>
</>)}
{v.call.pick && (<>
<span style="margin-right: 8px; font-weight: 500">{v.call.ask}</span>
{v.call.opts.map((o) => (<><a class="pop slot" href={o.href} target="_blank" rel="noopener" style={`display: inline-flex; align-items: center; box-sizing: border-box; height: 46px; padding: 0 19px; border: 1px solid var(--mute); border-radius: 26px; background: transparent; color: var(--fg); font-weight: 500; text-decoration: none; animation-delay: ${o.d}; animation-fill-mode: backwards`}>{o.t}</a></>))}
</>)}
{v.call.on && (<><button type="button" onClick={v.call.back} style="height: 46px; padding: 0 12px; border: 0; background: transparent; color: var(--soft); text-decoration: underline; text-underline-offset: 0.2em">Back</button></>)}
</div>
</section>

<section class="wire" aria-label="Parrots on a wire" style="max-width: 1120px; margin: 0 auto; padding: 0 clamp(20px, 4.5vw, 64px) clamp(104px, 13vw, 192px)">
<div ref={v.stageRef} class="stage" style={`position: relative; min-height: 520px; border-radius: 32px; overflow: hidden; background: ${v.sky}`}>
<svg aria-hidden="true" viewBox="0 0 1312 520" preserveAspectRatio="xMidYMax slice" class="town" style={`position: absolute; left: 0; bottom: 0; width: 100%; height: 520px; transform: ${v.town}`}>
<circle cx="1090" cy="250" r="74" fill="#f6f6f6" />
<path d="M0 520V372h90v-44h110v60h70v-92h96v70h120v-34h84v50h110v-98h70v64h130v-30h96v46h120v-76h84v58h132v176z" fill="#d0d0d0" />
<path d="M40 520V396h150v124z" fill="#b2b2b2" /><path d="M206 520V356h112v164z" fill="#f0f0f0" /><path d="M334 520V412h170v108z" fill="#a2a2a2" /><path d="M520 520V372h96v148z" fill="#c4c4c4" /><path d="M632 520V404h190v116z" fill="#f0f0f0" /><path d="M838 520V350h104v170z" fill="#aaaaaa" /><path d="M958 520V400h150v120z" fill="#fafafa" /><path d="M1124 520V378h148v142z" fill="#9a9a9a" />
<path d="M30 396l84-30 86 30zM324 412l95-30 95 30zM622 404l105-34 105 34zM948 400l85-28 85 28z" fill="#8a8a8a" />
<g fill="#8f8f8f"><path d="M62 414h22v24H62zM104 414h22v24h-22zM146 414h22v24h-22zM224 376h18v22h-18zM253 376h18v22h-18zM282 376h18v22h-18zM224 412h18v22h-18zM253 412h18v22h-18zM282 412h18v22h-18zM358 428h24v22h-24zM406 428h24v22h-24zM454 428h24v22h-24zM536 390h16v22h-16zM584 390h16v22h-16zM536 424h16v22h-16zM584 424h16v22h-16zM658 420h24v24h-24zM714 420h24v24h-24zM770 420h24v24h-24zM856 368h16v20h-16zM908 368h16v20h-16zM856 400h16v20h-16zM908 400h16v20h-16zM982 416h22v24h-22zM1022 416h22v24h-22zM1062 416h22v24h-22z" /></g><g fill="#ffffff"><path d="M1146 396h20v22h-20zM1188 396h20v22h-20zM1230 396h20v22h-20zM882 368h16v20h-16zM560 424h16v22h-16z" /></g>
<g fill="#86a57c"><circle cx="18" cy="436" r="24" /><circle cx="198" cy="438" r="18" /><circle cx="326" cy="430" r="22" /><circle cx="511" cy="440" r="17" /><circle cx="625" cy="436" r="18" /><circle cx="829" cy="432" r="22" /><circle cx="951" cy="438" r="18" /><circle cx="1115" cy="436" r="20" /><circle cx="1290" cy="428" r="28" /></g><path d="M0 456h1312v64H0z" fill="#f0f0f0" /><path d="M0 488h1312" stroke="#bcbcbc" stroke-width="4" stroke-dasharray="36 30" />
</svg>
<svg class="bus" aria-hidden="true" viewBox="0 0 96 64" style={`opacity: ${v.day}; position: absolute; left: 14%; bottom: 10px; width: 138px; height: 92px`}><path d="M6 46V18q0-6 6-6h58q6 0 9 6l8 14q3 3 3 6v8z" fill="#e6b13a" /><path d="M6 33h83v4H6z" fill="#141414" /><path d="M14 18h14v11H14zM32 18h14v11H32zM50 18h14v11H50zM68 18h6l7 11H68z" fill="#efefef" /><circle cx="26" cy="47" r="8" fill="#222" /><circle cx="70" cy="47" r="8" fill="#222" /><circle cx="26" cy="47" r="3" fill="#ccc" /><circle cx="70" cy="47" r="3" fill="#ccc" /></svg>
<div class="perch" style="position: absolute; left: 0; right: 0; top: 96px; display: flex; justify-content: space-around; padding: 0 2%">
<span aria-hidden="true" style={`position: absolute; left: 0; right: 0; top: 75.5%; height: 4px; background: #6a6a6a; opacity: ${v.day}`} />
{v.birds.map((b) => (<>
<div class="cell" style={`transform: ${b.fly}; transition-delay: ${b.wait}; visibility: ${b.vis}; position: relative; width: clamp(76px, 11vw, 148px)`}>
{b.on && (<><span class="pop" style="position: absolute; left: 50%; bottom: calc(100% + 8px); margin-left: -70px; width: 140px; box-sizing: border-box; padding: 8px 6px 9px; border-radius: 18px; background: #fff; color: #000; text-align: center; line-height: 1.2"><span lang={b.lang} style="display: block; font-weight: 600; font-size: 21px">{b.say}</span><span style="font-size: 14px; color: #555">{b.name}</span></span></>)}
<button type="button" class={b.cls} data-look aria-label={b.label} onClick={b.go} style="display: block; width: 100%; aspect-ratio: 120 / 200; padding: 0; border: 0; border-radius: 20px; background: transparent">
<svg aria-hidden="true" viewBox="0 0 120 200" style="display: block; width: 100%; height: 100%; overflow: visible"><path d="M46 140h28l7 48c-6 8-36 8-42 0z" fill="#c4473d" /><path d="M54 150l-3 40M66 150l3 40" stroke="#9a362e" stroke-width="2.5" /><path d="M60 46c31 0 39 36 35 68-3 26-18 40-35 40s-32-14-35-40c-4-32 4-68 35-68z" fill="#9699a0" /><path d="M30 74c-10 14-11 50 6 72 5-20 5-48-6-72zM90 74c10 14 11 50-6 72-5-20-5-48 6-72z" fill="#6d7077" /><path d="M46 90q7 7 14 0 7 7 14 0M42 106q9 8 18 0 9 8 18 0M46 122q7 7 14 0 7 7 14 0" stroke="#c3c5ca" stroke-width="3" stroke-linecap="round" fill="none" /><path d="M46 148v9M52 148v9M68 148v9M74 148v9" stroke="#3c3d42" stroke-width="5" stroke-linecap="round" /><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#343434" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg>
</button>
</div>
</>))}
</div>
<div class="line" style={`position: relative; box-sizing: border-box; min-height: 520px; padding: 32px clamp(20px, 3.2vw, 44px); display: flex; flex-direction: column; justify-content: space-between; gap: 12px; color: #fff; opacity: ${v.night}; visibility: ${v.seen}`}>
<div style="display: flex; align-items: center; gap: 20px"><canvas ref={v.parRef} aria-hidden="true" style="display: block; flex: 1 1 0; min-width: 0; height: 116px" /><svg class={v.birdCls} data-look role="img" aria-label="Parrot" viewBox="26 8 68 70" style="flex: none; width: 104px; height: 107px"><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#3a3a40" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg></div>
<div style="display: flex; align-items: center; gap: 20px; min-height: 56px; margin-top: -8px">{v.is.hi && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M14 8h68q8 0 8 8v24q0 8-8 8H42L28 60V48H14q-8 0-8-8V16q0-8 8-8z" fill="#7ba3e6" /><path d="M32 20v18M32 29h12M44 20v18M56 28v10" stroke="#fff" stroke-width="5" stroke-linecap="round" /><circle cx="56" cy="20" r="3" fill="#fff" /></svg></>)}{v.is.bus && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M6 46V18q0-6 6-6h58q6 0 9 6l8 14q3 3 3 6v8z" fill="#e6b13a" /><path d="M6 33h83v4H6z" fill="#141414" /><path d="M14 18h14v11H14zM32 18h14v11H32zM50 18h14v11H50zM68 18h6l7 11H68z" fill="#e8e8e8" /><circle cx="26" cy="47" r="8" fill="#222" /><circle cx="70" cy="47" r="8" fill="#222" /><circle cx="26" cy="47" r="3" fill="#ccc" /><circle cx="70" cy="47" r="3" fill="#ccc" /></svg></>)}{v.is.ear && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M22 26c0-14 9-22 20-22s19 8 19 19c0 14-12 15-13 26-1 7-5 11-11 11-5 0-9-3-10-8" fill="none" stroke="#c6c6c6" stroke-width="7" stroke-linecap="round" /><path d="M33 26c0-7 4-11 9-11s8 4 8 8c0 7-8 7-8 14" fill="none" stroke="#c6c6c6" stroke-width="5" stroke-linecap="round" /><path d="M72 18q6 10 0 20M82 11q11 17 0 34" fill="none" stroke="#adadad" stroke-width="5" stroke-linecap="round" /></svg></>)}{v.is.ask && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M34 20c0-9 7-15 15-15s14 6 14 13c0 11-14 11-14 23" fill="none" stroke="#cfcfcf" stroke-width="8" stroke-linecap="round" /><circle cx="49" cy="55" r="5.5" fill="#cfcfcf" /></svg></>)}{v.is.words && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M8 25v14M18 15v34M28 21v22M38 28v8" stroke="#adadad" stroke-width="5" stroke-linecap="round" /><path d="M48 18h40M48 32h30M48 46h36" stroke="#fff" stroke-width="6" stroke-linecap="round" /></svg></>)}{v.is.rack && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><rect x="16" y="5" width="64" height="15" rx="4" fill="#939393" /><rect x="16" y="24" width="64" height="15" rx="4" fill="#939393" /><rect x="16" y="43" width="64" height="15" rx="4" fill="#939393" /><g fill="#cdcdcd"><circle cx="26" cy="12.5" r="3" /><circle cx="26" cy="31.5" r="3" /><circle cx="26" cy="50.5" r="3" /></g><path d="M52 12.5h20M52 31.5h20M52 50.5h20" stroke="#fff" stroke-width="3" stroke-linecap="round" /></svg></>)}{v.is.two && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M12 5h36q7 0 7 7v14q0 7-7 7H28L18 42v-9h-6q-7 0-7-7V12q0-7 7-7z" fill="#878787" /><path d="M48 24h36q7 0 7 7v14q0 7-7 7h-6v9l-10-9H48q-7 0-7-7V31q0-7 7-7z" fill="#cfcfcf" /></svg></>)}{v.is.lost && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M8 34c10-30 34-30 30-6s-26 22-18 2 40-30 44-8-22 34-26 16 34-34 50-6" fill="none" stroke="#a7a7a7" stroke-width="5" stroke-linecap="round" /></svg></>)}{v.is.test && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M12 14l6 6 11-12M12 45l6 6 11-12" fill="none" stroke="#cdcdcd" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" /><path d="M42 15h42M42 46h32" stroke="#fff" stroke-width="6" stroke-linecap="round" /></svg></>)}{v.is.knight && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path transform="translate(18 0) scale(1.3)" d="M13 42h25c1-13-1-25-11-31l-2-6-5 5c-6 3-9 9-13 16-1 3 2 6 5 5l5-3c2 0 4-1 6-2 0 6-9 7-10 16z" fill="#fff" /></svg></>)}{v.is.down && (<><svg class="pop" aria-hidden="true" viewBox="0 0 96 64" style="width: 78px; height: 52px"><path d="M48 8v44M28 34l20 20 20-20" fill="none" stroke="#cfcfcf" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /></svg></>)}<p style="margin: 0; font-weight: 500; font-size: clamp(21px, 2.2vw, 30px); line-height: 1.3; letter-spacing: -0.015em; white-space: pre-wrap">{v.parWords.map((w) => (<><span style={`color: ${w.c}`}>{w.t}</span></>))}</p></div>
<div style="display: flex; align-items: center; gap: 20px"><canvas ref={v.youRef} aria-hidden="true" style="display: block; flex: 1 1 0; min-width: 0; height: 84px" /><svg role="img" aria-label="You" viewBox="0 0 104 84" style="flex: none; width: 104px; height: 84px"><circle cx="52" cy="42" r="38" fill="#f2f2f2" /><text x="52" y="50" text-anchor="middle" font-size="24" font-weight="600" fill="#161616">You</text></svg></div>
<div style="display: flex; align-items: center; gap: 20px; min-height: 56px; margin-top: -8px"><p style="margin: 0; font-weight: 500; font-size: clamp(21px, 2.2vw, 30px); line-height: 1.3; letter-spacing: -0.015em; white-space: pre-wrap">{v.youWords.map((w) => (<><span style={`color: ${w.c}`}>{w.t}</span></>))}</p></div>
<div class="bye" style="display: flex; flex-wrap: wrap; gap: 12px">{v.busy && (<><button type="button" onClick={v.toggle} style="height: 52px; padding: 0 24px; border: 0; border-radius: 26px; background: #fff; color: #161616; font-weight: 500">Hang up</button></>)}</div>
</div>
</div>
<p style="margin: 18px 0 0; color: var(--soft)"><span style="color: var(--fg); font-weight: 500">{v.capA}</span> {v.capB}</p>
{state.rec && !state.talk && <Recording call={this.call} rec={state.rec} top={24} onChange={(rec) => this.setState({ rec })} />}
</section>

    </>);
  }
}
