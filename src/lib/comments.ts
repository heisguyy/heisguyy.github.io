import { COMMENTS } from '../config';

// Talks to Remark42 directly. Its own box is an iframe, and Brimble forbids showing its pages inside another site.
// API: https://remark42.com/docs/contributing/api/

export interface User { id: string; name: string; admin?: boolean }
export interface Comment { id: string; pid: string; text: string; user: User; time: string; delete?: boolean; pendingApproval?: boolean }
export interface Thread { comment: Comment; replies?: Thread[] }

/** The server's own rule for names. */
export const goodName = (name: string) => /^[\p{L}\d_ -]{3,64}$/u.test(name) && name === name.trim();

async function call<T>(method: string, path: string, query: Record<string, string> = {}, body?: object, again = true): Promise<T> {
  const headers: Record<string, string> = {};
  // only the site can read this token, which is how the server knows a request comes from here
  const token = await fetch(COMMENTS.host + '/session', { credentials: 'include' }).then((r) => (r.ok ? r.text() : ''));
  if (/^\w+$/.test(token)) headers['X-XSRF-Token'] = token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${COMMENTS.host}${path}?${new URLSearchParams({ site: COMMENTS.site, ...query })}`, { method, headers, credentials: 'include', body: body && JSON.stringify(body) });
  // it takes one comment every two seconds from the same address
  if (res.status === 429 && again) { await new Promise((ok) => setTimeout(ok, 2200)); return call(method, path, query, body, false); }
  if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${res.status}`), { status: res.status });
  return (res.headers.get('Content-Type') ?? '').includes('json') ? res.json() : (null as T);
}

const me = () => call<User>('GET', '/api/v1/user');
export const whoAmI = async () => ((await call<{ status: string }>('GET', '/auth/status')).status === 'logged in' ? me() : null);
export const signInByName = (user: string) => call('GET', '/auth/anonymous/login', { user, aud: COMMENTS.site }).then(me);
export const sendCode = (user: string, address: string) => call('GET', '/auth/email/login', { user, address });
export const signInByCode = (token: string) => call('GET', '/auth/email/login', { token }).then(me);
export const signOut = () => call('GET', '/auth/logout');

export const load = (url: string) => call<{ comments: Thread[] | null }>('GET', '/api/v1/find', { url, format: 'tree', sort: '+time' }).then((r) => r.comments ?? []);
export const post = (url: string, title: string, text: string, pid = '') => call<Comment>('POST', '/api/v1/comment', {}, { text, title, pid, locator: { site: COMMENTS.site, url } });
export const remove = (url: string, id: string, admin?: boolean) =>
  admin ? call('DELETE', '/api/v1/admin/comment/' + id, { url }) : call('PUT', '/api/v1/comment/' + id, { url }, { delete: true });
export const approve = (url: string, id: string) => call('PUT', `/api/v1/admin/comment/${id}/approve`, { url, approved: '1' });
