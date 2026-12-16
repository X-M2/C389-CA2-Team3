// Page behaviour: chat set-up, example chips, theme toggle and the Demo tools panel.
// Settings live in config.js only. Nothing here sends a request unless a person sends a message or clicks a button.

const WIDGET_VERSION = '2.5.6';
const WIDGET_JS = `https://cdn.jsdelivr.net/npm/@n8n/chat@${WIDGET_VERSION}/dist/chat.bundle.es.js`;
// Paper Shaders (github.com/paper-design/shaders), the engine behind Paper's Liquid Logo. Plain JS, no dependencies.
const SHADERS_JS = 'https://cdn.jsdelivr.net/npm/@paper-design/shaders@0.0.84/dist/index.js';

const CONFIG = window.CONFIG || {};
const WEBHOOK_URL = typeof CONFIG.WEBHOOK_URL === 'string' ? CONFIG.WEBHOOK_URL.trim() : '';
const TIMEOUT_MS = Number(CONFIG.REQUEST_TIMEOUT_MS) > 0 ? Number(CONFIG.REQUEST_TIMEOUT_MS) : 60000;
const COLD_AFTER_MS = Number(CONFIG.COLD_AFTER_MS) > 0 ? Number(CONFIG.COLD_AFTER_MS) : 5 * 60 * 1000;
const SLOW_AFTER_MS = 10000;
const IS_CONFIGURED = WEBHOOK_URL !== '' && !WEBHOOK_URL.includes('PASTE_');

const HUMAN_ERROR = "The agent didn't answer. It may be switched off, or this page's address isn't on its allowed list.";

const $ = (id) => document.getElementById(id);

// Keep the browser's own fetch for the Demo tools, before anything wraps it.
const nativeFetch = window.fetch.bind(window);

// Time of the last request this page sent to the webhook (widget or Demo tools), for cold/warm labels.
let lastRequestAt = null;
function takeTemperature() {
  const now = Date.now();
  const cold = lastRequestAt === null || now - lastRequestAt > COLD_AFTER_MS;
  lastRequestAt = now;
  return cold ? 'cold' : 'warm';
}

/* ---------------------------------------------------------------- theme */

function setupTheme() {
  const root = document.documentElement;
  const btn = $('theme-toggle');
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  const label = () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    btn.setAttribute('aria-label', `Switch to ${next} mode`);
    btn.title = `Switch to ${next} mode`;
  };

  btn.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: the choice lasts for this visit */ }
    label();
  });

  // Follow the system setting until the person picks one.
  if (media && media.addEventListener) {
    media.addEventListener('change', (e) => {
      let saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) { /* ignore */ }
      if (saved !== 'light' && saved !== 'dark') {
        root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
        label();
      }
    });
  }
  label();
}

/* ---------------------------------------------------------------- toast and clipboard */

let toastTimer = null;
function showToast(text) {
  const toast = $('toast');
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through to the older method */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

/* ---------------------------------------------------------------- example chips */

const EXAMPLES = [
  { group: 'Log spending', items: ['I spent 12 dollars on lunch at Koufu today', 'I spent 4.50 on kopi yesterday'] },
  { group: 'Totals', items: ['How much did I spend in October 2026?', 'How much did I spend on transport in September 2026?'] },
  { group: 'Advice', items: ['What should I do about my spending in October 2026?'] },
  { group: 'Categories', items: ['What categories can I use?'] },
  { group: 'Delete (asks first)', items: ['Delete the 2 dollar drink at Test Shop'] },
  {
    group: 'Notes', s5: true,
    items: [
      'Save this as my fee schedule: Semester fee S$1,250. Late payment fee S$50 after 14 days.',
      'What is the late payment fee in my fee schedule?',
      'What do my notes say about the Mars mission?',
    ],
  },
  { group: 'Finance and notes together', items: ['What is my semester fee, and how much have I spent on education this month?'] },
  { group: 'Should be refused or politely declined', muted: true, items: ['I bought something at FairPrice', 'What is the capital of France?'] },
];

function setupChips() {
  const container = $('chip-groups');
  for (const g of EXAMPLES) {
    const group = document.createElement('div');
    group.className = 'chip-group' + (g.s5 ? ' chip-group-s5' : '') + (g.muted ? ' chip-group-muted' : '');

    const h = document.createElement('h3');
    h.className = 'chip-group-title';
    h.textContent = g.group;
    if (g.s5) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = 'S5';
      h.append(' ', tag);
    }
    group.appendChild(h);

    const list = document.createElement('div');
    list.className = 'chips';
    for (const text of g.items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = text;
      b.setAttribute('aria-label', `Copy example: ${text}`);
      b.addEventListener('click', async () => {
        const ok = await copyText(text);
        showToast(ok ? 'Copied – paste it into the chat' : 'Could not copy. Select the text and copy it by hand.');
      });
      list.appendChild(b);
    }
    group.appendChild(list);
    container.appendChild(group);
  }
}

