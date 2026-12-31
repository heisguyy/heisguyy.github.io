import { useEffect, useRef, useState } from 'preact/hooks';
import * as api from '../lib/comments';

const EDIT_TIME = 5 * 60 * 1000; // the server lets people delete their own comment for this long
const day = (t) => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const why = (e, otherwise) => (e.status === 429 ? 'That was a bit fast. Wait a moment and try again.' : otherwise);

/** The comments under an essay. Remark42 stores them, and this draws them. */
export default function Comments({ url, title }) {
  const [threads, setThreads] = useState(null), [user, setUser] = useState(null), [failed, setFailed] = useState(false), [replyTo, setReplyTo] = useState(null);
  const [note, setNote] = useState(''), box = useRef(null);
  const refresh = () => api.load(url).then((t) => { setThreads(t); setFailed(false); }, () => setFailed(true));
  const start = () => { refresh(); api.whoAmI().then(setUser, () => {}); };

  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { seen.disconnect(); start(); } }, { rootMargin: '600px' });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);

  const act = (what) => what.then(() => { setNote(''); return refresh(); }, (e) => setNote(why(e, 'That didn’t work. Please try again.')));
  const posted = (c) => { setReplyTo(null); setNote(c.pendingApproval ? 'Thank you. Your comment will show once it is approved.' : 'Posted. Thank you.'); return refresh(); };
  const form = (pid) => <Form key={pid} {...{ url, title, pid, user, setUser, posted }} />;

  const show = ({ comment: c, replies }) => {
    const mine = user && c.user.id === user.id && Date.now() - Date.parse(c.time) < EDIT_TIME;
    return (
      <li key={c.id}>
        <article>
          <p class="who"><strong>{c.delete ? 'Deleted' : c.user.name}</strong> <time dateTime={c.time}>{day(c.time)}</time>{c.pendingApproval && <span>Waiting for approval</span>}</p>
          {/* the server has already cleaned this HTML */}
          {c.delete ? <p class="said">This comment was deleted.</p> : <div class="said" dangerouslySetInnerHTML={{ __html: c.text }} />}
          {!c.delete && <p class="acts">
            <button type="button" class="link" aria-expanded={replyTo === c.id} aria-label={'Reply to ' + c.user.name} onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>{replyTo === c.id ? 'Cancel' : 'Reply'}</button>
            {user?.admin && c.pendingApproval && <button type="button" class="link" onClick={() => act(api.approve(url, c.id))}>Approve</button>}
            {(user?.admin || mine) && <button type="button" class="link" onClick={() => confirm('Delete this comment?') && act(api.remove(url, c.id, user.admin))}>Delete</button>}
          </p>}
          {replyTo === c.id && form(c.id)}
        </article>
        {replies?.length > 0 && <ul class="kids">{replies.map(show)}</ul>}
      </li>
    );
  };

  return (
    <div class="rk" ref={box}>
      {user && <p class="me">Commenting as <strong>{user.name}</strong>{user.admin && ', moderator'} <button type="button" class="link" onClick={() => api.signOut().then(() => { setUser(null); return refresh(); }, () => setNote('Could not sign out. Please try again.'))}>Sign out</button>
        {user.id.startsWith('email_') && !user.admin && <details><summary>Your ID</summary><code>{user.id}</code></details>}</p>}
      {form('')}
      <p role="status" class="note">{note}</p>
      {failed ? <p>The comments could not be loaded. <button type="button" class="link" onClick={start}>Try again</button></p>
        : !threads ? <p class="quiet">Loading comments…</p>
        : threads.length ? <ul class="all">{threads.map(show)}</ul> : <p class="quiet">No comments yet. Yours could be the first.</p>}
    </div>
  );
}

/** Writes a comment or a reply. Someone new types a name, or a name and an email, in the same form. */
function Form({ url, title, pid, user, setUser, posted }) {
  const [text, setText] = useState(''), [name, setName] = useState(''), [email, setEmail] = useState(''), [code, setCode] = useState('');
  const [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const area = useRef(null), codeBox = useRef(null);
  useEffect(() => { if (pid) area.current.focus(); }, []);
  useEffect(() => { if (sent) codeBox.current?.focus(); }, [sent]);

  const go = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!text.trim()) { setError('Write something first.'); area.current.focus(); return; }
    if (!user && !sent && !api.goodName(name.trim())) { setError('Names need 3 to 64 letters, numbers, spaces or hyphens.'); return; }
    setBusy(true); setError('');
    let step = '';
    try {
      if (!user) {
        if (email.trim() && !sent) { step = 'The email could not be sent. Check the address, or leave it empty.'; await api.sendCode(name.trim(), email.trim()); setSent(true); return; }
        step = sent ? 'That code didn’t work. Copy all of it, or ask for a new one.' : 'That name can’t be used. Try another.';
        setUser(await (sent ? api.signInByCode(code.trim()) : api.signInByName(name.trim())));
      }
      step = 'Your comment could not be posted. Please try again.';
      const c = await api.post(url, title, text.trim(), pid);
      setText(''); setSent(false); setCode('');
      await posted(c);
    } catch (err) {
      if (user && err.status === 401) setUser(null);
      setError(user && err.status === 401 ? 'You were signed out. Add your name and post again.' : why(err, step));
    } finally { setBusy(false); }
  };

  return (
    <form class="box" onSubmit={go} novalidate>
      <textarea ref={area} aria-label={pid ? 'Your reply' : 'Your comment'} placeholder={pid ? 'Your reply here' : 'Your comment here'} maxLength={2048} value={text} onInput={(e) => setText(e.target.value)} />
      {!user && (sent
        ? <div class="fields" key="code"><label>Code from the email<input ref={codeBox} autoComplete="one-time-code" value={code} onInput={(e) => setCode(e.target.value)} /></label>
            <p class="quiet">Sent to {email.trim()}. Check spam too. <button type="button" class="link" onClick={() => { setSent(false); setCode(''); setError(''); }}>Change it or send again</button></p></div>
        : <div class="fields" key="name"><label>Name<input autoComplete="name" maxLength={64} value={name} onInput={(e) => setName(e.target.value)} /></label>
            <label><span>Email <span class="quiet">(optional, never shown)</span></span><input type="email" autoComplete="email" value={email} onInput={(e) => setEmail(e.target.value)} /></label></div>)}
      <div class="send"><p role="alert">{error}</p><button type="submit" class="go2" aria-disabled={busy}>{busy ? 'One moment…' : !user && email.trim() && !sent ? 'Email me a code' : pid ? 'Reply' : 'Post'}</button></div>
    </form>
  );
}
