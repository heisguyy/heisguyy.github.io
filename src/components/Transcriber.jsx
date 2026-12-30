import { Component, createRef } from 'preact';
import { EMAIL, TRANSCRIBE_API as API } from '../config';
import { download } from '../lib/wav';

const POLL = 10000, MAX_HOURS = 2, CHUNKS = 6, PER = 12;
const STEPS = ['Create Job', 'Upload', 'Process', 'Transcribe', 'Done'];
const LIMIT = 'This demo only processes one audio file every 5 hours. Thanks for your patience.';
const NOTES = [LIMIT, `Max file size is 3GB, max audio length is ${MAX_HOURS} hours.`, 'Hang tight, this can take a little while.', 'Powered by Qwen3-ASR-1.7B. Hang tight, this can take a little while.', 'Download it or copy your link now. Nothing is saved after this session.'];
const BUSY = 'The transcription service is at capacity. Please try again later.';
const size = (b) => (b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1e3) + ' KB');
const long = (s) => { const n = Math.round(s), h = Math.floor(n / 3600), two = (x) => String(x).padStart(2, '0'); return h ? h + ':' + two(Math.floor((n % 3600) / 60)) + ':' + two(n % 60) : Math.floor(n / 60) + ':' + two(n % 60); };
const SHAPE = Array.from({ length: CHUNKS * PER }, (_, i) => 0.12 + 0.88 * Math.abs(Math.sin(i * 0.53) * Math.cos(i * 0.21 + 0.4)) * (0.65 + 0.35 * Math.abs(Math.sin(i * 2.3))));
const IDLE = { mode: 'idle', step: -1, pct: 0, over: false, copied: false, name: '', meta: '', status: '', text: '', error: '', link: '', shape: SHAPE };

const seconds = (file) => new Promise((ok) => {
  const a = new Audio(), url = URL.createObjectURL(file), end = (s) => { URL.revokeObjectURL(url); ok(s); };
  a.preload = 'metadata'; a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : 0); a.onerror = () => end(0); a.src = url;
});

export default class Transcriber extends Component {
  state = IDLE;
  input = createRef();
  job = 0; // goes up whenever a run ends, so late answers from an old run are ignored

  componentWillUnmount() { this.stopAll(); clearTimeout(this.copying); }
  stopAll() { this.job++; clearTimeout(this.poll); this.xhr?.abort(); this.xhr = null; return this.job; }
  stage(step, status, more) { this.setState({ mode: 'work', step, status, ...more }); }
  fail(error) { this.stopAll(); this.setState({ mode: 'fail', error }); }

  async take(file) {
    if (!file) return;
    const job = this.stopAll(), live = () => job === this.job;
    this.setState({ ...IDLE, mode: 'work', status: 'Checking audio…', name: file.name || 'audio-file', meta: size(file.size) });
    const secs = await seconds(file);
    if (!live()) return;
    if (secs) this.setState({ meta: size(file.size) + ' · ' + long(secs) });
    if (secs > MAX_HOURS * 3600) { this.fail(`That recording is too long. The limit is ${MAX_HOURS} hours.`); return; }
    if (file.size < 4e7) this.draw(file, live);
    this.stage(0, 'Creating Job…');
    try {
      const res = await fetch(API + '/job', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!live()) return;
      if (res.status === 429) { const b = await res.json().catch(() => null); if (live()) this.fail(b?.message || BUSY); return; }
      if (!res.ok) throw new Error('job ' + res.status);
      const { data } = await res.json();
      if (!live()) return;
      this.stage(1, 'Uploading… 0%');
      const problem = await this.upload(JSON.parse(data.presigned_url), file, live);
      if (!live()) return;
      if (problem) { this.fail(problem); return; }
      this.check(data.job_id, live);
    } catch { if (live()) this.fail('Something went wrong while starting the transcription. Please try again.'); }
  }
  /** The bars take the shape of the real recording when it is small enough to read here. */
  async draw(file, live) {
    try {
      const A = new OfflineAudioContext(1, 1, 16000), d = (await A.decodeAudioData(await file.arrayBuffer())).getChannelData(0), w = Math.floor(d.length / SHAPE.length);
      const tops = SHAPE.map((_, i) => { let m = 0; for (let k = i * w; k < (i + 1) * w; k += 16) m = Math.max(m, Math.abs(d[k])); return m; }), top = Math.max(...tops, 0.01);
      if (live()) this.setState({ shape: tops.map((t) => 0.06 + 0.94 * (t / top)) });
    } catch { /* keep the made-up shape */ }
  }
  /** Sends the file to storage. Resolves to an empty string, or to what went wrong. */
  upload(to, file, live) {
    return new Promise((ok) => {
      const form = new FormData(), x = this.xhr = new XMLHttpRequest();
      Object.entries(to.fields).forEach(([k, value]) => form.append(k, value));
      form.append('Content-Type', file.type || 'audio/mpeg'); form.append('file', file);
      x.open('POST', to.url, true);
      x.upload.onprogress = (e) => { if (e.lengthComputable && live()) { const pct = Math.round((e.loaded / e.total) * 100); this.setState({ pct, status: `Uploading… ${pct}%` }); } };
      x.onload = () => { this.xhr = null; const m = /<Message>([^<]*)</.exec(x.responseText || ''); ok(x.status >= 200 && x.status < 300 ? '' : m ? m[1] : `The upload failed (status ${x.status}). Please try again.`); };
      x.onerror = () => { this.xhr = null; ok('The upload failed because of a network error. Please try again.'); };
      x.onabort = () => ok('');
      x.send(form);
    });
  }
  async check(id, live) {
    try {
      const res = await fetch(API + '/status/' + id);
      if (!res.ok) throw new Error('status ' + res.status);
      const { data } = await res.json(), s = data.job_status;
      if (!live()) return;
      if (s === 'DONE') {
        const link = data.transcript_presigned_url || '';
        const text = await fetch(link).then((r) => (r.ok ? r.text() : '')).catch(() => '');
        if (live()) this.setState({ mode: 'done', step: 4, link, text });
        return;
      }
      if (s === 'FAILED') { this.fail('Transcription failed. Please try again.'); return; }
      if (s === 'WAITING_FOR_UPLOAD') this.stage(1, 'Uploading…');
      else if (s === 'CHUNKING') this.stage(2, 'Chunking…', { pct: 100 });
      else if (s === 'TRANSCRIBING') this.stage(3, 'Transcribing…', { pct: 100 });
      this.poll = setTimeout(() => this.check(id, live), POLL);
    } catch { if (live()) this.fail('Lost connection while checking the transcription. Please try again.'); }
  }
  copy = async () => {
    try { await navigator.clipboard.writeText(this.state.link || this.state.text); } catch { return; }
    this.setState({ copied: true }); clearTimeout(this.copying); this.copying = setTimeout(() => this.setState({ copied: false }), 1500);
  };
  save = () => {
    const { text, link, name } = this.state;
    if (!text && link) { window.open(link, '_blank', 'noopener'); return; }
    download(text, 'text/plain', (name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'audio') + '.txt');
  };

