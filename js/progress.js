// Suivi de progression : fonctions pures sur un objet « état », plus lecture/écriture.
export const STORAGE_KEY = 'academy.progress.v1';
export const INTERVALS = [1, 3, 7, 21]; // jours entre deux révisions
export const PASS_MARK = 0.7;

export function emptyState() {
  return { version: 1, lessons: {}, quizzes: {}, exams: {}, reviews: {}, time: {}, last: null, settings: { detail: 'approfondi', theme: 'auto' } };
}

export function dayKey(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// Accepte une sauvegarde importée et la ramène à une forme sûre ; lève une erreur sinon.
export function normalize(data) {
  if (!isObject(data) || data.version !== 1) throw new Error('Fichier de sauvegarde non reconnu.');
  const state = emptyState();
  for (const k of ['lessons', 'quizzes', 'exams', 'reviews', 'time']) {
    if (data[k] !== undefined && !isObject(data[k])) throw new Error(`Rubrique « ${k} » invalide.`);
    Object.assign(state[k], data[k]);
  }
  for (const k of ['quizzes', 'exams']) {
    for (const [id, r] of Object.entries(state[k])) {
      if (!isObject(r) || !Number.isFinite(r.best) || !Number.isFinite(r.last)) delete state[k][id];
    }
  }
  for (const [id, r] of Object.entries(state.reviews)) {
    if (!isObject(r) || !Number.isInteger(r.stage) || !/^\d{4}-\d\d-\d\d$/.test(r.due)) delete state.reviews[id];
  }
  for (const [d, s] of Object.entries(state.time)) {
    if (!Number.isFinite(s)) delete state.time[d];
  }
  if (isObject(data.last) && typeof data.last.programId === 'string') state.last = data.last;
  if (isObject(data.settings)) {
    if (['essentiel', 'approfondi'].includes(data.settings.detail)) state.settings.detail = data.settings.detail;
    if (['auto', 'light', 'dark'].includes(data.settings.theme)) state.settings.theme = data.settings.theme;
  }
  return state;
}

export function load(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function save(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function openLesson(state, programId, lessonId, today = dayKey()) {
  const key = `${programId}/${lessonId}`;
  state.lessons[key] ??= { openedAt: today };
  state.last = { programId, lessonId };
}

export function completeLesson(state, key, today = dayKey()) {
  state.lessons[key] ??= { openedAt: today };
  state.lessons[key].completedAt ??= today;
}

function record(table, key, score, today) {
  const prev = table[key];
  table[key] = { best: Math.max(score, prev?.best ?? 0), last: score, attempts: (prev?.attempts ?? 0) + 1, date: today };
  return table[key];
}

// results : [{ key, correct }] — les questions ratées entrent dans les révisions.
export function scheduleMistakes(state, results, today = dayKey()) {
  for (const { key, correct } of results) {
    if (!correct) state.reviews[key] = { stage: 0, due: addDays(today, INTERVALS[0]) };
  }
}

const ratio = results => (results.length ? results.filter(r => r.correct).length / results.length : 0);

export function submitQuiz(state, lessonKey, results, today = dayKey()) {
  markActive(state, today);
  scheduleMistakes(state, results, today);
  completeLesson(state, lessonKey, today);
  return record(state.quizzes, lessonKey, ratio(results), today);
}

export function submitExam(state, moduleKey, results, today = dayKey()) {
  markActive(state, today);
  scheduleMistakes(state, results, today);
  const r = record(state.exams, moduleKey, ratio(results), today);
  r.passed = r.best >= PASS_MARK;
  return r;
}

export function answerReview(state, key, correct, today = dayKey()) {
  const item = state.reviews[key];
  if (!item) return;
  markActive(state, today);
  if (!correct) {
    state.reviews[key] = { stage: 0, due: addDays(today, INTERVALS[0]) };
  } else if (item.stage + 1 >= INTERVALS.length) {
    delete state.reviews[key];
  } else {
    const stage = item.stage + 1;
    state.reviews[key] = { stage, due: addDays(today, INTERVALS[stage]) };
  }
}

export function dueReviews(state, today = dayKey()) {
  return Object.keys(state.reviews).filter(k => state.reviews[k].due <= today);
}

export function addTime(state, seconds, today = dayKey()) {
  state.time[today] = (state.time[today] ?? 0) + seconds;
}

// Une évaluation suffit à compter la journée, même très courte.
function markActive(state, today) {
  state.time[today] ??= 0;
}

// Jours consécutifs d'étude, en comptant à partir d'aujourd'hui ou d'hier.
export function streak(state, today = dayKey()) {
  let day = today in state.time ? today : addDays(today, -1);
  let n = 0;
  while (day in state.time) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function lastDays(state, count, today = dayKey()) {
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(today, i - count + 1);
    return { day, seconds: state.time[day] ?? 0 };
  });
}

export function programProgress(state, program) {
  const lessons = program.modules.flatMap(m => m.lessons);
  const done = lessons.filter(l => state.lessons[`${program.id}/${l.id}`]?.completedAt).length;
  return { done, total: lessons.length, ratio: lessons.length ? done / lessons.length : 0 };
}
