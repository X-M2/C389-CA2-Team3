// Each section arrives as an object that suits it and turns into its content, then folds back when it leaves:
//   Chat          a speech bubble swells into the chat window
//   Try these     a face-down deck is dealt out and turned over
//   Demo tools    a monitor switches on: a line of light opens into the screen
//   How it works  the network bursts out of the Hub
//   Safety rules  a folded barrier opens like an accordion
//   Team          ID badges drop in on lanyards and swing to rest
//
// scroll-story.js sends "story:draw" with, for each section, k (0 = object, 1 = content), leaving, and focusY
// (the middle of the visible part). Every picture is worked out from k alone, so scrolling back runs it in reverse.
// At k = 1 all inline styles are removed. Without this file the sections simply fade.

const clamp = (n) => Math.min(1, Math.max(0, n));
const mix = (a, b, t) => a + (b - a) * t;
const part = (k, from, to) => clamp((k - from) / (to - from));
const smooth = (t) => t * t * (3 - 2 * t);
const out = (t) => 1 - (1 - t) ** 3;
const PROPS = ['transform', 'transform-origin', 'translate', 'scale', 'opacity', 'clip-path', 'filter', 'z-index', '--back', '--strap'];

const sections = [...document.querySelectorAll('main > section')];
const pick = (i, sel) => [...sections[i].querySelectorAll(sel)];

