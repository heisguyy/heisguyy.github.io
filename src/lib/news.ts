const opener = document.getElementById('news-open')!, pop = document.getElementById('news-pop')!, list = document.getElementById('news-list')!;
const sheet = pop.querySelector<HTMLElement>('.sheet')!;

const toggle = (open: boolean) => {
  if (open) {
    // on very tall windows the sheet opens beside its button instead of mid-screen
    const y = window.innerHeight > 1600 ? Math.max(20, Math.round(opener.getBoundingClientRect().top - 460)) : 0;
    sheet.style.maxHeight = Math.min(600, Math.round(window.innerHeight * 0.84)) + 'px';
    pop.style.alignItems = y ? 'flex-start' : 'center';
    pop.style.paddingTop = (y || 20) + 'px';
  }
  const bar = window.innerWidth - document.documentElement.clientWidth;
  pop.hidden = !open;
  document.querySelectorAll<HTMLElement>('header, main').forEach((el) => { el.inert = open; });
  document.documentElement.style.overflow = open ? 'hidden' : '';
  document.body.style.paddingRight = open && bar > 0 ? bar + 'px' : '';
  (open ? list : opener).focus({ preventScroll: true });
};
opener.addEventListener('click', () => toggle(true));
pop.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => toggle(false)));
pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
export {};