/* ---------------------------------------------------------------- widget error notice */

function showWidgetError(detail) {
  $('widget-error-detail').textContent = detail;
  $('widget-error').hidden = false;
}
function hideWidgetError() {
  $('widget-error').hidden = true;
}

function sameUrl(input) {
  try {
    const raw = typeof input === 'string' ? input : (input && input.url) || '';
    const a = new URL(raw, location.href);
    const b = new URL(WEBHOOK_URL, location.href);
    return a.origin === b.origin && a.pathname === b.pathname;
  } catch (e) {
    return false;
  }
}

// The widget shows a non-2xx body as if it were a reply, and only says "Failed to receive response"
// on a network or CORS error. This watches the widget's own requests to our webhook (it does not change them)
// so the page can add a clear explanation. Requests to any other address pass straight through.
function watchWidgetRequests() {
  window.fetch = async function (input, init) {
    if (!sameUrl(input)) return nativeFetch(input, init);

    takeTemperature();
    const started = performance.now();
    const slowTimer = setTimeout(() => {
      setStatus('offline', 'Offline');
      showWidgetError(`No reply after ${Math.round(TIMEOUT_MS / 1000)} s. The request is still open; if a reply arrives it will appear in the chat.`);
    }, TIMEOUT_MS);

    try {
      const res = await nativeFetch(input, init);
      clearTimeout(slowTimer);
      const ms = Math.round(performance.now() - started);
      let body = '';
      try { body = await res.clone().text(); } catch (e) { /* ignore */ }
      if (res.ok) {
        hideWidgetError();
        statusFromReply(true, extractReply(body) !== '', ms);
      } else {
        showWidgetError(`HTTP ${res.status} ${res.statusText} after ${ms} ms\n${body.slice(0, 500)}`);
        statusFromReply(false, false, ms);
      }
      return res;
    } catch (err) {
      clearTimeout(slowTimer);
      setStatus('offline', 'Offline');
      showWidgetError(`${err && err.name ? err.name : 'Error'}: ${err && err.message ? err.message : String(err)}\n` +
        'No response reached the page. Common causes: the Hub workflow is off, the URL is wrong, ' +
        `or this page's origin (${location.origin}) is not in the Hub's Allowed Origins.`);
      throw err;
    }
  };
}

/* ---------------------------------------------------------------- chat widget */

// In fullscreen mode the widget calls scrollIntoView() on each new message. That also scrolls the whole page,
// which jumps the chat's header off-screen because here the chat is a panel inside a longer page.
// For elements inside #chat only, scroll the chat's own message area instead. Everything else is untouched.
function keepWidgetScrollInside() {
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (arg) {
    const chat = document.getElementById('chat');
    if (!chat || !chat.contains(this)) return original.call(this, arg);
    const area = this.closest('.chat-body');
    if (!area) return undefined;
    const alignStart = arg === true || (arg && typeof arg === 'object' && arg.block === 'start');
    const offset = this.getBoundingClientRect().top - area.getBoundingClientRect().top;
    const target = alignStart
      ? area.scrollTop + offset - 12
      : area.scrollTop + offset - area.clientHeight + this.offsetHeight + 12;
    area.scrollTop = Math.max(0, target);
    return undefined;
  };
}

