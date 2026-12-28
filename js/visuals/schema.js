// Visuels disponibles et vérification de leurs paramètres (utilisé aussi par tools/validate.mjs).
const list = v => Array.isArray(v) && v.length > 0;

export const SCHEMA = {
  flow: p => list(p.nodes) && list(p.steps) && p.steps.every(st => [st.from, st.to].every(id => p.nodes.some(n => n.id === id))),
  steps: p => list(p.code) && list(p.steps) && p.steps.every(st => st.line >= 1 && st.line <= p.code.length),
  livecode: p => list(p.html),
  circuit: p => ['ohm', 'led', 'series', 'parallel'].includes(p.mode),
  signal: p => ['pwm', 'adc', 'rc'].includes(p.mode),
  timeline: p => list(p.items) && p.items.every(i => i.label && i.example && i.at >= 0 && i.at <= 100),
  scene: p => !!p.lang && list(p.items) && p.items.every(i => i.icon && i.word && i.translation),
  builder: p => !!p.lang && list(p.states) && p.states.every(st => st.label && list(st.tokens) && new Set(st.tokens.map(t => t.id)).size === st.tokens.length),
  tree: p => !!p.root?.tag,
  boxmodel: () => true,
  scenario: p => list(p.inputs) && list(p.outputs) && p.outputs.every(o => list(o.when) && o.when.every(c => p.inputs.some(i => i.id === c.input) && ['=', '<', '>'].includes(c.op))),
};
