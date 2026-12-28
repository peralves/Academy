// Schémas animés : échanges entre éléments, code pas à pas, arbre, modèle de boîte, scénario.
import { h, s, player, slider, loop, reducedMotion } from './core.js';

export function flow(el, { nodes, steps }) {
  // Centre de chaque élément, en % de la largeur.
  const at = Object.fromEntries(nodes.map((n, i) => [n.id, ((i + 0.5) / nodes.length) * 100]));
  const boxes = Object.fromEntries(nodes.map(n => [n.id, h('div', { class: 'flow-node' },
    h('span', { class: 'flow-icon', 'aria-hidden': 'true' }, n.icon), h('span', { class: 'flow-label' }, n.label))]));
  const bubble = h('span', { class: 'flow-bubble' });
  const dot = h('span', { class: 'flow-dot' });
  const track = h('div', { class: 'flow-track' }, Object.values(boxes));
  track.style.setProperty('--n', nodes.length);
  const text = h('p', { class: 'caption' });
  let anim = 0;
  // La bulle se décale d'autant qu'elle avance : elle ne sort jamais du cadre.
  const place = percent => {
    bubble.style.left = `${percent}%`;
    bubble.style.transform = `translateX(-${percent}%)`;
    dot.style.left = `${percent}%`;
  };
  const p = player(steps.length, i => {
    const st = steps[i];
    for (const [id, box] of Object.entries(boxes)) box.classList.toggle('active', id === st.from || id === st.to);
    text.textContent = st.text;
    bubble.textContent = st.message ?? '';
    bubble.hidden = !st.message;
    cancelAnimationFrame(anim);
    const start = performance.now(), duration = reducedMotion() ? 0 : 900;
    const move = now => {
      const k = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      place(at[st.from] + (at[st.to] - at[st.from]) * k);
      if (k < 1) anim = requestAnimationFrame(move);
    };
    move(start);
  }, { delay: 3200 });
  el.append(h('div', { class: 'flow' }, h('div', { class: 'flow-lane' }, bubble, dot), track), text, p.bar);
  return () => { p.stop(); cancelAnimationFrame(anim); };
}

export function steps(el, { code, steps: list }) {
  const lines = code.map(c => h('li', {}, h('code', {}, c || ' ')));
  const text = h('p', { class: 'caption' });
  const vars = h('div', { class: 'vars' });
  const p = player(list.length, i => {
    const st = list[i];
    lines.forEach((li, n) => li.classList.toggle('current', n === st.line - 1));
    text.textContent = st.text;
    vars.replaceChildren(
      ...Object.entries(st.vars ?? {}).map(([k, v]) => h('span', { class: 'chip' }, `${k} = ${v}`)),
      ...(st.output ? [h('span', { class: 'chip out' }, `Affichage : ${st.output}`)] : []));
  }, { delay: 2800 });
  el.append(h('ol', { class: 'code-steps' }, lines), vars, text, p.bar);
  return p.stop;
}

export function tree(el, { root }) {
  const info = h('p', { class: 'caption' }, 'Touchez une boîte pour savoir à quoi elle sert.');
  const all = [];
  const build = node => {
    const box = h('div', { class: 'tree-box' },
      h('button', { type: 'button', class: 'tree-tag', onclick: () => {
        all.forEach(b => b.classList.toggle('current', b === box));
        info.textContent = node.info ?? node.tag;
      } }, node.tag),
      node.text ? h('span', { class: 'tree-text' }, node.text) : null);
    all.push(box);
    if (node.children) box.append(h('div', { class: 'tree-children' }, node.children.map(build)));
    return box;
  };
  const view = build(root);
  const p = player(all.length, i => {
    all.forEach((b, n) => { b.classList.toggle('hidden', n > i); b.classList.toggle('current', n === i); });
  }, { delay: 1300 });
  // Après la construction, chaque boîte reste cliquable.
  el.append(view, info, p.bar);
  return p.stop;
}

export function boxmodel(el) {
  const v = { margin: 20, border: 6, padding: 20 };
  const content = h('div', { class: 'bm-content' }, 'contenu 160 px');
  const border = h('div', { class: 'bm-border' }, content);
  const margin = h('div', { class: 'bm-margin' }, border);
  const total = h('p', { class: 'caption' });
  const update = () => {
    margin.style.padding = `${v.margin}px`;
    border.style.borderWidth = `${v.border}px`;
    border.style.padding = `${v.padding}px`;
    total.textContent = `Largeur occupée : 160 + 2×${v.padding} (padding) + 2×${v.border} (border) + 2×${v.margin} (margin) = ${160 + 2 * (v.padding + v.border + v.margin)} px`;
  };
  update();
  el.append(h('div', { class: 'bm' }, margin), total,
    ...['padding', 'border', 'margin'].map(k => slider(k, { min: 0, max: k === 'border' ? 16 : 40, value: v[k], unit: 'px' }, n => { v[k] = n; update(); })));
}

export function scenario(el, { inputs, outputs }) {
  const values = Object.fromEntries(inputs.map(i => [i.id, i.value ?? (i.type === 'toggle' ? false : i.min)]));
  const status = h('p', { class: 'caption', 'aria-live': 'polite' });
  const cards = outputs.map(o => h('div', { class: 'device' }, h('span', { class: 'device-icon' }, o.icon), h('strong', {}, o.label), h('span', { class: 'device-state' })));
  const test = c => c.op === '=' ? values[c.input] === c.value : c.op === '<' ? values[c.input] < c.value : values[c.input] > c.value;
  const update = () => {
    const on = [];
    outputs.forEach((o, i) => {
      const active = o.any ? o.when.some(test) : o.when.every(test);
      cards[i].classList.toggle('on', active);
      cards[i].querySelector('.device-state').textContent = active ? 'activé' : 'éteint';
      if (active) on.push(o.label);
    });
    status.textContent = on.length ? `Règle déclenchée : ${on.join(', ')}.` : 'Aucune règle déclenchée : modifiez les capteurs.';
  };
  const controls = inputs.map(i => i.type === 'toggle'
    ? h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: values[i.id], onchange: e => { values[i.id] = e.target.checked; update(); } }), h('span', {}, i.label))
    : slider(i.label, { min: i.min, max: i.max, value: values[i.id], unit: i.unit }, n => { values[i.id] = n; update(); }));
  el.append(h('div', { class: 'sensors' }, controls), h('div', { class: 'devices' }, cards), status);
  update();
}

export function livecode(el, { html, css = [], js = [] }) {
  const parts = { HTML: html.join('\n'), CSS: css.join('\n'), JavaScript: js.join('\n') };
  // Bac à sable sans « same-origin » : le code saisi ne peut pas lire la progression.
  const frame = h('iframe', { sandbox: 'allow-scripts allow-forms', title: 'Aperçu du code' });
  const run = () => {
    frame.srcdoc = `<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui;margin:12px;background:#fff;color:#111}${parts.CSS}</style>${parts.HTML}<script>${parts.JavaScript}<\/script>`;
  };
  let timer = null;
  const editors = Object.keys(parts).filter(k => parts[k]).map(k => h('label', { class: 'editor' }, h('span', {}, k),
    h('textarea', { rows: Math.min(10, parts[k].split('\n').length + 1), spellcheck: 'false', oninput: e => { parts[k] = e.target.value; clearTimeout(timer); timer = setTimeout(run, 400); } }, parts[k])));
  el.append(h('p', { class: 'caption' }, 'Modifiez le code : l’aperçu se met à jour.'), h('div', { class: 'livecode' }, h('div', {}, editors), frame));
  run();
  return () => clearTimeout(timer);
}

export { loop };
