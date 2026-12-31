import type { Page } from '@playwright/test';

/** A stand-in for the comments server, with one comment already there. */
export async function remark(page: Page) {
  let user: object | null = null, n = 1;
  const make = (text: string, pid = '', by: object = { id: 'email_1', name: 'Ada' }) => ({ comment: { id: 'c' + n++, pid, text: `<p>${text}</p>`, user: by, time: new Date().toISOString() }, replies: [] as any[] });
  const threads = [make('First!')];
  await page.route('http://localhost:8088/**', async (route) => {
    const req = route.request(), url = new URL(req.url()), q = url.searchParams;
    const send = (body: unknown, status = 200) => route.fulfill({ status, contentType: typeof body === 'string' ? 'text/plain' : 'application/json', body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'Access-Control-Allow-Origin': 'http://localhost:4329', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'content-type,x-xsrf-token', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE' } });
    if (req.method() === 'OPTIONS') return send('');
    if (url.pathname === '/session') return send(user ? 'token1' : '');
    if (url.pathname === '/auth/status') return send({ status: user ? 'logged in' : 'not logged in' });
    if (url.pathname === '/auth/logout') { user = null; return send({}); }
    if (url.pathname === '/auth/anonymous/login') { user = { id: 'anonymous_1', name: q.get('user') }; return send(user); }
    if (url.pathname === '/auth/email/login') {
      if (q.has('address')) return send({});
      if (q.get('token') !== 'good-code') return send({ error: 'no' }, 403);
      user = { id: 'email_2', name: 'Grace' }; return send(user);
    }
    if (url.pathname === '/api/v1/find') return send({ comments: threads });
    if (req.headers()['x-xsrf-token'] !== 'token1') return send({ error: 'no token' }, 401);
    if (url.pathname === '/api/v1/user') return send(user);
    const { text, pid } = req.postDataJSON(), c = make(text, pid, user!);
    (pid ? threads.find((t) => t.comment.id === pid)!.replies : threads).push(c);
    return send(c.comment, 201);
  });
}
