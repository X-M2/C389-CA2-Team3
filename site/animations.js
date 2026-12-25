// Page animation. Everything here is decorative: if a library cannot load, or the person prefers reduced motion,
// the page looks and works exactly as it does without this file. Nothing here sends a request to the webhook.
//
//   Motion     (github.com/motiondivision/motion)    scroll reveals, press feedback, test log
//   Anime.js   (github.com/juliangarnier/anime)      the message travelling through the "How it works" diagram
//   Lottie     (github.com/airbnb/lottie-web)        the tick drawn in the "Copied" message
//   Magic UI   (github.com/magicuidesign/magicui)    Border Beam and Magic Card, rewritten here in CSS because
//                                                    the originals are React components

const MOTION_JS = 'https://cdn.jsdelivr.net/npm/motion@15.0.3/dist/motion.js';
const ANIME_JS = 'https://cdn.jsdelivr.net/npm/animejs@5.1.0/dist/bundles/anime.esm.min.js';
const LOTTIE_JS = 'https://cdn.jsdelivr.net/npm/lottie-web@5.13.0/build/player/lottie_light.min.js';

const $ = (id) => document.getElementById(id);
const all = (sel) => [...document.querySelectorAll(sel)];
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reduceQuery.matches;

/* ---------------------------------------------------------------- Border Beam: only while a chat reply is pending */

function setupBeam() {
  const beam = document.createElement('div');
  beam.className = 'border-beam';
  beam.setAttribute('aria-hidden', 'true');
  beam.appendChild(document.createElement('span'));
  document.querySelector('.chat-shell').appendChild(beam);

  let pending = 0;
  window.addEventListener('agent:request', () => { pending += 1; beam.classList.add('is-on'); });
  window.addEventListener('agent:settled', () => {
    pending = Math.max(0, pending - 1);
    if (!pending) beam.classList.remove('is-on');
  });
}

/* ---------------------------------------------------------------- Magic Card: a soft light that follows the pointer */

function setupSpotlight() {
  if (!window.matchMedia('(hover: hover)').matches) return;
  for (const card of all('.chip-group, .safety li, .team li')) {
    card.classList.add('spotlight');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
}

/* ---------------------------------------------------------------- Motion */

async function setupMotion() {
  await import(MOTION_JS);           // a classic bundle: it sets window.Motion
  const { animate, inView, press } = window.Motion;

  // Scroll reveals. Only things still below the screen are hidden, and only now that Motion has loaded,
  // so content never disappears in front of the reader or stays hidden after a failed download.
  const waiting = new Set();
  const show = (el) => { waiting.delete(el); el.style.opacity = ''; el.style.transform = ''; };
  const showAll = () => [...waiting].forEach(show);

  const reveal = (els) => {
    els.forEach((el, i) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      waiting.add(el);
      el.style.opacity = '0';
      inView(el, () => {
        if (!waiting.has(el)) return;
        animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.5, delay: Math.min(i, 5) * 0.06, ease: [0.22, 1, 0.36, 1] })
          .finished.then(() => show(el), () => show(el));
      }, { amount: 0.1 });
    });
  };
  // scroll-story.js already fades whole sections in, so the smaller reveals are only for the ordinary page.
  const story = document.documentElement.classList.contains('story');
  for (const section of story ? [] : all('main .section')) {
    reveal([...section.querySelectorAll(':scope > h2, :scope > .section-lead, :scope > .demo, :scope > .diagram, :scope > .table-scroll')]);
    reveal([...section.querySelectorAll('.chip-group, .safety li, .team li')]);
  }
  window.addEventListener('beforeprint', showAll);
  reduceQuery.addEventListener('change', () => { if (reduced()) showAll(); });

  // Press feedback on buttons.
  press('.chip, .btn', (el) => {
    if (reduced()) return undefined;
    animate(el, { scale: 0.95 }, { duration: 0.1 });
    return () => animate(el, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 18 });
  });

  // Tools used: each chip drops out of the chat and springs into the row, one after another.
  window.addEventListener('agent:tools', () => {
    if (reduced()) return;
    all('#tool-row-chips .tool').forEach((chip, i) => {
      animate(chip, { opacity: [0, 1] }, { duration: 0.15, delay: i * 0.16 });
      animate(chip, { y: [-34, 0], scale: [0.5, 1] }, { type: 'spring', stiffness: 380, damping: 17, delay: i * 0.16 });
    });
  });

  // Demo tools: each new log entry slides in.
  new MutationObserver((records) => {
    if (reduced()) return;
    for (const r of records) for (const n of r.addedNodes) animate(n, { opacity: [0, 1], y: [-10, 0] }, { duration: 0.3 });
  }).observe($('log'), { childList: true });
}

/* ---------------------------------------------------------------- Anime.js: a message travels through the diagram */

// Each route is one the real workflow can take: tool, spoke, then the store that spoke uses.
const ROUTES = [
  ['log_expense', 'Logger', ['Google Sheets']],
  ['summarise_spending', 'Analyst', ['Google Sheets']],
  ['budget_advice', 'Coach', ['Google Sheets']],
  ['notes', 'Notes', ['Google Sheets', 'Vector store']],
  ['delete_expense', 'Delete', ['Google Sheets']],
];

