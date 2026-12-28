// Circuits et signaux animés.
import { h, s, loop, slider } from './core.js';

const fmt = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });

function battery(x, y) {
  return s('g', {},
    s('rect', { x: x - 20, y: y - 14, width: 40, height: 28, class: 'part-bg' }),
    s('line', { x1: x - 18, x2: x + 18, y1: y - 6, y2: y - 6, class: 'part' }),
    s('line', { x1: x - 9, x2: x + 9, y1: y + 7, y2: y + 7, class: 'part thick' }),
    s('text', { x: x + 28, y: y - 4, class: 'label start' }, '+'));
}

function uprightResistor(x, y, label) {
  return s('g', {},
    s('rect', { x: x - 13, y: y - 34, width: 26, height: 68, rx: 4, class: 'part-box' }),
    s('text', { x: x - 20, y: y + 5, class: 'label end' }, label));
}

function resistor(x, y, label) {
  return s('g', {},
    s('rect', { x: x - 34, y: y - 13, width: 68, height: 26, rx: 4, class: 'part-box' }),
    s('text', { x, y: y - 22, class: 'label' }, label));
}

export function circuit(el, { mode }) {
  const v = { U: mode === 'led' ? 5 : 9, R: mode === 'led' ? 330 : 100, R2: 220 };
  const svg = s('svg', { viewBox: '0 0 440 230', role: 'img', 'aria-label': 'Circuit électrique animé' });
  const out = h('p', { class: 'caption', 'aria-live': 'polite' });
  const branches = []; // { path, current, electrons }
  const led = s('circle', { cx: 390, cy: 115, r: 30, class: 'glow' });

  function branch(d, count) {
    const path = s('path', { d, class: 'wire' });
    svg.append(path);
    const electrons = Array.from({ length: count }, () => s('circle', { r: 4.5, class: 'electron' }));
    branches.push({ path, electrons, current: 0, offset: 0 });
  }

  if (mode === 'parallel') {
    branch('M50 40 H230 V190 H50 Z', 12);
    branch('M230 40 H390 V190 H230', 9);
  } else {
    branch('M50 40 H390 V190 H50 Z', 20);
  }
  for (const b of branches) svg.append(...b.electrons);
  svg.append(battery(50, 115));
  const labels = [];
  const add = (node) => { svg.append(node); labels.push(node); return node; };
  if (mode === 'ohm') add(resistor(220, 40, 'R'));
  if (mode === 'led') {
    add(resistor(220, 40, 'R'));
    svg.append(led, s('path', { d: 'M376 103 L404 103 L390 127 Z', class: 'part-box' }), s('line', { x1: 376, x2: 404, y1: 127, y2: 127, class: 'part thick' }), s('text', { x: 350, y: 120, class: 'label' }, 'LED'));
  }
  if (mode === 'series') { add(resistor(150, 40, 'R1')); add(resistor(300, 40, 'R2')); }
  if (mode === 'parallel') { add(uprightResistor(230, 115, 'R1')); add(uprightResistor(390, 115, 'R2')); }
  const setLabel = (i, text) => { labels[i].querySelector('text').textContent = text; };

  function update() {
    if (mode === 'ohm') {
      const i = v.U / v.R;
      branches[0].current = i;
      setLabel(0, `R = ${v.R} Ω`);
      out.textContent = `I = U / R = ${v.U} V / ${v.R} Ω = ${fmt(i * 1000)} mA`;
    } else if (mode === 'led') {
      const vled = 2, i = Math.max(0, v.U - vled) / v.R;
      branches[0].current = i;
      setLabel(0, `R = ${v.R} Ω`);
      led.style.opacity = Math.min(1, i / 0.02);
      led.classList.toggle('danger', i > 0.025);
      out.textContent = `I = (${v.U} V − 2 V) / ${v.R} Ω = ${fmt(i * 1000)} mA` +
        (i > 0.025 ? ' : trop de courant, la LED risque de griller.' : i < 0.001 ? ' : la LED reste éteinte.' : ' : la LED éclaire sans danger.');
    } else if (mode === 'series') {
      const i = v.U / (v.R + v.R2);
      branches[0].current = i;
      setLabel(0, `R1 = ${v.R} Ω`); setLabel(1, `R2 = ${v.R2} Ω`);
      out.textContent = `Même courant partout : ${fmt(i * 1000)} mA. Tensions : U1 = ${fmt(i * v.R, 2)} V et U2 = ${fmt(i * v.R2, 2)} V (total ${v.U} V).`;
    } else {
      const i1 = v.U / v.R, i2 = v.U / v.R2;
      branches[0].current = i1 + i2; branches[1].current = i2;
      setLabel(0, `${v.R} Ω`); setLabel(1, `${v.R2} Ω`);
      out.textContent = `Même tension (${v.U} V) sur les deux branches. I1 = ${fmt(i1 * 1000)} mA, I2 = ${fmt(i2 * 1000)} mA, total ${fmt((i1 + i2) * 1000)} mA.`;
    }
  }
  update();

  let last = 0;
  const stop = loop(t => {
    const dt = Math.min(0.05, Math.max(0, t - last));
    last = t;
    for (const b of branches) {
      const len = b.path.getTotalLength?.() || 1;
      // Vitesse proportionnelle au courant (plafonnée pour rester lisible).
      b.offset = (b.offset + dt * Math.min(220, b.current * 1500)) % len;
      b.electrons.forEach((c, n) => {
        const pt = b.path.getPointAtLength((b.offset + (n * len) / b.electrons.length) % len);
        c.setAttribute('cx', pt.x);
        c.setAttribute('cy', pt.y);
        c.style.display = b.current > 0 ? '' : 'none';
      });
    }
  });

  const set = (k, n) => { v[k] = n; update(); };
  const controls = [slider('Tension U', { min: 0, max: 12, value: v.U, unit: 'V' }, n => set('U', n))];
  if (mode === 'series' || mode === 'parallel') {
    controls.push(slider('R1', { min: 100, max: 1000, step: 10, value: v.R, unit: 'Ω' }, n => set('R', n)),
      slider('R2', { min: 100, max: 1000, step: 10, value: v.R2, unit: 'Ω' }, n => set('R2', n)));
  } else {
    controls.push(slider('Résistance R', { min: mode === 'led' ? 47 : 10, max: 1000, step: 1, value: v.R, unit: 'Ω' }, n => set('R', n)));
  }
  el.append(svg, out, ...controls);
  return stop;
}

