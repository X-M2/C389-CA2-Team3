// Shows the page one section at a time. Scrolling fades the current section away and brings in the next.
// A section taller than the screen scrolls to its end first. Without this file, or under "reduce motion",
// the page is an ordinary scrolling page.
//
// How it works: every section is at least one screen tall and position: sticky, so it holds still once its end is
// reached. While the next section travels up, the current one fades out, then the next fades in. As soon as a wheel or
// key press starts a change, glide() carries it through in one movement.

const root = document.documentElement;
const main = document.getElementById('main');
const header = document.querySelector('.site-header');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...main.querySelectorAll(':scope > section')].map((el) => ({ el, start: 0, end: 0 }));
const clamp = (n) => Math.min(1, Math.max(0, n));

let on = false;
let current = -1;
let lastY = 0;
let direction = 1;
let settledTo = null;
let gliding = 0;            // the running animation frame, or 0
let lastInput = 0;          // when the wheel or a key was last used
let lastWheel = 0;
let ignoreWheelUntil = 0;
let touching = false;

/* ---------------------------------------------------------------- chapter dots */

const nav = document.createElement('nav');
nav.className = 'story-nav';
nav.setAttribute('aria-label', 'Sections');
scenes.forEach((scene, i) => {
  const heading = scene.el.querySelector('h2');
  const button = document.createElement('button');
  button.type = 'button';
  button.title = heading ? heading.textContent : 'Chat';
  button.setAttribute('aria-label', button.title);
  button.addEventListener('click', () => goTo(i));
  nav.appendChild(button);
});

/* ---------------------------------------------------------------- layout and drawing */

// For each section: `start` is the scroll position where it is in place, `end` where it begins to leave.
function measure() {
  if (!on) return;
  const top = header.offsetHeight;
  root.style.setProperty('--stage', `${window.innerHeight - top}px`);
  let y = main.getBoundingClientRect().top + window.scrollY;
  for (const s of scenes) {
    const height = s.el.offsetHeight;
    s.start = y - top;
    s.end = y + height - window.innerHeight;
    s.el.style.top = `${window.innerHeight - height}px`;
    y += height;
  }
  draw();
}

// How far section i has been replaced by the next one, from 0 to 1.
function leaving(i) {
  if (i < 0) return 1;
  if (i >= scenes.length - 1) return 0;
  return clamp((window.scrollY - scenes[i].end) / (scenes[i + 1].start - scenes[i].end));
}

const ease = (t) => t * t * (3 - 2 * t);

