// The feather that stands in for a mouse cursor, and the parrots' eyes that follow it.
const quill = document.getElementById('feather')!, drop = document.getElementById('feather-drop')!;
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const m = { x: 0, y: 0, px: 0, angle: 0, speed: 0, hang: 0, on: false, moved: false };

const hide = () => { m.on = false; document.documentElement.classList.remove('quill'); quill.style.opacity = '0'; };

const tick = () => {
  if (!m.on) return;
  requestAnimationFrame(tick);
  const want = still.matches ? 0 : Math.max(-42, Math.min(42, (m.x - m.px) * -2.2));
  m.px = m.x;
  m.speed = (m.speed + (want - m.angle) * 0.14) * 0.8;
  m.angle = still.matches ? 0 : m.angle + m.speed;
  // near the top edge it hangs below its tip, so it is not cut off
  const hang = m.y < 66 ? 105 : 0;
  m.hang = still.matches ? hang : m.hang + (hang - m.hang) * 0.22;
  quill.style.transform = `translate(${m.x}px,${m.y}px) rotate(${(m.angle + m.hang).toFixed(1)}deg)`;
  if (!m.moved) return;
  m.moved = false;
  document.querySelectorAll<HTMLElement>('[data-look]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const dx = m.x - r.left - r.width / 2, dy = m.y - r.top - r.height / 4, d = Math.max(90, Math.hypot(dx, dy));
    el.style.setProperty('--x', (dx / d).toFixed(2));
    el.style.setProperty('--y', (dy / d).toFixed(2));
  });
};

window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  m.x = e.clientX; m.y = e.clientY; m.moved = true;
  if (m.on) return;
  m.px = m.x; m.hang = m.y < 66 ? 105 : 0; m.on = true;
  document.documentElement.classList.add('quill');
  quill.style.opacity = '1';
  requestAnimationFrame(tick);
});
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') { hide(); return; }
  if (still.matches) return;
  const at = (x: number, y: number, r: number) => `translate(${e.clientX + x}px,${e.clientY + y}px) rotate(${r}deg)`;
  drop.animate([
    { transform: at(0, -20, 0), opacity: 1 }, { transform: at(34, 30, 60), opacity: 1 },
    { transform: at(-14, 80, 10), opacity: 1 }, { transform: at(26, 140, 80), opacity: 0 },
  ], { duration: 1500, easing: 'ease-in-out' });
});
document.documentElement.addEventListener('pointerleave', hide);
export {};
