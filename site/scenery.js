// The drawn background: a colour wash and a few floating drawings for each section. Purely decorative.
// scroll-story.js sends a "story:draw" event with each section's position; the drawings drift at different depths.
// Everything is inline SVG in the page's own colour tokens, so there are no image files and dark mode just works.

// Every drawing sits in a 100 x 100 box. Classes: a = main shape, b = second shape, c = small solid detail, l = line.
const ART = {
  coin: '<circle class="b" cx="54" cy="54" r="38"/><circle class="a" cx="48" cy="48" r="38"/><circle class="l" cx="48" cy="48" r="29"/><text class="t" x="48" y="58" text-anchor="middle">S$</text>',
  bubble: '<path class="a" d="M18 16h64a10 10 0 0 1 10 10v34a10 10 0 0 1-10 10H46L28 86V70H18A10 10 0 0 1 8 60V26a10 10 0 0 1 10-10z"/><path class="l" d="M24 35h52M24 51h34"/>',
  receipt: '<path class="a" d="M22 8h56v82l-9-7-9 7-10-7-10 7-9-7-9 7z"/><path class="l" d="M34 26h32M34 40h32M34 54h18"/><path class="c" d="M58 50h10v8H58z"/>',
  cup: '<path class="b" d="M70 42h8a12 12 0 0 1 0 26h-8z"/><path class="a" d="M18 36h54v30a18 18 0 0 1-18 18H36a18 18 0 0 1-18-18z"/><path class="l" d="M34 26c-5-6 5-9 0-16M50 26c-5-6 5-9 0-16M12 92h66"/>',
  bus: '<rect class="a" x="8" y="22" width="84" height="54" rx="10"/><path class="b" d="M16 32h20v18H16zM41 32h20v18H41zM66 32h18v18H66z"/><path class="l" d="M8 60h84"/><circle class="c" cx="28" cy="78" r="9"/><circle class="c" cx="72" cy="78" r="9"/>',
  basket: '<path class="l" d="M30 42 44 14M70 42 56 14"/><path class="a" d="M10 42h80l-9 42a6 6 0 0 1-6 5H25a6 6 0 0 1-6-5z"/><path class="l" d="M34 54l4 24M50 54v24M66 54l-4 24"/>',
  book: '<path class="b" d="M50 24c12-9 26-10 42-8v62c-16-2-30-1-42 8z"/><path class="a" d="M50 24C38 15 24 14 8 16v62c16-2 30-1 42 8z"/><path class="l" d="M18 32c8 0 15 1 22 5M18 46c8 0 15 1 22 5M60 37c7-4 14-5 22-5M60 51c7-4 14-5 22-5"/>',
  clock: '<path class="c" d="M42 4h16v10H42z"/><circle class="a" cx="50" cy="54" r="38"/><path class="l" d="M50 30v24l16 10"/>',
  pulse: '<rect class="a" x="6" y="18" width="88" height="64" rx="10"/><path class="l" d="M14 52h18l8-20 14 38 9-18h23"/>',
  gear: '<path class="a" d="M43 8h14l3 12 8 4 11-6 10 10-6 11 4 8 12 3v14l-12 3-4 8 6 11-10 10-11-6-8 4-3 12H43l-3-12-8-4-11 6-10-10 6-11-4-8-12-3V50l12-3 4-8-6-11 10-10 11 6 8-4z" transform="matrix(.88 0 0 .88 6 3)"/><circle class="b" cx="50" cy="53" r="15"/>',
  chart: '<rect class="a" x="8" y="10" width="84" height="78" rx="9"/><path class="b" d="M22 56h12v20H22zM44 42h12v34H44zM66 28h12v48H66z"/><path class="l" d="M20 40 42 28l14 4 22-14"/>',
  nodes: '<path class="l" d="M50 24 22 72M50 24l28 48M22 72h56"/><circle class="a" cx="50" cy="22" r="15"/><circle class="b" cx="22" cy="74" r="14"/><circle class="b" cx="78" cy="74" r="14"/>',
  shield: '<path class="a" d="M50 6l36 12v28c0 24-15 39-36 48-21-9-36-24-36-48V18z"/><path class="l" d="M34 49l12 12 22-25"/>',
  lock: '<path class="l" d="M30 46V32a20 20 0 0 1 40 0v14"/><rect class="a" x="18" y="44" width="64" height="46" rx="9"/><circle class="c" cx="50" cy="63" r="6"/><path class="l" d="M50 66v11"/>',
  person: '<path class="b" d="M12 92c0-24 16-36 38-36s38 12 38 36z"/><circle class="a" cx="50" cy="34" r="22"/>',
  star: '<path class="a" d="M50 8l12 27 30 3-22 20 6 30-26-15-26 15 6-30L8 38l30-3z"/>',
};

