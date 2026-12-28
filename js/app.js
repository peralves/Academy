import * as P from './progress.js';
import { esc, inline, markdown } from './md.js';
import { h } from './visuals/core.js';
import { mountVisual } from './visuals/index.js';

const view = document.querySelector('#view');
let state = P.load(localStorage);
let catalog;
const programs = new Map();
let cleanups = [];
let studying = false; // vrai sur une leçon, un quiz, un examen ou une révision
let lastInput = Date.now();

const persist = () => {
  try { P.save(localStorage, state); } catch (error) { console.error(error); alert('Impossible d’enregistrer la progression dans ce navigateur. Exportez une sauvegarde.'); }
};
const pct = x => `${Math.round(x * 100)} %`;
const bar = ratio => `<span class="meter" role="img" aria-label="${pct(ratio)}"><span style="width:${ratio * 100}%"></span></span>`;
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const minutes = sec => sec < 3600 ? `${Math.round(sec / 60)} min` : `${Math.floor(sec / 3600)} h ${String(Math.round((sec % 3600) / 60)).padStart(2, '0')}`;

async function json(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path} : ${res.status}`);
  return res.json();
}

const allPrograms = () => catalog.categories.flatMap(c => c.subjects.flatMap(subj => subj.levels.map(level => ({ id: `${subj.id}-${level}`, subject: subj, level, category: c }))));

async function program(id) {
  const entry = allPrograms().find(p => p.id === id);
  if (!entry) throw new Error('Programme introuvable.');
  if (!programs.has(id)) {
    const data = await json(`content/${entry.subject.id}/${entry.level}.json`);
    programs.set(id, { ...data, id, subject: entry.subject, level: entry.level, levelName: catalog.levels[entry.level] });
  }
  return programs.get(id);
}

function findLesson(prog, lessonId) {
  const lessons = prog.modules.flatMap(m => m.lessons.map(l => ({ lesson: l, module: m })));
  const i = lessons.findIndex(x => x.lesson.id === lessonId);
  if (i < 0) throw new Error('Leçon introuvable.');
  return { ...lessons[i], next: lessons[i + 1] };
}

// ---------- Écrans ----------

async function home() {
  const list = await Promise.all(allPrograms().map(p => program(p.id)));
  const due = P.dueReviews(state).length;
  let resume = '';
  if (state.last) {
    try {
      const prog = await program(state.last.programId);
      const { lesson } = findLesson(prog, state.last.lessonId);
      resume = `<a class="resume" href="#/lecon/${esc(prog.id)}/${esc(lesson.id)}"><span>Reprendre</span><strong>${esc(lesson.title)}</strong><small>${esc(prog.subject.name)} · ${esc(prog.levelName)}</small></a>`;
    } catch { /* la leçon n'existe plus */ }
  }
  view.innerHTML = `
    <h1>Qu’apprenons-nous aujourd’hui ?</h1>
    ${resume}
    ${due ? `<p><a class="btn" href="#/revisions">${due} question${due > 1 ? 's' : ''} à réviser</a></p>` : ''}
    ${catalog.categories.map(c => `
      <section><h2>${esc(c.icon)} ${esc(c.name)}</h2><div class="cards">
      ${c.subjects.map(subj => `
        <article class="card"><h3>${esc(subj.icon)} ${esc(subj.name)}</h3><p>${esc(subj.description)}</p>
        <ul class="levels">${subj.levels.map(level => {
          const prog = list.find(p => p.id === `${subj.id}-${level}`);
          const { done, total, ratio } = P.programProgress(state, prog);
          return `<li><a href="#/programme/${esc(prog.id)}"><span>${esc(prog.levelName)}</span>${bar(ratio)}<small>${done}/${total}</small></a></li>`;
        }).join('')}</ul></article>`).join('')}
      </div></section>`).join('')}`;
}

async function programPage(id) {
  const prog = await program(id);
  const { done, total, ratio } = P.programProgress(state, prog);
  view.innerHTML = `
    <p class="crumbs"><a href="#/">Catalogue</a> › ${esc(prog.subject.name)} · ${esc(prog.levelName)}</p>
    <h1>${esc(prog.title)}</h1><p>${esc(prog.description)}</p>
    <p class="overall">${bar(ratio)} ${done}/${total} leçons disponibles terminées</p>
    <ol class="modules">${prog.modules.map(m => {
      const exam = state.exams[`${id}/${m.id}`];
      const ready = m.lessons.length > 0;
      return `<li class="module ${ready ? '' : 'soon'}"><h2>${esc(m.title)}${ready ? '' : ' <span class="badge">à venir</span>'}</h2><p>${esc(m.summary)}</p>
      ${ready ? `<ul class="lessons">${m.lessons.map(l => {
        const key = `${id}/${l.id}`;
        const quiz = state.quizzes[key];
        const mark = state.lessons[key]?.completedAt ? '✓' : state.lessons[key] ? '…' : '○';
        return `<li><a href="#/lecon/${esc(id)}/${esc(l.id)}"><span class="mark">${mark}</span><span>${esc(l.title)}</span><small>${quiz ? `quiz ${pct(quiz.best)}` : `${l.duration} min`}</small></a></li>`;
      }).join('')}</ul>
      <p><a class="btn ghost" href="#/examen/${esc(id)}/${esc(m.id)}">Examen du module</a>
      ${exam ? `<span class="badge ${exam.passed ? 'ok' : 'ko'}">${exam.passed ? 'Validé' : 'À retenter'} · meilleur ${pct(exam.best)}</span>` : ''}</p>`
      : `<p class="hint">Demandez dans le chat : « ajoute le module « ${esc(m.title)} » du programme ${esc(prog.subject.name)} ${esc(prog.levelName.toLowerCase())} ».</p>`}
      </li>`;
    }).join('')}</ol>`;
}

async function lessonPage(id, lessonId) {
  const prog = await program(id);
  const { lesson, module, next } = findLesson(prog, lessonId);
  P.openLesson(state, id, lessonId);
  persist();
  studying = true;
  view.innerHTML = `
    <p class="crumbs"><a href="#/">Catalogue</a> › <a href="#/programme/${esc(id)}">${esc(prog.subject.name)} · ${esc(prog.levelName)}</a> › ${esc(module.title)}</p>
    <h1>${esc(lesson.title)}</h1>
    <div class="depth" role="group" aria-label="Longueur de la leçon">
      <button type="button" data-depth="essentiel">Essentiel</button><button type="button" data-depth="approfondi">Approfondi</button>
    </div>
    <div class="prose">${markdown(lesson.essentiel)}</div>
    <div id="visuals"></div>
    <div class="prose deep">${markdown(lesson.approfondi)}</div>
    <aside class="keypoints"><h2>À retenir</h2><ul>${lesson.keyPoints.map(k => `<li>${inline(k)}</li>`).join('')}</ul></aside>
    <section id="quiz"><h2>Quiz</h2></section>
    <p class="nav-lesson">${next
      ? `<a class="btn ghost" href="#/lecon/${esc(id)}/${esc(next.lesson.id)}">Leçon suivante : ${esc(next.lesson.title)} →</a>`
      : `<a class="btn ghost" href="#/examen/${esc(id)}/${esc(module.id)}">Passer l’examen du module →</a>`}</p>`;

  const setDepth = depth => {
    state.settings.depth = depth;
    persist();
    view.querySelector('.deep').hidden = depth !== 'approfondi';
    view.querySelectorAll('[data-depth]').forEach(b => b.setAttribute('aria-pressed', b.dataset.depth === depth));
  };
  view.querySelectorAll('[data-depth]').forEach(b => b.addEventListener('click', () => setDepth(b.dataset.depth)));
  setDepth(state.settings.depth);
  const holder = view.querySelector('#visuals');
  cleanups.push(...lesson.visuals.map(v => mountVisual(holder, v)));
  questionSet(view.querySelector('#quiz'), lesson.quiz.map(q => ({ ...q, key: `${id}/${q.id}` })), {
    submit: results => {
      const r = P.submitQuiz(state, `${id}/${lesson.id}`, results);
      return `Leçon terminée. Meilleur score : ${pct(r.best)}.`;
    },
  });
}

async function examPage(id, moduleId) {
  const prog = await program(id);
  const module = prog.modules.find(m => m.id === moduleId);
  if (!module?.lessons.length) throw new Error('Examen indisponible.');
  studying = true;
  view.innerHTML = `
    <p class="crumbs"><a href="#/programme/${esc(id)}">${esc(prog.subject.name)} · ${esc(prog.levelName)}</a></p>
    <h1>Examen : ${esc(module.title)}</h1>
    <p>${module.exam.length} questions. Le module est validé à partir de ${pct(P.PASS_MARK)}. La correction s’affiche à la fin.</p>
    <section id="exam"></section>`;
  questionSet(view.querySelector('#exam'), shuffle(module.exam).map(q => ({ ...q, key: `${id}/${q.id}` })), {
    submit: results => {
      const r = P.submitExam(state, `${id}/${moduleId}`, results);
      return r.last >= P.PASS_MARK ? 'Module validé, bravo !' : 'Pas encore validé : relisez les leçons puis retentez. Les questions ratées reviendront en révision.';
    },
  });
}

// Formulaire de questions à choix multiples avec correction.
function questionSet(root, questions, { submit }) {
  const items = questions.map((q, n) => {
    const choices = shuffle([{ text: q.ok, correct: true }, ...q.no.map(text => ({ text, correct: false }))]);
    const feedback = h('p', { class: 'feedback', hidden: true });
    const labels = choices.map(c => {
      const input = h('input', { type: 'radio', name: `q${n}`, required: true });
      const label = h('label', { class: 'choice' }, input, h('span', {}));
      label.lastChild.innerHTML = inline(c.text);
      return { label, input, ...c };
    });
    const fieldset = h('fieldset', {}, h('legend', {}), labels.map(l => l.label), feedback);
    fieldset.firstChild.innerHTML = `${n + 1}. ${inline(q.q)}`;
    return { q, fieldset, labels, feedback };
  });
  const result = h('div', { class: 'result', 'aria-live': 'polite' });
  const button = h('button', { type: 'submit', class: 'btn' }, 'Valider mes réponses');
  const form = h('form', {}, items.map(i => i.fieldset), button, result);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const results = items.map(({ q, fieldset, labels, feedback }) => {
      const correct = labels.some(l => l.correct && l.input.checked);
      for (const l of labels) {
        l.input.disabled = true;
        if (l.correct) l.label.classList.add('right');
        else if (l.input.checked) l.label.classList.add('wrong');
      }
      fieldset.classList.add(correct ? 'ok' : 'ko');
      feedback.hidden = false;
      feedback.innerHTML = `<strong>${correct ? 'Juste.' : 'Faux.'}</strong> ${inline(q.why)}`;
      return { key: q.key, correct };
    });
    const message = submit(results);
    persist();
    const good = results.filter(r => r.correct).length;
    button.remove();
    result.replaceChildren(h('p', {}, h('strong', {}, `${good} / ${results.length}. `), message),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => render() }, 'Recommencer'));
    updateNav();
  });
  root.append(form);
}

async function reviewPage() {
  const keys = P.dueReviews(state);
  const found = [];
  for (const key of keys) {
    const [programId, qid] = key.split('/');
    try {
      const prog = await program(programId);
      const q = prog.modules.flatMap(m => [...m.lessons.flatMap(l => l.quiz), ...(m.exam ?? [])]).find(x => x.id === qid);
      if (q) found.push({ ...q, key });
    } catch { /* programme supprimé */ }
  }
  const later = Object.values(state.reviews).map(r => r.due).filter(d => d > P.dayKey()).sort();
  view.innerHTML = `<h1>Révisions</h1><p>${found.length
    ? `${found.length} question${found.length > 1 ? 's' : ''} à revoir aujourd’hui (10 au plus à la fois).`
    : `Rien à réviser aujourd’hui.${later.length ? ` Prochaine révision le ${new Date(`${later[0]}T12:00`).toLocaleDateString('fr-FR')}.` : ''}`}</p><section id="review"></section>`;
  if (!found.length) return;
  studying = true;
  questionSet(view.querySelector('#review'), shuffle(found).slice(0, 10), {
    submit: results => {
      results.forEach(r => P.answerReview(state, r.key, r.correct));
      return 'Les bonnes réponses reviendront plus tard, les autres demain.';
    },
  });
}

async function statsPage() {
  const list = await Promise.all(allPrograms().map(p => program(p.id)));
  const days = P.lastDays(state, 14);
  const max = Math.max(60, ...days.map(d => d.seconds));
  const total = Object.values(state.time).reduce((a, b) => a + b, 0);
  const quizzes = Object.values(state.quizzes);
  const done = Object.values(state.lessons).filter(l => l.completedAt).length;
  const passed = Object.values(state.exams).filter(e => e.passed).length;
  const fmtDay = d => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const started = list.filter(p => Object.keys(state.lessons).some(k => k.startsWith(`${p.id}/`)));
  const tile = (value, label) => `<div class="tile"><strong>${value}</strong><span>${label}</span></div>`;
  view.innerHTML = `
    <h1>Mes statistiques</h1>
    <div class="tiles">
      ${tile(done, 'leçons terminées')}${tile(minutes(total), 'temps d’étude')}${tile(`${P.streak(state)} j`, 'série en cours')}
      ${tile(quizzes.length ? pct(quizzes.reduce((a, q) => a + q.best, 0) / quizzes.length) : '–', 'score moyen aux quiz')}
      ${tile(passed, 'examens validés')}${tile(Object.keys(state.reviews).length, 'questions à consolider')}
    </div>
    <h2>Temps d’étude sur 14 jours (minutes)</h2>
    <div class="chart">${days.map(d => `<div class="col" tabindex="0" data-tip="${fmtDay(d.day)} : ${Math.round(d.seconds / 60)} min"><span style="height:${(d.seconds / max) * 100}%"></span></div>`).join('')}</div>
    <div class="chart-axis"><span>${fmtDay(days[0].day)}</span><span>max. ${Math.round(max / 60)} min</span><span>aujourd’hui</span></div>
    <details><summary>Voir en tableau</summary><table><thead><tr><th>Jour</th><th>Minutes</th></tr></thead><tbody>${days.map(d => `<tr><td>${fmtDay(d.day)}</td><td>${Math.round(d.seconds / 60)}</td></tr>`).join('')}</tbody></table></details>
    <h2>Programmes commencés</h2>
    ${started.length ? `<ul class="levels wide">${started.map(p => {
      const g = P.programProgress(state, p);
      return `<li><a href="#/programme/${esc(p.id)}"><span>${esc(p.subject.name)} · ${esc(p.levelName)}</span>${bar(g.ratio)}<small>${g.done}/${g.total}</small></a></li>`;
    }).join('')}</ul>` : '<p>Aucun pour le moment.</p>'}
    <h2>Sauvegarde</h2>
    <p>La progression reste dans ce navigateur. Exportez-la pour la garder ou la transférer.</p>
    <p><button type="button" class="btn" id="export">Exporter</button> <label class="btn ghost">Importer<input type="file" id="import" accept="application/json,.json" hidden></label></p>`;

  view.querySelector('#export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    h('a', { href: url, download: `academy-sauvegarde-${P.dayKey()}.json` }).click();
    URL.revokeObjectURL(url);
  });
  view.querySelector('#import').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = P.normalize(JSON.parse(await file.text()));
      if (!confirm('Remplacer la progression de ce navigateur par celle du fichier ?')) return;
      state = imported;
      persist();
      applyTheme();
      render();
    } catch (error) {
      alert(`Import impossible : ${error.message}`);
    }
  });
}

// ---------- Navigation ----------

const routes = { '': home, programme: programPage, lecon: lessonPage, examen: examPage, revisions: reviewPage, stats: statsPage };
let renderId = 0;

async function render() {
  const current = ++renderId;
  cleanups.forEach(stop => stop());
  cleanups = [];
  studying = false;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  try {
    catalog ??= await json('content/catalog.json');
    if (current !== renderId) return;
    await (routes[name] ?? home)(...args);
  } catch (error) {
    console.error(error);
    view.innerHTML = `<h1>Oups</h1><p>${esc(error.message)}</p><p><a href="#/">Retour au catalogue</a></p>`;
  }
  updateNav();
}

function updateNav() {
  const due = P.dueReviews(state).length;
  document.querySelector('#due').textContent = due || '';
  const name = location.hash.split('/')[1] ?? '';
  document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.route === name));
}

function applyTheme() {
  const { theme } = state.settings;
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

document.querySelector('#theme').addEventListener('click', () => {
  const dark = state.settings.theme === 'dark' || (state.settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  state.settings.theme = dark ? 'light' : 'dark';
  persist();
  applyTheme();
});

// Temps d'étude : compté par tranches de 15 s, si la page est visible et utilisée.
for (const type of ['pointerdown', 'keydown', 'scroll', 'pointermove']) addEventListener(type, () => { lastInput = Date.now(); }, { passive: true });
setInterval(() => {
  if (studying && document.visibilityState === 'visible' && Date.now() - lastInput < 180000) {
    P.addTime(state, 15);
    persist();
  }
}, 15000);

addEventListener('hashchange', () => { scrollTo(0, 0); render(); });
addEventListener('storage', e => { if (e.key === P.STORAGE_KEY) state = P.load(localStorage); });
applyTheme();
render();
