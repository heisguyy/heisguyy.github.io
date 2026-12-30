import { COMMENTS } from '../config';
import { isDark, paint } from './tone';

declare global { interface Window { remark_config?: object; REMARK42?: { changeTheme(t: string): void } } }

/** Loads Remark42 once the comments come near the screen, and keeps it in step with light and dark. */
export function showComments(url: string, title: string) {
  let dark = isDark(paint());
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    window.remark_config = {
      host: COMMENTS.host, site_id: COMMENTS.site, components: ['embed'], url, page_title: title, theme: dark ? 'dark' : 'light', default_sort: '-score',
      show_email_subscription: false, show_telegram_subscription: false, show_rss_subscription: false,
      custom_properties: { '--primary-color': '0, 0, 0', '--primary-brighter-color': '70, 70, 70', '--link-color': '0, 0, 0', '--link-hover-color': '92, 92, 92' },
      custom_properties_dark: { '--primary-color': '92, 92, 92', '--primary-brighter-color': '120, 120, 120', '--link-color': '255, 255, 255', '--link-hover-color': '190, 190, 190' },
    };
    const s = document.createElement('script');
    s.type = 'module'; s.src = COMMENTS.host + '/web/embed.mjs';
    document.head.append(s);
  }, { rootMargin: '600px' });
  seen.observe(document.getElementById('comments')!);

  const follow = (e: Event) => { dark = isDark((e as CustomEvent<number>).detail); window.REMARK42?.changeTheme(dark ? 'dark' : 'light'); };
  window.addEventListener('tone', follow);
  return () => { seen.disconnect(); window.removeEventListener('tone', follow); };
}