// One entry per section, in page order: [drawing, left %, top %, size, depth, tilt, amber?]
// Depth is how far it travels as the section changes. Most sit near the edges, clear of the text.
const SCENES = [
  { wash: [8, 18, 92, 82], items: [['bubble', 1, 16, 130, 60, -12], ['coin', 93, 14, 110, 95, 10, 1], ['receipt', 94, 58, 120, 45, 9], ['coin', 2, 66, 84, 120, -8, 1], ['bubble', 88, 86, 80, 80, 8]] },
  { wash: [88, 12, 14, 88], items: [['cup', 1, 20, 125, 70, -9, 1], ['bus', 92, 26, 140, 100, 6], ['basket', 1, 64, 130, 45, 7], ['receipt', 93, 66, 110, 80, -10, 1], ['coin', 74, 84, 90, 120, 10]] },
  { wash: [12, 80, 90, 20], items: [['clock', 1, 18, 120, 80, -8], ['pulse', 92, 20, 130, 55, 7, 1], ['gear', 1, 66, 130, 100, 14, 1], ['chart', 93, 64, 125, 70, -7]] },
  { wash: [84, 78, 16, 16], items: [['nodes', 1, 18, 130, 60, -8], ['book', 92, 22, 135, 95, 8, 1], ['chart', 1, 64, 120, 90, 8], ['nodes', 93, 68, 110, 50, 10, 1]] },
  { wash: [50, 8, 50, 96], items: [['shield', 44, 9, 170, 45, -5], ['lock', 13, 16, 115, 90, -11, 1], ['book', 77, 15, 125, 75, 9, 1], ['coin', 24, 72, 105, 110, 9], ['shield', 70, 72, 110, 60, 8, 1], ['receipt', 48, 76, 95, 85, -8]] },
  { wash: [14, 14, 86, 86], items: [['person', 38, 10, 125, 55, -4], ['person', 52, 13, 110, 85, 5, 1], ['star', 14, 16, 100, 100, -14, 1], ['chart', 80, 14, 120, 70, 9], ['bubble', 18, 74, 115, 60, -7], ['coin', 76, 74, 105, 110, 9, 1]] },
];

const layer = document.createElement('div');
layer.className = 'scenery';
layer.setAttribute('aria-hidden', 'true');
layer.innerHTML = '<div class="scenery-grid"></div>' + SCENES.map(({ wash, items }, s) => `
  <div class="scenery-scene" style="--x1:${wash[0]}%;--y1:${wash[1]}%;--x2:${wash[2]}%;--y2:${wash[3]}%"${s ? ' hidden' : ''}>
    ${items.map(([art, x, y, size, depth, tilt, amber], i) => `<div class="drift" style="left:${x}%;top:${y}%;--size:${size};--depth:${depth};--tilt:${tilt}">
      <svg class="art${amber ? ' art-amber' : ''}" viewBox="-4 -4 108 108" style="animation-delay:${-i * 2.3}s;animation-duration:${9 + i * 1.7}s">${ART[art]}</svg></div>`).join('')}
  </div>`).join('');
document.body.prepend(layer);

const groups = [...layer.querySelectorAll('.scenery-scene')];
const grid = layer.querySelector('.scenery-grid');

window.addEventListener('story:draw', (e) => {
  const states = e.detail;                       // null means an ordinary page: keep the first scene, standing still
  groups.forEach((group, i) => {
    const { opacity, shift } = states ? states[i] : { opacity: i ? 0 : 1, shift: 0 };
    group.hidden = opacity === 0;
    if (group.hidden) return;
    group.style.opacity = opacity;
    group.style.setProperty('--shift', shift);
  });
  grid.style.transform = states ? `translateY(${-(window.scrollY * 0.12) % 48}px)` : '';
});