async function setupDiagram() {
  const { createTimeline } = await import(ANIME_JS);
  const diagram = document.querySelector('.diagram');
  const flow = diagram.querySelector('.flow');
  const find = (sel, name) => [...flow.querySelectorAll(sel)].find((el) => el.textContent.trim().startsWith(name));

  const dots = [...flow.querySelectorAll('.arrow')].map((arrow) => {
    const dot = document.createElement('span');
    dot.className = 'packet';
    arrow.appendChild(dot);
    return dot;
  });
  const page = flow.querySelector('.node-page');
  const hub = flow.querySelector('.node-hub');
  const log = flow.querySelector('.node-side');

  const clear = () => flow.querySelectorAll('.is-lit').forEach((el) => el.classList.remove('is-lit'));
  let timeline = null;
  let next = 0;
  let visible = false;
  let paused = false;

  // After a chat reply, show the routes that message really took before going back to the tour.
  let asked = [];
  window.addEventListener('agent:tools', (e) => {
    asked = e.detail.map((name) => ROUTES.find(([tool]) => tool === name)).filter(Boolean);
    if (!asked.length || paused) return;
    if (timeline) { timeline.pause(); dots.forEach((dot) => { dot.style.opacity = 0; }); }
    clear();
    timeline = null;
    sync();
  });

  const play = () => {
    const [tool, spoke, stores] = asked.shift() || ROUTES[next++ % ROUTES.length];
    const stops = [[page], [hub], [find('.tool', tool)], [find('.node-spoke', spoke)], stores.map((s) => find('.node-store', s))];
    clear();
    timeline = createTimeline({ onComplete: () => { if (!paused) play(); } });
    stops.forEach((els, i) => {
      const at = i * 750;
      timeline.call(() => els.forEach((el) => el.classList.add('is-lit')), at);
      timeline.add(els, { scale: [1, 1.07, 1], duration: 420, ease: 'inOutSine' }, at);
      if (dots[i]) {
        timeline.add(dots[i], { translateY: ['-4px', '1.5rem'], opacity: [0, 1, 1, 0], duration: 480, ease: 'inOutQuad' }, at + 300);
      }
    });
    timeline.call(() => log.classList.add('is-lit'), 1000);
    timeline.call(clear, 5000);
    timeline.call(() => {}, 5500);
  };

  const sync = () => {
    if (visible && !paused && !document.hidden && !reduced()) {
      if (timeline) timeline.resume(); else play();
    } else if (timeline) {
      timeline.pause();
    }
  };

  // Movement that repeats needs a way to stop it (WCAG 2.2.2).
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn diagram-toggle';
  button.textContent = 'Pause animation';
  button.addEventListener('click', () => {
    paused = !paused;
    button.textContent = paused ? 'Play animation' : 'Pause animation';
    sync();
  });
  diagram.prepend(button);

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.2 }).observe(flow);
  document.addEventListener('visibilitychange', sync);
  reduceQuery.addEventListener('change', () => { button.hidden = reduced(); if (reduced()) clear(); sync(); });
}

/* ---------------------------------------------------------------- Lottie: the "Copied" tick */

const still = (k) => ({ a: 0, k });
const drawOn = (from, to) => ({
  ty: 'tm', s: still(0), o: still(0), m: 1,
  e: { a: 1, k: [{ t: from, s: [0], i: { x: [0.3], y: [1] }, o: { x: [0.4], y: [0] } }, { t: to, s: [100] }] },
});
const stroke = { ty: 'st', c: still([0.12, 0.56, 0.49, 1]), o: still(100), w: still(5), lc: 2, lj: 2 };
const place = { ty: 'tr', p: still([24, 24]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) };
const TICK = {
  v: '5.7.0', fr: 60, ip: 0, op: 40, w: 48, h: 48, assets: [],
  layers: [{
    ty: 4, ind: 1, ip: 0, op: 41, st: 0, sr: 1, bm: 0,
    ks: { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) },
    shapes: [
      { ty: 'gr', it: [{ ty: 'el', p: still([0, 0]), s: still([38, 38]) }, drawOn(0, 24), stroke, place] },
      {
        ty: 'gr',
        it: [
          { ty: 'sh', ks: still({ c: false, v: [[-9, 1], [-3, 7], [9, -6]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }) },
          drawOn(16, 36), stroke, place,
        ],
      },
    ],
  }],
};

async function setupTick() {
  await import(LOTTIE_JS);           // a classic bundle: it sets window.lottie
  let current = null;
  window.addEventListener('page:toast', (e) => {
    if (current) { current.destroy(); current = null; }
    if (!e.detail.copied || reduced()) return;
    const icon = document.createElement('span');
    icon.className = 'toast-tick';
    icon.setAttribute('aria-hidden', 'true');
    $('toast').prepend(icon);
    // Lottie edits its data and tells shapes apart by object identity. Each run needs a fresh copy, and it must be a
    // JSON one: structuredClone would keep `stroke` and `place` shared between the circle and the tick.
    const animationData = JSON.parse(JSON.stringify(TICK));
    current = window.lottie.loadAnimation({ container: icon, renderer: 'svg', loop: false, autoplay: true, animationData });
  });
}

/* ---------------------------------------------------------------- start */

if (!reduced()) {
  setupBeam();
  setupSpotlight();
  for (const setup of [setupMotion, setupDiagram, setupTick]) {
    setup().catch((err) => console.warn(`${setup.name}: animation skipped.`, err));
  }
}