function draw() {
  if (!on) return;
  const stage = window.innerHeight - header.offsetHeight;
  let now = 0;
  const states = scenes.map(({ el, start, end }, i) => {
    const out = leaving(i);
    const arrived = leaving(i - 1);
    if (arrived >= 0.5) now = i;
    // The first part of the change folds the old section away; the rest unfolds the new one (see morphs.js).
    const k = out ? 1 - clamp((out - 0.01) / 0.44) : clamp((arrived - 0.42) / 0.56);
    const opacity = out ? 1 - clamp((out - 0.38) / 0.12) : clamp((arrived - 0.38) / 0.12);
    el.style.opacity = opacity;
    // A finished section is parked above the screen, so its own animations pause and it cannot be clicked.
    if (out === 1) el.style.transform = `translateY(${-el.offsetHeight - window.innerHeight}px)`;
    // The new section is held in its final place while it unfolds, instead of travelling up the screen.
    else if (!out && arrived < 1) el.style.transform = `translateY(${-(1 - arrived) * stage}px)`;
    else el.style.transform = '';
    const within = end > start ? clamp((window.scrollY - start) / (end - start)) : 0;
    const focusY = out ? el.offsetHeight - stage / 2 : stage / 2;
    return { k, leaving: out > 0, showing: opacity > 0, focusY, opacity: Math.min(1 - ease(clamp(out / 0.8)), i ? ease(clamp((arrived - 0.2) / 0.8)) : 1), shift: (1 - arrived) - out - within * 0.2 };
  });
  window.dispatchEvent(new CustomEvent('story:draw', { detail: states }));   // for scenery.js and morphs.js
  if (now !== current) {
    current = now;
    scenes.forEach(({ el }, i) => { el.style.pointerEvents = i === now ? '' : 'none'; });
    [...nav.children].forEach((b, i) => {
      if (i === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  }
}

function stopGlide() {
  cancelAnimationFrame(gliding);
  gliding = 0;
}

// One continuous, eased scroll. Longer trips take a little longer, up to a limit.
function glide(target) {
  stopGlide();
  const from = window.scrollY;
  const distance = Math.min(target, root.scrollHeight - window.innerHeight) - from;
  if (Math.abs(distance) < 1) return;
  const duration = Math.min(2800, 1500 + Math.abs(distance) * 0.15);
  let began = null;
  const step = (time) => {
    if (began === null) began = time;
    const t = clamp((time - began) / duration);
    const k = (1 - Math.cos(Math.PI * t)) / 2;
    window.scrollTo({ top: from + distance * k, behavior: 'instant' });
    if (t < 1) { gliding = requestAnimationFrame(step); return; }
    gliding = 0;
    ignoreWheelUntil = performance.now() + 500;
  };
  gliding = requestAnimationFrame(step);
}

function goTo(i, y = scenes[i].start) {
  glide(Math.ceil(y));
}

/* ---------------------------------------------------------------- input */

function onScroll() {
  if (window.scrollY !== lastY) direction = window.scrollY > lastY ? 1 : -1;
  lastY = window.scrollY;
  draw();
  // Wheel and keys: carry the change through at once. Touch and the scroll bar wait until they are let go.
  if (!gliding && !touching && performance.now() - lastInput < 400) settle(true);
}

// While a change is running the wheel is ignored, and so is the tail of a trackpad flick just after it.
function onWheel(e) {
  if (!on || e.ctrlKey) return;
  const now = performance.now();
  const sameGesture = now - lastWheel < 90;
  lastWheel = now;
  if (gliding || (sameGesture && now < ignoreWheelUntil)) { e.preventDefault(); return; }
  ignoreWheelUntil = 0;
  lastInput = now;
}

// Never rest between two sections: finish the change in the direction the person was scrolling.
function settle(early = false) {
  if (!on || gliding || touching) return;
  const i = scenes.findIndex((s, n) => leaving(n) > 0.005 && leaving(n) < 0.995);
  if (i < 0) { settledTo = null; return; }
  // A small nudge is enough. It is measured in pixels, because one wheel notch is a tiny share of a tall window.
  const gone = window.scrollY - scenes[i].end;
  const left = scenes[i + 1].start - window.scrollY;
  const forward = direction > 0 ? gone > 30 : left < 30;
  if (early && forward !== direction > 0) return;      // not nudged far enough yet
  const target = forward ? Math.ceil(scenes[i + 1].start) : Math.floor(scenes[i].end);
  // If the last attempt ended here without arriving, leave the page alone instead of trying for ever.
  if (settledTo && settledTo.target === target && Math.abs(settledTo.from - window.scrollY) < 30) return;
  settledTo = { target, from: window.scrollY };
  glide(target);
}

// Keyboard users can Tab into a section that is not showing: bring it, and the focused control, into place.
function onFocus(e) {
  if (!on) return;
  const i = scenes.findIndex((s) => s.el.contains(e.target));
  if (i < 0 || i === current) return;
  const s = scenes[i];
  let inside = 0;           // measured from the layout, because the section may be folded away
  for (let n = e.target; n && n !== s.el; n = n.offsetParent) inside += n.offsetTop;
  goTo(i, Math.max(s.start, Math.min(s.end, s.start + inside - window.innerHeight / 2)));
}

/* ---------------------------------------------------------------- start and stop */

function set(active) {
  on = active;
  root.classList.toggle('story', on);
  // The matching styles are essential. If the browser has an old styles.css, stay an ordinary page.
  if (on && getComputedStyle(scenes[0].el).position !== 'sticky') {
    console.warn('scroll-story.js: styles.css is out of date, so section-by-section scrolling is off. Reload with Ctrl+Shift+R.');
    on = false;
    root.classList.remove('story');
  }
  nav.hidden = !on;
  current = -1;
  if (on) measure();
  else for (const { el } of scenes) for (const p of ['top', 'opacity', 'transform', 'pointer-events']) el.style.removeProperty(p);
  if (!on) { stopGlide(); window.dispatchEvent(new CustomEvent('story:draw', { detail: null })); }
}

document.body.appendChild(nav);
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('wheel', onWheel, { passive: false });
window.addEventListener('keydown', () => { lastInput = performance.now(); });
let timer = null;
const later = () => { clearTimeout(timer); timer = setTimeout(settle, 180); };
window.addEventListener('scroll', later, { passive: true });
window.addEventListener('touchstart', () => { touching = true; stopGlide(); }, { passive: true });
for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, () => { touching = false; later(); });
// Holding the scroll bar counts as touching. Presses on the page itself do not.
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.clientX >= root.clientWidth) { touching = true; stopGlide(); } });
window.addEventListener('pointerup', () => { if (touching) { touching = false; later(); } });
main.addEventListener('focusin', onFocus);
document.querySelector('.skip-link').addEventListener('click', () => { if (on) goTo(0); });
window.addEventListener('resize', measure);
const sizes = new ResizeObserver(measure);
for (const { el } of scenes) sizes.observe(el);
window.addEventListener('beforeprint', () => set(false));
window.addEventListener('afterprint', () => set(!reduce.matches));
reduce.addEventListener('change', () => set(!reduce.matches));
set(!reduce.matches);
