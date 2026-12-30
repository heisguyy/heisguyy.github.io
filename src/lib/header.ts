import { DARK, LIGHT, hex, isDark, paint, setTone } from './tone';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const slider = $<HTMLInputElement>('tone'), menu = $('menu'), opener = $('menu-open'), closer = $('menu-close');
const output = document.querySelector<HTMLOutputElement>('output[for=tone]')!;
const flips = document.querySelectorAll<HTMLElement>('[data-flip]');

let gray = paint();
const show = () => {
  slider.value = String(gray);
  output.textContent = hex(gray);
  const word = isDark(gray) ? 'Switch to light mode' : 'Switch to dark mode';
  flips.forEach((b) => { const text = b.querySelector('[data-flip-word]'); if (text) text.textContent = word; else b.setAttribute('aria-label', word); });
};
show();
slider.addEventListener('input', () => { gray = Number(slider.value); setTone(gray); show(); });
flips.forEach((b) => b.addEventListener('click', () => { gray = isDark(gray) ? LIGHT : DARK; setTone(gray); show(); }));

const toggle = (on: boolean) => {
  menu.hidden = !on;
  document.querySelectorAll<HTMLElement>('header, main, footer, .bar').forEach((el) => { el.inert = on; });
  document.documentElement.style.overflow = on ? 'hidden' : '';
  (on ? closer : opener).focus({ preventScroll: true });
};
opener.addEventListener('click', () => toggle(true));
closer.addEventListener('click', () => toggle(false));
menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
menu.querySelectorAll('a[aria-current=page]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); toggle(false); window.scrollTo(0, 0); }));
window.matchMedia('(min-width: 701px)').addEventListener('change', () => { if (!menu.hidden) toggle(false); });