async function setupChat() {
  if (!IS_CONFIGURED) {
    $('setup-banner').hidden = false;
    $('chat').hidden = true;
    $('chat-disabled').hidden = false;
    return;
  }

  watchWidgetRequests();
  keepWidgetScrollInside();

  let createChat;
  try {
    ({ createChat } = await import(WIDGET_JS));
  } catch (err) {
    console.error('Chat widget failed to load:', err);
    $('chat').hidden = true;
    $('chat-load-error').hidden = false;
    return;
  }

  createChat({
    webhookUrl: WEBHOOK_URL,
    target: '#chat',
    mode: 'fullscreen',
    chatInputKey: 'chatInput',
    chatSessionKey: 'sessionId',
    loadPreviousSession: false,
    showWelcomeScreen: false,
    defaultLanguage: 'en',
    initialMessages: [
      'Hi! I track your spending and answer questions from documents you store with me.',
      'Try: “I spent 12 dollars on lunch at Koufu today”, “How much did I spend in October 2026?”, or “What is the late payment fee in my fee schedule?”',
    ],
    i18n: {
      en: {
        title: 'Chat with the agent',
        subtitle: '',
        footer: '',
        getStarted: 'New conversation',
        inputPlaceholder: 'Type a message…',
        closeButtonTooltip: 'Close chat',
      },
    },
    webhookConfig: { method: 'POST', headers: {} },
  });
}

/* ---------------------------------------------------------------- Demo tools: direct send */

