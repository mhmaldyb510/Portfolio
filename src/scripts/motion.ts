// Each terminal window "runs" once, when it scrolls into view: its command types,
// then its output prints. Also the navigation progress and the card highlight.
const root = document.documentElement;

function type(el: HTMLElement) {
  return new Promise<void>((done) => {
    const text = el.textContent ?? '';
    const typed = document.createElement('span');
    const rest = document.createElement('span');
    typed.className = 'caret';
    // The untyped rest is invisible but keeps its place, so nothing moves.
    rest.style.visibility = 'hidden';
    el.replaceChildren(typed, rest);
    el.removeAttribute('data-cmd');
    el.setAttribute('data-typing', '');

    const duration = Math.min(600, text.length * 40);
    let start: number | undefined;
    requestAnimationFrame(function frame(now) {
      start ??= now;
      const length = Math.ceil(text.length * Math.min(1, (now - start) / duration));
      typed.textContent = text.slice(0, length);
      rest.textContent = text.slice(length);
      if (length < text.length) {
        requestAnimationFrame(frame);
        return;
      }
      el.textContent = text;
      el.removeAttribute('data-typing');
      done();
    });
  });
}

function print(items: HTMLElement[], step: number) {
  let line = 0;
  items.forEach((item) => {
    // An image scans in alongside the text; lines follow one another.
    const scan = item.dataset.print === 'scan';
    item.removeAttribute('data-print');
    item.animate(
      scan
        ? [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }]
        : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: scan ? 700 : 250, delay: scan ? 0 : line++ * step, easing: 'ease-out', fill: 'backwards' },
    );
  });
}

async function run(block: HTMLElement) {
  const command = block.querySelector<HTMLElement>('[data-cmd]');
  if (command) await type(command);
  print([...block.querySelectorAll<HTMLElement>('[data-print]')], Number(block.dataset.run));
}

if (root.classList.contains('motion')) {
  root.dataset.motionReady = '';
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        run(target as HTMLElement);
      }
    },
    // Far enough in to be watched. Capped, so the last window on a tall screen still gets there.
    { rootMargin: `0px 0px -${Math.min(180, Math.round(innerHeight / 4))}px 0px` },
  );
  document.querySelectorAll('[data-run]').forEach((block) => observer.observe(block));
}

// Reading progress, and which section "you are here".
const links = [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="/#"]')]
  .map((link) => ({ link, section: document.getElementById(link.hash.slice(1)) }))
  .filter((item) => item.section);
let queued = false;

function track() {
  queued = false;
  const max = root.scrollHeight - innerHeight;
  root.style.setProperty('--progress', String(max > 0 ? Math.min(1, scrollY / max) : 0));
  let current = links.filter(({ section }) => section!.getBoundingClientRect().top <= innerHeight * 0.4).at(-1);
  // The last section may be too short to ever reach that line.
  if (max > 0 && scrollY >= max - 2) current = links.at(-1);
  for (const item of links) {
    if (item === current) item.link.setAttribute('aria-current', 'true');
    else item.link.removeAttribute('aria-current');
  }
}

function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(track);
}
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
track();

// The card border lights up where the pointer is.
document.querySelectorAll<HTMLElement>('.card').forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const box = card.getBoundingClientRect();
    card.style.setProperty('--x', `${event.clientX - box.left}px`);
    card.style.setProperty('--y', `${event.clientY - box.top}px`);
  });
});