  render(_, { mode, step, pct, over, name, meta, status, text, error, link, shape, copied }) {
    const v = {
      pageCls: mode === 'idle' ? 't-page' : 't-page busy', ok: mode !== 'fail', is: { [mode]: true }, file: { name, meta }, status, error,
      text: text || 'Your transcript is ready to download.',
      note: mode === 'fail' ? 'Hit an error unrelated to the 5-hour cycle, file size, or audio length? Email me at' : NOTES[Math.max(0, step)],
      steps: STEPS.map((t, i) => ({ t, dot: i < 4, cls: i === step ? 't-step on' : 't-step', now: i === step ? 'step' : undefined })),
      chunks: Array.from({ length: CHUNKS }, (_, c) => ({
        cls: step >= 2 ? 't-chunk apart' : 't-chunk', bars: 1, words: 0,
        b: shape.slice(c * PER, (c + 1) * PER).map((h, k) => ({ h: Math.round(h * 78) + 4 + '%', c: step === 3 ? '#3f6db3' : ((c * PER + k) / shape.length) * 100 < pct ? 'var(--fg)' : 'var(--line)' })),
      })),
      inputRef: this.input, dropCls: over ? 't-drop over' : 't-drop',
      browse: () => this.input.current.click(),
      pick: (e) => { this.take(e.target.files[0]); e.target.value = ''; },
      over: (e) => { e.preventDefault(); if (!over) this.setState({ over: true }); }, out: () => this.setState({ over: false }),
      drop: (e) => { e.preventDefault(); this.setState({ over: false }); this.take(e.dataTransfer?.files?.[0]); },
      again: () => { this.stopAll(); this.setState(IDLE); }, copy: this.copy, save: this.save,
      saveLabel: 'Download .txt', copyLabel: copied ? 'Copied' : link ? 'Copy link' : 'Copy text',
    };
    return (
<section class={v.pageCls} style="max-width: 1120px; margin: 0 auto; padding: 0 clamp(20px, 4.5vw, 64px); padding-top: clamp(36px, 3.6vw, 52px); padding-bottom: 88px; display: flex; flex-direction: column; gap: 44px">
<div class="t-title" style="display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 20px 48px"><h1 style="flex: 1 1 min(480px, 100%); margin: 0; font-weight: 500; font-size: clamp(38px, 4.6vw, 66px); line-height: 1.04; letter-spacing: -0.035em">Sound goes in. <span style="display: inline-block; color: var(--mute)">Words come out.</span></h1><p style="flex: 0 1 400px; margin: 0; font-size: 20px; color: var(--soft)">Drop in a recording and get the transcript back, with no account.</p></div>
<div class="t-tool" style="width: 100%; max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px">
{v.ok && (<><ol class="t-steps" aria-label="Progress" style="margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; font-weight: 500; font-size: 17px">{v.steps.map((s) => (<><li class={s.cls} aria-current={s.now} style="display: flex; align-items: center; gap: inherit">{s.t}{s.dot && (<><span aria-hidden="true" style="color: var(--mute)">·</span></>)}</li></>))}</ol></>)}
{v.is.fail && (<><p style="margin: 0; text-align: center; font-weight: 600; font-size: 17px; line-height: 1.55">Failed</p></>)}
<div class="t-box" style="border: 2px solid var(--fg); border-radius: 36px; overflow: hidden">
<div class="t-body" style="padding: 30px; box-sizing: border-box; min-height: 400px; display: flex; flex-direction: column; justify-content: center">
{v.is.idle && (<><button type="button" class={v.dropCls} onClick={v.browse} onDragOver={v.over} onDragLeave={v.out} onDrop={v.drop} style="flex: 1 1 auto; width: 100%; min-height: 340px; padding: 40px 20px; border: 2px solid var(--fg); border-radius: 20px; background: transparent; color: var(--fg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px"><span style="font-weight: 500; font-size: clamp(21px, 1.9vw, 26px); line-height: 1.2; letter-spacing: -0.025em">Drop audio file here</span><span style="color: var(--soft)">or click to browse: mp3, wav, m4a</span></button></>)}
{v.is.work && (<><div style="box-sizing: border-box; min-height: 340px; padding: 26px clamp(14px, 2vw, 28px); border: 2px solid var(--fg); border-radius: 20px; display: flex; flex-direction: column; justify-content: space-between; gap: 20px"><div style="display: flex; justify-content: space-between; align-items: baseline; gap: 16px"><span style="min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500">{v.file.name}</span><span style="flex: none; font-size: 16px; color: var(--soft)">{v.file.meta}</span></div>
<div class="t-wave" aria-hidden="true" style="display: flex">{v.chunks.map((c) => (<><div class={c.cls}><div class="t-bars" style={`opacity: ${c.bars}`}>{c.b.map((b) => (<><span style={`height: ${b.h}; background: ${b.c}`} /></>))}</div><div class="t-words" style={`opacity: ${c.words}`}><span style="width: 92%" /><span style="width: 64%" /><span style="width: 80%" /></div></div></>))}</div>
<p aria-live="polite" style="margin: 0; display: flex; align-items: center; justify-content: center; gap: 12px; font-weight: 500"><span class="t-spin" aria-hidden="true" />{v.status}</p></div></>)}
{v.is.done && (<><div style="min-height: 340px; display: flex; flex-direction: column; gap: 18px"><div style="display: flex; justify-content: space-between; align-items: baseline; gap: 16px"><span style="min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500">{v.file.name}</span><span style="flex: none; font-size: 16px; color: var(--soft)">{v.file.meta}</span></div>
<div tabindex="0" role="region" aria-label="Transcript" style="flex: 1 1 auto; box-sizing: border-box; max-height: 300px; overflow-y: auto; padding: 24px clamp(18px, 2.4vw, 30px); border: 2px solid var(--fg); border-radius: 20px; font-size: 21px; line-height: 1.55; white-space: pre-line">{v.text}</div>
<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px"><button type="button" class="t-btn full" onClick={v.save}>{v.saveLabel}</button><button type="button" class="t-btn" onClick={v.copy}>{v.copyLabel}</button><button type="button" onClick={v.again} style="margin-left: auto; min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--fg); text-decoration: underline; text-underline-offset: 0.2em">Transcribe another</button></div></div></>)}
{v.is.fail && (<><div style="box-sizing: border-box; min-height: 340px; padding: 26px clamp(18px, 2.4vw, 30px); border: 2px solid var(--fg); border-radius: 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; text-align: center"><p style="margin: 0; font-size: 16px; color: var(--soft)">{v.file.name}</p><p role="alert" style="margin: 0; max-width: 560px; font-weight: 500; font-size: clamp(22px, 2.2vw, 28px); line-height: 1.3; letter-spacing: -0.015em">{v.error}</p><button type="button" class="t-btn full" onClick={v.again}>Transcribe another</button></div></>)}
<input ref={v.inputRef} type="file" accept="audio/*" aria-label="Audio file" tabindex="-1" onChange={v.pick} style="display: none" />
</div>
<p style="margin: 0; padding: 15px 24px 16px; border-top: 2px solid var(--fg); text-align: center; font-size: 16px; color: var(--soft)">{v.note}{" "}{v.is.fail && (<> <a href={`mailto:${EMAIL}`}>{EMAIL}</a></>)}</p>
</div>
</div>
</section>
    );
  }
}