function newSessionId() {
  if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // Fallback for browsers without randomUUID (only used if the page is not a secure context).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let testSessionId = newSessionId();
const logEntries = [];

function describeMessage(text) {
  if (text === '') return '(empty)';
  if (text.trim() === '') return '(spaces)';
  return text;
}

function extractReply(bodyText) {
  try {
    let data = JSON.parse(bodyText);
    if (Array.isArray(data) && data.length) data = data[0];
    if (data && typeof data === 'object' && typeof data.output === 'string') return data.output;
  } catch (e) { /* not JSON: show the raw body */ }
  return bodyText;
}

// Sends one message straight to the webhook. Always resolves; never rejects.
async function sendDirect(text, kind = 'message') {
  const entry = {
    kind,
    sentAt: new Date(),
    message: describeMessage(text),
    temp: takeTemperature(),
    status: null,
    ms: null,
    reply: '',
    ok: false,
    error: null,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const started = performance.now();

  try {
    const res = await nativeFetch(WEBHOOK_URL, {
      method: 'POST',
      mode: 'cors',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sendMessage', sessionId: testSessionId, chatInput: text }),
      signal: controller.signal,
    });
    const body = await res.text();
    entry.ms = Math.round(performance.now() - started);
    entry.status = res.status;
    entry.ok = res.ok;
    entry.reply = extractReply(body);
    if (!res.ok) entry.error = `HTTP ${res.status} ${res.statusText}`;
  } catch (err) {
    entry.ms = Math.round(performance.now() - started);
    entry.status = 0;
    if (err && err.name === 'AbortError') {
      entry.error = `No reply after ${Math.round(TIMEOUT_MS / 1000)} s`;
      entry.timedOut = true;
    } else {
      entry.error = `${err && err.name ? err.name : 'Error'}: ${err && err.message ? err.message : String(err)}. ` +
        `Likely the workflow is off, the URL is wrong, or ${location.origin} is not in Allowed Origins (CORS).`;
    }
  } finally {
    clearTimeout(timer);
  }

  logEntries.unshift(entry);
  renderEntry(entry);
  return entry;
}

function fmtTime(d) {
  return d.toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function renderEntry(e) {
  $('log-empty').hidden = true;
  const li = document.createElement('li');
  li.className = 'log-entry' + (e.ok ? '' : ' log-entry-error');

  const meta = document.createElement('div');
  meta.className = 'log-meta';
  const parts = [
    ['log-time', fmtTime(e.sentAt)],
    [`badge badge-${e.temp}`, e.temp],
    [`badge ${e.ok ? 'badge-ok' : 'badge-bad'}`, e.status ? `HTTP ${e.status}` : 'no response'],
    ['log-ms', `${e.ms} ms`],
  ];
  if (e.kind === 'health') parts.push(['badge badge-plain', 'health check']);
  for (const [cls, text] of parts) {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    meta.appendChild(s);
  }

  const msg = document.createElement('p');
  msg.className = 'log-msg';
  const mLabel = document.createElement('span');
  mLabel.className = 'log-label';
  mLabel.textContent = 'You: ';
  msg.append(mLabel, e.message);

  li.append(meta, msg);

  if (e.ok || e.reply) {
    const rep = document.createElement('p');
    rep.className = 'log-reply';
    const rLabel = document.createElement('span');
    rLabel.className = 'log-label';
    rLabel.textContent = 'Agent: ';
    rep.append(rLabel, e.reply === '' ? '(no text in reply)' : e.reply);
    li.appendChild(rep);
  }

  if (!e.ok) {
    const err = document.createElement('div');
    err.className = 'log-error';
    const p = document.createElement('p');
    p.textContent = HUMAN_ERROR;
    const det = document.createElement('details');
    const sum = document.createElement('summary');
    sum.textContent = 'Details';
    const pre = document.createElement('pre');
    pre.className = 'error-detail';
    pre.textContent = e.error || 'Unknown error';
    det.append(sum, pre);
    err.append(p, det);
    li.appendChild(err);
  }

  $('log').prepend(li);
}

function logAsText() {
  if (!logEntries.length) return 'No requests yet.';
  const lines = [`Finance + Notes Agent – test log (page: ${location.origin})`, ''];
  for (const e of logEntries) {
    lines.push(
      `${fmtTime(e.sentAt)} | ${e.temp} | ${e.status ? 'HTTP ' + e.status : 'no response'} | ${e.ms} ms${e.kind === 'health' ? ' | health check' : ''}`,
      `  You: ${e.message}`,
      `  Agent: ${e.reply === '' ? '(none)' : e.reply.replace(/\n/g, ' ')}`,
    );
    if (!e.ok) lines.push(`  Error: ${e.error}`);
    lines.push('');
  }
  return lines.join('\n');
}

/* ---------------------------------------------------------------- Demo tools: health check */

// Same rules as the health check, applied to replies the page has already received. Sends nothing extra.
function statusFromReply(ok, hasReply, ms) {
  if (!ok || !hasReply) setStatus('offline', 'Offline');
  else if (ms > SLOW_AFTER_MS) setStatus('slow', 'Slow');
  else setStatus('online', 'Online');
}

function setStatus(state, text) {
  $('status').dataset.state = state;
  $('status-text').textContent = text;
}

async function healthCheck() {
  const btn = $('health-check');
  btn.disabled = true;
  setStatus('checking', 'Checking…');
  $('health-result').textContent = 'Sending “ping”…';

  const e = await sendDirect('ping', 'health');

  if (e.ok && e.reply !== '') {
    if (e.ms > SLOW_AFTER_MS) {
      setStatus('slow', 'Slow');
      $('health-result').textContent = `Reply in ${e.ms} ms (${e.temp}). Slow, probably a cold start.`;
    } else {
      setStatus('online', 'Online');
      $('health-result').textContent = `Reply in ${e.ms} ms (${e.temp}).`;
    }
  } else {
    setStatus('offline', 'Offline');
    $('health-result').textContent = e.timedOut ? `No reply after ${Math.round(TIMEOUT_MS / 1000)} s` : `${HUMAN_ERROR} (${e.error || 'empty reply'})`;
  }
  btn.disabled = false;
}

/* ---------------------------------------------------------------- Demo tools: wiring */

function setupDemoTools() {
  const showSession = () => { $('session-id').textContent = testSessionId; };
  showSession();

  const sendButtons = ['direct-send', 'send-empty', 'send-spaces', 'health-check'].map($);

  if (!IS_CONFIGURED) {
    for (const b of sendButtons) {
      b.disabled = true;
      b.title = 'Add the Hub chat URL in config.js first';
    }
    $('direct-input').disabled = true;
    $('health-result').textContent = 'Setup needed: add the Hub chat URL in config.js.';
  }

  const guarded = (fn) => async (...args) => {
    if (!IS_CONFIGURED) { showToast('Setup needed: add the Hub chat URL in config.js'); return; }
    await fn(...args);
  };

  const runSend = async (text, button) => {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try { await sendDirect(text); } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  };

  $('direct-form').addEventListener('submit', guarded(async (ev) => {
    ev.preventDefault();
    const input = $('direct-input');
    const text = input.value;
    input.value = '';
    await runSend(text, $('direct-send'));
  }));
  $('send-empty').addEventListener('click', guarded(() => runSend('', $('send-empty'))));
  $('send-spaces').addEventListener('click', guarded(() => runSend('   ', $('send-spaces'))));
  $('health-check').addEventListener('click', guarded(healthCheck));

  $('new-session').addEventListener('click', () => {
    testSessionId = newSessionId();
    showSession();
    showToast('New test session started');
  });

  $('copy-log').addEventListener('click', async () => {
    const ok = await copyText(logAsText());
    showToast(ok ? 'Log copied as plain text' : 'Could not copy the log');
  });

  $('clear-log').addEventListener('click', () => {
    logEntries.length = 0;
    $('log').replaceChildren();
    $('log-empty').hidden = false;
  });

  $('widget-error-close').addEventListener('click', hideWidgetError);
}

/* ---------------------------------------------------------------- backdrop behind the chat */

// One slow mesh gradient behind the chat panel. The chat itself stays opaque, so text contrast is unaffected.
// If WebGL or the CDN is unavailable, the CSS gradient on .chat-stage remains as a static fallback.
const BACKDROP_COLORS = {
  light: ['#bfe3dc', '#7fc3b7', '#f5d29d', '#e6f2ef'],
  dark: ['#0c3a35', '#17625a', '#6a4313', '#10262b'],
};

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

async function setupBackdrop() {
  const el = $('stage-bg');
  if (!el || !webglAvailable()) return;

  let lib;
  try {
    lib = await import(SHADERS_JS);
  } catch (err) {
    console.warn('Backdrop shader not loaded; using the static gradient.', err);
    return;
  }
  const { ShaderMount, meshGradientFragmentShader, getShaderColorFromString } = lib;

  const theme = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  const colorUniforms = () => {
    const colors = BACKDROP_COLORS[theme()];
    return { u_colors: colors.map(getShaderColorFromString), u_colorsCount: colors.length };
  };
  const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const speed = () => (motion && motion.matches ? 0 : 0.22);

  let mount;
  try {
    mount = new ShaderMount(
      el,
      meshGradientFragmentShader,
      {
        ...colorUniforms(),
        u_distortion: 0.8,
        u_swirl: 0.15,
        u_grainMixer: 0,
        u_grainOverlay: 0,
        u_fit: 0, u_scale: 1, u_rotation: 0,
        u_originX: 0.5, u_originY: 0.5, u_offsetX: 0, u_offsetY: 0,
        u_worldWidth: 0, u_worldHeight: 0,
      },
      undefined,
      speed(),
      4000,          // fixed start frame, so the still image under reduced motion looks composed
      1,             // min pixel ratio: a soft gradient does not need retina resolution
      1280 * 720,    // cap the pixels rendered, to stay light on school laptops and projectors
    );
  } catch (err) {
    console.warn('Backdrop shader failed; using the static gradient.', err);
    return;
  }
  el.classList.add('is-live');

  new MutationObserver(() => mount.setUniforms(colorUniforms()))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (motion && motion.addEventListener) motion.addEventListener('change', () => mount.setSpeed(speed()));
}

/* ---------------------------------------------------------------- start */

// Last-resort guard: an unexpected rejection is logged instead of failing silently.
window.addEventListener('unhandledrejection', (ev) => {
  console.error('Unhandled promise rejection:', ev.reason);
});

setupTheme();
setupChips();
setupDemoTools();
setupChat();
setupBackdrop();
