import { Component, render } from 'preact';
import { COMMENTS } from '../config';
import figures from '../figures';
import { Call, spell } from '../lib/call';
import { showComments } from '../lib/comments';
import Recording from './Recording';

const START = { id: 'start', t: 'Introduction', main: true };

/** The reading page around an essay: contents, progress, the parrot that reads along, and comments. */
export default class Essay extends Component {
  constructor(props) {
    super(props);
    this.heads = [START, ...props.heads, ...(COMMENTS.host ? [{ id: 'comments', t: 'Comments', main: true }] : [])];
    this.talk = Object.keys(props.talk).length ? props.talk : { start: [['par', 'Hello! I’ll read along with you.', null]] };
    this.said = {};
    this.state = { cur: 0, toc: false, y: 0, left: props.minutes + ' min left', deep: false, talk: null, par: null, you: null, topic: 'start', rec: null };
    this.el = {};
    this.refs_ = Object.fromEntries(['par', 'you', 'mini', 'pill', 'art', 'list'].map((k) => [k, (el) => { this.el[k] = el; }]));
  }
  componentDidMount() {
    this.call = new Call();
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.el.art.querySelectorAll('[data-figure]').forEach((slot) => {
      const Figure = figures[slot.dataset.figure];
      if (Figure) render(<Figure />, slot); else console.error('No figure is called ' + slot.dataset.figure);
    });
    this.stops = this.heads.map((h) => document.getElementById(h.id));
    window.addEventListener('scroll', this.track, { passive: true });
    window.addEventListener('resize', this.track);
    window.addEventListener('keydown', this.escape);
    this.track();
    if (COMMENTS.host) this.hideComments = showComments(this.props.url, this.props.title);
  }
  componentWillUnmount() {
    cancelAnimationFrame(this.raf);
    this.call.close();
    this.hideComments?.();
    window.removeEventListener('scroll', this.track);
    window.removeEventListener('resize', this.track);
    window.removeEventListener('keydown', this.escape);
  }
  smooth() { return this.still.matches ? 'auto' : 'smooth'; }
  escape = (e) => { if (e.key === 'Escape' && this.state.toc) this.setState({ toc: false }); };

