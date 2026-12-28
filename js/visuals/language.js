// Illustrations pour les langues : frise des temps, scène de vocabulaire, phrase mobile.
import { h, s, player, speak, reducedMotion } from './core.js';

export function timeline(el, { items, lang = 'en-GB' }) {
  const W = 600, X = at => 30 + (at / 100) * (W - 60);
  const svg = s('svg', { viewBox: `0 0 ${W} 120`, role: 'img', 'aria-label': 'Frise du temps' });
  svg.append(
    s('line', { x1: 20, x2: W - 20, y1: 70, y2: 70, class: 'wire' }),
    s('path', { d: `M${W - 20} 62 l14 8 -14 8z`, class: 'arrow' }),
    s('line', { x1: X(50), x2: X(50), y1: 30, y2: 96, class: 'now' }),
    s('text', { x: X(50), y: 114, class: 'label' }, 'maintenant'),
    s('text', { x: X(8), y: 114, class: 'label' }, 'passé'),
    s('text', { x: X(92), y: 114, class: 'label' }, 'futur'));
  const span = s('rect', { y: 58, height: 24, rx: 12, class: 'span' });
  svg.append(span);
  const sentence = h('p', { class: 'example', lang });
  const translation = h('p', { class: 'caption' });
  const tag = h('strong', {});
  const listen = h('button', { type: 'button', class: 'btn small ghost', onclick: () => speak(sentence.textContent, lang) }, '🔊 Écouter');
  const p = player(items.length, i => {
    const it = items[i];
    const from = X(it.at) - 12, to = X(it.to ?? it.at) + 12;
    span.style.x = `${from}px`;
    span.style.width = `${to - from}px`;
    tag.textContent = it.label;
    sentence.textContent = it.example;
    translation.textContent = [it.translation, it.note].filter(Boolean).join(' — ');
  }, { delay: 3800 });
  el.append(svg, tag, sentence, translation, listen, p.bar);
  return p.stop;
}

export function scene(el, { lang, items }) {
  const caption = h('p', { class: 'caption', 'aria-live': 'polite' }, 'Touchez un dessin pour voir le mot et l’entendre.');
  const cards = items.map(it => {
    const card = h('button', { type: 'button', class: 'word-card', onclick: () => {
      card.classList.add('flipped');
      caption.textContent = `${it.word} = ${it.translation}`;
      speak(it.word, lang);
    } },
    h('span', { class: 'word-icon', 'aria-hidden': 'true' }, it.icon),
    h('span', { class: 'word', lang }, it.word),
    h('span', { class: 'translation' }, it.translation));
    return card;
  });
  const hide = h('button', { type: 'button', class: 'btn small ghost', onclick: () => cards.forEach(c => c.classList.remove('flipped')) }, 'Cacher les mots pour me tester');
  el.append(h('div', { class: 'scene' }, cards), caption, hide);
}

export function builder(el, { lang, states }) {
  const chips = new Map();
  const line = h('div', { class: 'sentence', lang });
  const translation = h('p', { class: 'caption' });
  const tag = h('strong', {});
  const p = player(states.length, i => {
    const st = states[i];
    const before = new Map([...chips].filter(([, c]) => c.isConnected).map(([id, c]) => [id, c.getBoundingClientRect()]));
    const nodes = st.tokens.map(t => {
      let chip = chips.get(t.id);
      if (!chip) { chip = h('span', { class: 'token' }, h('span', { class: 'token-text' }), h('small', { lang: 'fr' })); chips.set(t.id, chip); }
      chip.children[0].textContent = t.text;
      chip.children[1].textContent = t.role ?? '';
      return chip;
    });
    line.replaceChildren(...nodes);
    tag.textContent = st.label;
    translation.textContent = st.translation ?? '';
    if (reducedMotion()) return;
    // Les mots glissent de leur ancienne place à la nouvelle.
    for (const t of st.tokens) {
      const chip = chips.get(t.id), from = before.get(t.id), to = chip.getBoundingClientRect();
      chip.animate(from
        ? [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease' });
    }
  }, { delay: 3200 });
  const listen = h('button', { type: 'button', class: 'btn small ghost', onclick: () => speak([...line.querySelectorAll('.token-text')].map(n => n.textContent).join(' '), lang) }, '🔊 Écouter');
  el.append(tag, line, translation, listen, p.bar);
  return p.stop;
}