export function signal(el, { mode }) {
  const W = 440, H = 170;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Courbe du signal' });
  const axis = s('path', { d: `M30 10 V${H - 20} H${W - 8}`, class: 'axis' });
  const ref = s('path', { class: 'trace ghost' });
  const trace = s('path', { class: 'trace' });
  const marker = s('circle', { r: 6, class: 'packet' });
  svg.append(axis, ref, trace, marker);
  const out = h('p', { class: 'caption' });
  const v = { duty: 50, bits: 3, R: 10, C: 100 };
  const X = u => 30 + u * (W - 40), Y = a => H - 20 - a * (H - 40);
  let shape = () => 0;
  const points = f => Array.from({ length: 401 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 400)} ${Y(f(i / 400))}`).join(' ');

  function update() {
    if (mode === 'pwm') {
      shape = u => ((u * 5) % 1 < v.duty / 100 ? 1 : 0);
      ref.setAttribute('d', points(() => v.duty / 100));
      out.textContent = `Rapport cyclique ${v.duty} % : la tension moyenne (pointillés) vaut ${((5 * v.duty) / 100).toLocaleString('fr-FR')} V sur 5 V.`;
    } else if (mode === 'adc') {
      const max = 2 ** v.bits - 1;
      const analog = u => 0.5 + 0.45 * Math.sin(u * Math.PI * 4);
      shape = u => Math.round(analog(Math.floor(u * 32) / 32) * max) / max;
      ref.setAttribute('d', points(analog));
      out.textContent = `Convertisseur ${v.bits} bits : ${max + 1} niveaux possibles. Plus il y a de bits, plus l’escalier colle au signal (pointillés).`;
    } else {
      const tau = v.R * 1000 * v.C * 1e-6; // kΩ et µF -> secondes
      shape = u => 1 - Math.exp(-(u * 5) / tau);
      ref.setAttribute('d', points(() => 0.632));
      out.textContent = `τ = R × C = ${tau.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} s. Au bout de τ, le condensateur atteint 63 % (pointillés). La courbe couvre 5 s.`;
    }
    trace.setAttribute('d', points(shape));
  }
  update();
  const stop = loop(t => {
    const u = (t / 5) % 1;
    marker.setAttribute('cx', X(u));
    marker.setAttribute('cy', Y(shape(u)));
  });
  const set = (k, n) => { v[k] = n; update(); };
  const controls = mode === 'pwm' ? [slider('Rapport cyclique', { min: 0, max: 100, step: 5, value: v.duty, unit: '%' }, n => set('duty', n))]
    : mode === 'adc' ? [slider('Résolution', { min: 1, max: 6, value: v.bits, unit: 'bits' }, n => set('bits', n))]
      : [slider('R', { min: 1, max: 30, value: v.R, unit: 'kΩ' }, n => set('R', n)), slider('C', { min: 10, max: 470, step: 10, value: v.C, unit: 'µF' }, n => set('C', n))];
  el.append(svg, out, ...controls);
  return stop;
}
