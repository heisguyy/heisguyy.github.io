// Short silent films. Each loads when it first comes into view, and its captions follow the clock.
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll<HTMLVideoElement>('video[data-film]').forEach((film) => {
  const captions = [...film.parentElement!.querySelectorAll<HTMLElement>('[data-at]')];
  if (still.matches) { film.style.display = 'none'; captions.forEach((c) => { c.style.opacity = '1'; }); return; }
  let timer = 0;
  const caption = () => captions.forEach((c) => {
    const [from, to] = c.dataset.at!.split(',').map(Number);
    c.style.opacity = film.currentTime >= from && film.currentTime < to ? '1' : '0';
  });
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (!entry.isIntersecting) { film.pause(); return; }
    if (!film.src) film.src = film.dataset.film!;
    film.play().catch(() => { /* the still picture underneath stays */ });
    if (captions.length) timer = window.setInterval(caption, 80);
  }, { rootMargin: '200px' }).observe(film);
});
export {};