function overlay(section, className, html = '') {
  const el = document.createElement('div');
  el.className = `morph-object ${className}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = html;
  section.appendChild(el);
  return el;
}

// Position inside the section, ignoring any transform in progress. Remembered until the layout changes.
let boxes = new WeakMap();
function box(el) {
  let b = boxes.get(el);
  if (b) return b;
  const section = el.closest('main > section');
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== section; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  b = { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
  boxes.set(el, b);
  return b;
}
const layoutWatcher = new ResizeObserver(() => { boxes = new WeakMap(); });
sections.forEach((s) => layoutWatcher.observe(s));
window.addEventListener('resize', () => { boxes = new WeakMap(); });

// Clip an element to a rectangle given by its centre and size, in section coordinates.
function clipTo(el, cx, cy, w, h, radius) {
  const b = box(el);
  const l = Math.max(0, cx - w / 2 - b.x);
  const t = Math.max(0, cy - h / 2 - b.y);
  const r = Math.max(0, b.x + b.w - cx - w / 2);
  const d = Math.max(0, b.y + b.h - cy - h / 2);
  el.style.clipPath = `inset(${t}px ${r}px ${d}px ${l}px round ${radius}px)`;
}

// Headings and other plain text rise into place near the end.
function settleText(els, k, from = 0.55) {
  const t = smooth(part(k, from, 1));
  for (const el of els) { el.style.opacity = t; el.style.translate = `0 ${(1 - t) * 24}px`; }
}

/* ---------------------------------------------------------------- the six transformations */

function chat() {
  const [stage] = pick(0, '.chat-stage');
  const text = pick(0, '.tool-row, .cold-note, .error-box');
  const bubble = overlay(sections[0], 'morph-bubble', '<i></i><i></i><i></i>');
  return {
    els: [stage, ...text, bubble],
    draw(k, focusY) {
      const b = box(stage);
      const t = smooth(part(k, 0.12, 1));
      const w = mix(150, b.w, t);
      const h = mix(92, b.h, smooth(part(k, 0.2, 1)));
      const cy = mix(focusY, b.cy, t);
      clipTo(stage, b.cx, cy, w, h, mix(34, 22, t));
      bubble.style.translate = `${b.cx - 75}px ${cy - 46}px`;
      bubble.style.scale = `${w / 150} ${h / 92}`;
      bubble.style.opacity = 1 - part(k, 0.15, 0.5);
      settleText(text, k, 0.75);
    },
  };
}

function deck() {
  const cards = pick(1, '.chip-group');
  const text = pick(1, 'h2, .section-lead');
  return {
    els: [...cards, ...text],
    draw(k, focusY) {
      const middle = sections[1].offsetWidth / 2;
      const last = cards.length - 1;
      cards.forEach((card, i) => {
        const b = box(card);
        const t = out(part(k, 0.08 + (last - i) * 0.05, 0.62 + (last - i) * 0.05));       // the top card goes first
        const x = (middle - b.cx + (i - last / 2) * 3) * (1 - t);
        const y = (focusY - b.cy - i * 3) * (1 - t);
        const turn = 180 * (1 - smooth(part(t, 0.25, 0.95)));
        card.style.transform = `perspective(1400px) translate(${x}px, ${y}px) rotate(${(i - last / 2) * 5 * (1 - t)}deg) rotateY(${turn}deg) scale(${mix(0.7, 1, t)})`;
        card.style.setProperty('--back', turn > 90 ? 1 : 0);
      });
      settleText(text, k);
    },
  };
}

function monitor() {
  const [screen] = pick(2, '.demo');
  const beam = overlay(sections[2], 'morph-beam');
  const flash = overlay(sections[2], 'morph-flash');
  return {
    els: [screen, beam, flash],
    draw(k, focusY) {
      const b = box(screen);
      const w = mix(6, b.w, out(part(k, 0, 0.4)));
      const open = smooth(part(k, 0.36, 1));
      const reach = Math.max(focusY - b.y, b.y + b.h - focusY);
      const h = mix(8, reach * 2, open);
      clipTo(screen, b.cx, focusY, w, h, 10);
      beam.style.translate = `${b.cx - w / 2}px ${focusY - 4}px`;
      beam.style.scale = `${w / 100} 1`;
      beam.style.opacity = 1 - part(k, 0.45, 0.7);
      flash.style.translate = `${b.x}px ${b.y}px`;
      flash.style.scale = `${b.w / 100} ${b.h / 100}`;
      const top = Math.max(0, (focusY - h / 2 - b.y) / b.h * 100);
      const bottom = Math.max(0, (b.y + b.h - focusY - h / 2) / b.h * 100);
      const side = Math.max(0, (1 - w / b.w) * 50);
      flash.style.clipPath = `inset(${top}% ${side}% ${bottom}% ${side}%)`;
      flash.style.opacity = 1 - smooth(part(k, 0.42, 0.9));
    },
  };
}

function network() {
  const [panel] = pick(3, '.diagram');
  const [hub] = pick(3, '.node-hub');
  const nodes = pick(3, '.node:not(.node-hub), .tool');
  const lines = pick(3, '.arrow, .branch, .h-arrow');
  const extras = pick(3, '.diagram-toggle, .digest-label');
  const rows = pick(3, '.tool-table, .section > p');
  const text = pick(3, ':scope > h2, :scope > .section-lead, :scope > .small');
  return {
    els: [panel, hub, ...nodes, ...lines, ...extras, ...rows, ...text],
    draw(k, focusY, leaving) {
      const p = box(panel);
      const h = box(hub);
      // Arriving, everything comes out of the Hub. Leaving, it returns to the middle of what is on screen.
      const y = leaving ? Math.min(focusY, p.y + p.h - 60) : h.cy;
      const t = smooth(part(k, 0.12, 0.8));
      const reach = Math.max(y - p.y, p.y + p.h - y) * 2;
      clipTo(panel, h.cx, y, mix(h.w + 28, p.w, t), mix(h.h + 28, reach, t), mix(24, 14, t));
      hub.style.translate = `0 ${(y - h.cy) * (1 - t)}px`;
      hub.style.scale = 1 + 0.12 * Math.sin(Math.PI * part(k, 0, 0.35));
      for (const node of nodes) {
        const b = box(node);
        const wait = Math.min(0.3, Math.hypot(b.cx - h.cx, b.cy - y) / 1600);
        const m = out(part(k, 0.12 + wait, 0.62 + wait));
        node.style.translate = `${(h.cx - b.cx) * (1 - m)}px ${(y - b.cy) * (1 - m)}px`;
        node.style.scale = mix(0.25, 1, m);
        node.style.opacity = part(m, 0, 0.4);
      }
      const drawn = smooth(part(k, 0.7, 0.98));
      for (const line of lines) {
        line.style.transformOrigin = 'top left';
        line.style.scale = line.classList.contains('arrow') ? `1 ${drawn}` : `${drawn} 1`;
        line.style.opacity = drawn ? 1 : 0;
      }
      for (const el of extras) el.style.opacity = part(k, 0.8, 1);
      settleText(rows, k, 0.5);
      settleText(text, k);
    },
  };
}

function barrier() {
  const panels = pick(4, '.safety li');
  const text = pick(4, 'h2');
  return {
    els: [...panels, ...text],
    draw(k, focusY) {
      const bs = panels.map(box);
      const middle = sections[4].offsetWidth / 2;
      const sideways = bs.every((b) => b.y === bs[0].y);
      const t = smooth(part(k, 0.08, 0.92));
      const angle = 84 * (1 - t);
      const squash = Math.cos((angle * Math.PI) / 180);
      const centre = (bs[0].cy + bs[bs.length - 1].cy) / 2;
      panels.forEach((panel, i) => {
        const b = bs[i];
        const lift = (focusY - centre) * (1 - t);
        const row = sideways ? i : [...new Set(bs.map((o) => o.y))].indexOf(b.y);
        const fold = (row % 2 ? -1 : 1) * angle;
        const x = sideways ? (middle - b.cx) * (1 - squash) : 0;
        const y = lift + (sideways ? 0 : (centre - b.cy) * (1 - squash));
        panel.style.transform = `translate(${x}px, ${y}px) perspective(1600px) rotate${sideways ? 'Y' : 'X'}(${fold}deg)`;
        panel.style.filter = `brightness(${1 - (row % 2 ? 0.16 : 0.04) * (1 - t)})`;
      });
      settleText(text, k, 0.6);
    },
  };
}

function badges() {
  const cards = pick(5, '.team li');
  const text = pick(5, 'h2');
  return {
    els: [...cards, ...text],
    draw(k) {
      cards.forEach((card, i) => {
        const b = box(card);
        const t = part(k, i * 0.05, 0.72 + i * 0.05);
        const fall = out(part(t, 0, 0.55));
        const swing = Math.cos(t * Math.PI * 3.5) * (1 - t) ** 1.5 * (i % 2 ? -1 : 1) * 16;
        card.style.transformOrigin = '50% -140px';
        card.style.transform = `translateY(${-(b.y + b.h + 160) * (1 - fall)}px) rotate(${swing}deg)`;
        card.style.zIndex = cards.length - i;            // each strap passes behind the badges above it
        card.style.setProperty('--strap', 1 - part(t, 0.8, 1));
      });
      settleText(text, k, 0.5);
    },
  };
}

/* ---------------------------------------------------------------- run */

const morphs = [chat, deck, monitor, network, barrier, badges].map((make) => ({ ...make(), busy: false }));

function clear(m) {
  for (const el of m.els) for (const p of PROPS) el.style.removeProperty(p);
  m.busy = false;
}

window.addEventListener('story:draw', (e) => {
  const states = e.detail;
  morphs.forEach((m, i) => {
    const s = states && states[i];
    if (!s || s.k >= 1) { if (m.busy) clear(m); return; }
    if (!s.showing) return;
    m.busy = true;
    m.draw(s.k, s.focusY, s.leaving);
  });
});
