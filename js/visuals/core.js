// Outils communs aux illustrations.
export { esc } from '../md.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  setAttrs(node, attrs);
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

export function s(tag, attrs = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  setAttrs(node, attrs);
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

function setAttrs(node, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) node.setAttribute(k, v === true ? '' : v);
  }
}

// Lecteur pas à pas : précédent, lecture/pause, suivant. Jamais de lecture automatique si
// l'appareil demande à réduire les mouvements. Renvoie { bar, go, stop }.
export function player(count, render, { delay = 2200, autoplay = true } = {}) {
  let index = 0;
  let timer = null;
  const counter = h('span', { class: 'counter', 'aria-live': 'polite' });
  const playBtn = h('button', { type: 'button', class: 'btn small', onclick: () => (timer ? stop() : play()) });
  const bar = h('div', { class: 'player' },
    h('button', { type: 'button', class: 'btn small ghost', onclick: () => { stop(); go(index - 1); } }, '‹ Précédent'),
    playBtn,
    h('button', { type: 'button', class: 'btn small ghost', onclick: () => { stop(); go(index + 1); } }, 'Suivant ›'),
    counter);
  function go(i) {
    index = (i + count) % count;
    counter.textContent = `Étape ${index + 1} / ${count}`;
    render(index);
  }
  function play() {
    stop();
    timer = setInterval(() => go(index + 1), delay);
    playBtn.textContent = '❚❚ Pause';
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = '▶ Lecture';
  }
  stop();
  go(0);
  if (autoplay && !reducedMotion()) play();
  return { bar, go, stop };
}

// Boucle d'animation arrêtable ; une seule image fixe si mouvements réduits.
export function loop(frame) {
  if (reducedMotion()) { frame(0); return () => {}; }
  let id = requestAnimationFrame(function tick(t) {
    frame(t / 1000);
    id = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(id);
}

export function slider(label, { min, max, step = 1, value, unit = '' }, onInput) {
  const out = h('output', {}, `${value} ${unit}`);
  const input = h('input', {
    type: 'range', min, max, step, value,
    oninput: e => { out.textContent = `${e.target.value} ${unit}`; onInput(Number(e.target.value)); },
  });
  return h('label', { class: 'slider' }, h('span', {}, label), input, out);
}

export function speak(text, lang) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === lang);
  if (voice) u.voice = voice;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
