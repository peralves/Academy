// Illustrations pour les langues : frise des temps, scène de vocabulaire, phrase mobile.
import { h, player, speak, reducedMotion } from './core.js';

export function timeline(el, { items, lang = 'en-GB', legend }) {
  const span = h('span', { class: 'tl-span' });
  const track = h('div', { class: 'tl', role: 'img', 'aria-label': 'Frise du temps' },
    h('div', { class: 'tl-track' }, span, legend ? null : h('span', { class: 'tl-now' })),
    h('div', { class: 'tl-legend' }, (legend ?? ['passé', 'maintenant', 'futur']).map(t => h('span', {}, t))));
  const sentence = h('p', { class: 'example', lang });
  const translation = h('p', { class: 'caption' });
  const tag = h('strong', {});
  const listen = h('button', { type: 'button', class: 'btn small ghost', onclick: () => speak(sentence.textContent, lang) }, '🔊 Écouter');
  const p = player(items.length, i => {
    const it = items[i];
    span.style.left = `${it.at}%`;
    span.style.width = `${(it.to ?? it.at) - it.at}%`;
    tag.textContent = it.label;
    sentence.textContent = it.example;
    translation.textContent = [it.translation, it.note].filter(Boolean).join(' — ');
  }, { delay: 3800 });
  el.append(track, tag, sentence, translation, listen, p.bar);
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
    chips.forEach(chip => chip.getAnimations().forEach(a => a.cancel()));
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