  // ---- where the reader is ----
  track = () => {
    const line = Math.min(window.innerHeight * 0.35, 320), r = this.el.art.getBoundingClientRect(), s = this.state;
    let cur = 0;
    this.stops.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= line) cur = i; });
    const done = Math.max(0, Math.min(1, (Math.min(window.innerHeight, 1200) * 0.8 - r.top) / r.height)), m = Math.ceil(this.props.minutes * (1 - done));
    const left = m > 0 ? m + ' min left' : 'Finished', link = this.el.list?.children[cur], y = link ? link.offsetTop + 5 : 0;
    const deep = this.el.pill.getBoundingClientRect().bottom < 70;
    if (cur !== s.cur || left !== s.left || y !== s.y || deep !== s.deep) this.setState({ cur, left, y, deep }, () => this.follow());
  };
  section() {
    for (let i = this.state.cur; i >= 0; i--) if (this.heads[i].main) return this.heads[i];
    return START;
  }

  // ---- the parrot ----
  dial = async () => {
    const { cur } = this.state, spoken = this.heads.slice(0, cur + 1).map((h) => h.id).filter((k) => this.talk[k]);
    const key = spoken.pop() || Object.keys(this.talk)[0];
    this.said = {};
    this.setState((s) => ({ rec: null, talk: { who: 'par', live: true }, par: null, you: null, topic: key, toc: window.innerWidth < 1400 ? false : s.toc }));
    cancelAnimationFrame(this.raf);
    const frame = () => {
      this.raf = requestAnimationFrame(frame);
      this.call.draw([[this.el.par, ['par'], 10], [this.el.you, ['you'], 10], [this.el.mini, ['par', 'you'], 7]]);
    };
    frame();
    const run = await this.call.start();
    if (run === this.call.run) this.talkOn(key);
  };
  talkOn(key) { this.said[key] = true; this.setState({ topic: key }); this.say(key, 0); }
  /** Once a section is finished, the parrot waits for the reader to reach a new one. */
  follow() {
    const { talk } = this.state, key = this.section().id;
    if (talk && !talk.live && !this.said[key] && this.talk[key]) this.call.after(500, () => this.talkOn(this.section().id in this.talk ? this.section().id : key));
  }
  say(key, i) {
    const lines = this.talk[key];
    if (i >= lines.length) {
      this.light(null);
      const all = Object.keys(this.talk).every((k) => this.said[k]);
      this.setState({ talk: { who: 'par', live: false }, you: null, par: { text: all ? 'That’s the whole essay.' : 'Scroll on. I’ll follow you.', w: 99 } }, () => { if (!all) this.follow(); });
      if (all) this.call.after(2600, () => this.hangUp());
      return;
    }
    const [who, text, mark] = lines[i];
    if (mark) this.light(mark);
    this.call.say(who, text, (w) => this.setState({ talk: { live: true, who }, [who]: { text, w } }), () => this.call.after(650, () => this.say(key, i + 1)));
  }
  light(id) {
    const { art } = this.el;
    art.querySelectorAll('mark').forEach((el) => el.classList.toggle('lit', el.dataset.m === id));
    const b = id && art.querySelector(`[data-m="${id}"]`)?.getBoundingClientRect();
    if (b && (b.top < 90 || b.bottom > window.innerHeight * (window.innerWidth < 1021 ? 0.45 : 0.95))) window.scrollBy({ top: b.top - Math.min(260, window.innerHeight * 0.22), behavior: this.smooth() });
  }
  hangUp = () => {
    cancelAnimationFrame(this.raf);
    const rec = this.call.finish();
    this.call.stop();
    this.light(null);
    this.setState({ talk: null, par: null, you: null, rec });
  };

  render({ title, subtitle, iso, date, minutes, children }, { cur, toc, y, left, deep, talk, par, you, topic, rec }) {
    const state = this.state, heads = this.heads, named = heads.find((h) => h.id === topic);
    const v = {
      comments: !!COMMENTS.host, mins: minutes, left, here: this.section().t,
      post: { name: title, title: title + (subtitle ? ':' : ''), subtitle, iso, date, comma: ', ' },
      artRef: this.refs_.art, listRef: this.refs_.list, parRef: this.refs_.par, youRef: this.refs_.you, miniRef: this.refs_.mini, pillRef: this.refs_.pill,
      toc: {
        on: toc ? 'true' : 'false', cls: 'side toc' + (toc ? ' on' : ''), veil: 'veil' + (toc ? ' on' : ''), y: y + 'px',
        bg: toc ? 'var(--fg)' : 'transparent', fg: toc ? 'var(--bg)' : 'var(--fg)',
        flip: () => {
          // narrower windows have room for one side panel at a time
          if (!toc && window.innerWidth < 1400) { if (talk) this.hangUp(); this.setState({ rec: null }); }
          this.setState({ toc: !toc });
        },
        items: heads.map((h, i) => ({ t: h.t, href: '#' + h.id, cls: h.main ? '' : 'sub', now: i === cur ? 'true' : undefined, go: (e) => {
          e.preventDefault();
          this.stops[i].scrollIntoView({ behavior: this.smooth() });
          if (window.innerWidth < 1021) this.setState({ toc: false });
        } })),
      },
      chat: {
        idle: !talk, busy: !!talk, top: !talk && deep && heads[cur].id !== 'comments', label: talk ? 'Stop the parrot' : 'Talk about this essay',
        flip: () => (talk ? this.hangUp() : this.dial()), start: this.dial, end: this.hangUp,
        cls: 'side chat' + (talk || rec ? ' on' : ''), topic: !named || topic === 'start' ? 'the introduction' : named.t.toLowerCase(),
        bird: talk && talk.live && talk.who === 'par' ? 'talking' : '',
        par: spell(par, talk?.who === 'par'), you: you ? spell(you, talk?.who === 'you') : [{ t: talk && !talk.live ? '' : 'You’re up next.', c: '#9c9c9c' }],
      },
    };
    return (<>
<div class="bar"><div style="max-width: 1312px; margin: 0 auto; padding: 0 clamp(20px, 4.5vw, 64px); height: 80px; display: flex; align-items: center; justify-content: space-between; gap: 20px"><nav aria-label="Breadcrumb" style="min-width: 0"><ol class="crumbs"><li><a href="/writing/">Writing</a></li><li class="full"><span class="cut" style="max-width: 420px">{v.post.name}</span></li><li><button type="button" class="more" aria-expanded={v.toc.on} aria-controls="toc" onClick={v.toc.flip} style={`display: inline-flex; align-items: center; gap: 12px; box-sizing: border-box; height: 44px; padding: 0 18px 0 16px; border: 1px solid var(--mute); border-radius: 24px; background: transparent; color: var(--fg); font-weight: 500; font-size: 17px; line-height: 1; text-decoration: none; white-space: nowrap; min-width: 0; background: ${v.toc.bg}; color: ${v.toc.fg}`}><svg aria-hidden="true" viewBox="0 0 20 20" style="flex: none; width: 18px; height: 18px" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M2 5h.01M7 5h11M2 10h.01M7 10h8M2 15h.01M7 15h11" /></svg><span class="cut" style="line-height: 1.3">{v.here}</span></button></li></ol></nav><div style="flex: none; display: flex; align-items: center; gap: 16px"><span class="left" style="flex: none; color: var(--soft); white-space: nowrap; font-variant-numeric: tabular-nums">{v.left}</span>{v.chat.top && (<><button type="button" class="mini pop" aria-label="Talk about this essay" onClick={v.chat.start}><svg data-look="" aria-hidden="true" viewBox="26 8 68 70" style="width: 38px; height: 40px"><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#3a3a40" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg></button></>)}</div></div></div>
<button type="button" tabindex="-1" aria-label="Close the contents" class={v.toc.veil} onClick={v.toc.flip}></button>
<main style="max-width: 1312px; margin: 0 auto; padding: 0 clamp(20px, 4.5vw, 64px); padding-top: clamp(44px, 5vw, 76px); padding-bottom: 88px">
<div class="cols">
<aside id="toc" class={v.toc.cls} aria-label="Contents"><div class="stick"><p style="margin: 0 0 10px; font-weight: 600">In this essay</p><div style="position: relative"><svg class="plume" aria-hidden="true" viewBox="0 0 44 60" style={`position: absolute; left: 0; top: 0; width: 21px; height: 29px; transform: translateY(${v.toc.y})`}><path d="M4 58C8 40 14 18 40 3c3 22-6 40-28 45z" fill="#3f6db3" /><path d="M4 58C12 42 22 24 36 9" stroke="#264a7f" stroke-width="2" fill="none" stroke-linecap="round" /></svg><div ref={v.listRef}>{v.toc.items.map((h) => (<><a href={h.href} class={h.cls} aria-current={h.now} onClick={h.go}>{h.t}</a></>))}</div></div></div></aside>
<div class="body"><article ref={v.artRef} class="prose">
<div id="start" data-toc="Introduction" data-main="" style="scroll-margin-top: 120px"><h1 style="margin: 0 0 20px; font-weight: 500; font-size: clamp(38px, 4.7vw, 66px); line-height: 1.06; letter-spacing: -0.035em; text-wrap: balance">{v.post.title} <span style="white-space: nowrap"><span style="color: var(--mute)">{v.post.subtitle}</span> <button ref={v.pillRef} type="button" class={v.chat.bird} data-look="" aria-label={v.chat.label} onClick={v.chat.flip} style="position: relative; display: inline-flex; align-items: center; justify-content: flex-end; width: 2.45em; height: 0.94em; padding: 0 0.22em 0 0; border: 0; border-radius: 0.47em; background: #000; color: #fff; box-shadow: 0 0 0 1px var(--line); vertical-align: middle; letter-spacing: 0">{v.chat.idle && (<><span class="hint" aria-hidden="true" style="position: absolute; left: calc(100% + 0.14em); top: 0; display: flex; align-items: center; gap: 0.12em; color: var(--soft); white-space: nowrap; line-height: 1"><svg viewBox="0 0 64 44" style="flex: none; width: 0.74em; height: 0.52em; overflow: visible" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M60 8C44 2 30 6 34 16s18 4 12-4-26 4-42 20" /><path d="M8 18L3 33l15 1" /></svg><span style="font-family: 'Gochi Hand', 'Comic Sans MS', cursive; font-weight: 400; font-size: 0.4em; line-height: 1.05; transform: rotate(-4deg)">click here,<br />let’s discuss!</span></span></>)}<svg aria-hidden="true" viewBox="24 6 72 72" style="position: absolute; left: 0.06em; bottom: 0; width: 1.06em; height: 1.06em"><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#3a3a40" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg>{v.chat.idle && (<><svg aria-hidden="true" viewBox="0 0 96 64" style="width: 1.02em; height: 0.68em"><circle cx="58" cy="32" r="30" fill="#fff" /><path d="M49 17v30l25-15z" fill="#000" /></svg></>)}{v.chat.busy && (<><canvas ref={v.miniRef} aria-hidden="true" style="width: 1.06em; height: 0.62em" /></>)}</button></span></h1><p style="margin: 0 0 44px; font-size: 18px; color: var(--soft)"><time datetime={v.post.iso}>{v.post.date}</time>{v.post.comma}{v.mins} minute read{v.comments && <span>, <a href="#comments">comments</a></span>}</p><p class="hint-s" aria-hidden="true" style="margin: -30px 0 34px; font-family: 'Gochi Hand', 'Comic Sans MS', cursive; font-size: 24px; line-height: 1.2; color: var(--soft); transform: rotate(-2deg); transform-origin: left">psst, tap the parrot to discuss!</p></div>
{children}

</article>
{v.comments && <section id="comments" data-toc="Comments" data-main aria-label="Comments" style={`margin-top: 80px; padding-top: 40px; border-top: 1px solid var(--line); scroll-margin-top: 64px`}>
<h2 style="margin: 0; font-weight: 500; font-size: clamp(30px, 2.8vw, 40px); line-height: 1.12; letter-spacing: -0.03em">Your turn, <span style="color: var(--mute)">say something.</span></h2>
<div id="remark42" style="margin-top: 28px"></div>
</section>}
<div class="fit" style="margin-top: 72px; padding-top: 32px; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 12px"><a class="more" href="/writing/" style="display: inline-flex; align-items: center; gap: 12px; box-sizing: border-box; height: 48px; padding: 0 22px; border: 1px solid var(--mute); border-radius: 24px; background: transparent; color: var(--fg); font-weight: 500; font-size: 17px; line-height: 1; text-decoration: none; white-space: nowrap">See all writing<svg class="arr" aria-hidden="true" viewBox="0 0 20 20" style="width: 16px; height: 16px" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h13M11 5l5 5-5 5" /></svg></a><a class="more" href="/" style="display: inline-flex; align-items: center; gap: 12px; box-sizing: border-box; height: 48px; padding: 0 22px; border: 1px solid var(--mute); border-radius: 24px; background: transparent; color: var(--fg); font-weight: 500; font-size: 17px; line-height: 1; text-decoration: none; white-space: nowrap">Back home</a></div></div>
<aside class={v.chat.cls} aria-label="Talk about this essay"><div class="stick">{v.chat.busy && (<><div style="box-sizing: border-box; padding: 22px 22px 20px; border-radius: 32px; background: #161616; color: #fff; display: flex; flex-direction: column; gap: 10px">
<p style="margin: 0; font-size: 16px; line-height: 1.35; color: #b8b8b8">Talking about <span style="color: #fff; font-weight: 500">{v.chat.topic}</span>. This call is recorded, only for you to keep.</p>
<div style="display: flex; align-items: center; gap: 14px"><canvas ref={v.parRef} aria-hidden="true" style="display: block; flex: 1 1 0; min-width: 0; height: 84px" /><svg class={v.chat.bird} data-look="" aria-hidden="true" viewBox="26 8 68 70" style="flex: none; width: 76px; height: 78px"><g class="head"><circle cx="60" cy="42" r="31" fill="#a9acb1" /><path d="M37 21a31 31 0 0 1 46 0c-8 5-15 6-23 6s-15-1-23-6z" fill="#8f9298" /><ellipse cx="45" cy="42" rx="14" ry="13" fill="#f4f4f4" /><ellipse cx="75" cy="42" rx="14" ry="13" fill="#f4f4f4" /><circle cx="44" cy="41" r="7.5" fill="#f4cf56" /><circle cx="76" cy="41" r="7.5" fill="#f4cf56" /><g class="look"><circle cx="44" cy="41" r="4" fill="#111" /><circle cx="76" cy="41" r="4" fill="#111" /></g><rect class="lid" x="30" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><rect class="lid" x="61" y="28" width="29" height="27" rx="12" fill="#a9acb1" /><path class="jaw" d="M51 57h18c0 9-4 13-9 13s-9-4-9-13z" fill="#3a3a40" /><path d="M60 38c9 0 14 6 13 13-1 8-8 11-13 19-5-8-12-11-13-19-1-7 4-13 13-13z" fill="#17171a" /><path d="M53 45c2-3 4-3 6-3" stroke="#6b6b72" stroke-width="2.5" stroke-linecap="round" fill="none" /></g></svg></div>
<p style="margin: 0; min-height: 58px; font-weight: 500; font-size: 21px; line-height: 1.35; letter-spacing: -0.01em; white-space: pre-wrap">{v.chat.par.map((w) => (<><span style={`color: ${w.c}`}>{w.t}</span></>))}</p>
<div style="display: flex; align-items: center; gap: 14px"><canvas ref={v.youRef} aria-hidden="true" style="display: block; flex: 1 1 0; min-width: 0; height: 56px" /><span style="flex: none; width: 76px; display: flex; justify-content: center"><span style="width: 56px; height: 56px; line-height: 56px; border-radius: 50%; background: #f2f2f2; color: #161616; text-align: center; font-weight: 600; font-size: 18px">You</span></span></div>
<p style="margin: 0; min-height: 29px; font-weight: 500; font-size: 21px; line-height: 1.35; white-space: pre-wrap">{v.chat.you.map((w) => (<><span style={`color: ${w.c}`}>{w.t}</span></>))}</p>
<button type="button" onClick={v.chat.end} style="align-self: flex-start; margin-top: 6px; height: 48px; padding: 0 22px; border: 0; border-radius: 24px; background: #fff; color: #161616; font-weight: 500">Hang up</button>
</div></>)}{state.rec && !state.talk && <Recording call={this.call} rec={state.rec} onChange={(rec) => this.setState({ rec })} />}</div></aside>
</div>
</main>

    </>);
  }
}
