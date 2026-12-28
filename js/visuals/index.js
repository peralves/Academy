import { h } from './core.js';
import { flow, steps, tree, boxmodel, scenario, livecode } from './diagrams.js';
import { circuit, signal } from './electronics.js';
import { timeline, scene, builder } from './language.js';

export const VISUALS = { flow, steps, tree, boxmodel, scenario, livecode, circuit, signal, timeline, scene, builder };

// Monte un visuel et renvoie la fonction qui arrête ses animations.
export function mountVisual(container, { type, title, params = {} }) {
  const body = h('div', { class: 'visual-body' });
  container.append(h('figure', { class: `visual visual-${type}` }, h('figcaption', {}, title ?? 'Illustration'), body));
  try {
    return VISUALS[type](body, params) ?? (() => {});
  } catch (error) {
    console.error(error);
    body.textContent = 'Cette illustration n’a pas pu être affichée.';
    return () => {};
  }
}
