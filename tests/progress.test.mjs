import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/progress.js';
import { markdown } from '../js/md.js';

const day = '2026-03-10';

test('une question ratée revient après 1, 3, 7 puis 21 jours', () => {
  const state = P.emptyState();
  P.submitQuiz(state, 'p/l', [{ key: 'p/q1', correct: false }, { key: 'p/q2', correct: true }], day);
  assert.deepEqual(Object.keys(state.reviews), ['p/q1']);
  assert.deepEqual(P.dueReviews(state, day), []);
  let today = P.addDays(day, 1);
  for (const wait of [3, 7, 21]) {
    assert.deepEqual(P.dueReviews(state, today), ['p/q1']);
    P.answerReview(state, 'p/q1', true, today);
    assert.equal(state.reviews['p/q1'].due, P.addDays(today, wait));
    today = state.reviews['p/q1'].due;
  }
  P.answerReview(state, 'p/q1', true, today);
  assert.equal(state.reviews['p/q1'], undefined);
});

test('une erreur en révision repart de zéro', () => {
  const state = P.emptyState();
  state.reviews.k = { stage: 2, due: day };
  P.answerReview(state, 'k', false, day);
  assert.deepEqual(state.reviews.k, { stage: 0, due: P.addDays(day, 1) });
});

test('quiz et examen gardent le meilleur score', () => {
  const state = P.emptyState();
  P.submitQuiz(state, 'p/l', [{ key: 'a', correct: true }], day);
  P.submitQuiz(state, 'p/l', [{ key: 'a', correct: false }], day);
  assert.equal(state.quizzes['p/l'].best, 1);
  assert.equal(state.quizzes['p/l'].last, 0);
  assert.equal(state.quizzes['p/l'].attempts, 2);
  assert.equal(state.lessons['p/l'].completedAt, day);
  const results = [true, true, true, false].map((correct, i) => ({ key: `e${i}`, correct }));
  assert.equal(P.submitExam(state, 'p/m', results, day).passed, true);
});

test('série de jours, y compris si rien encore aujourd’hui', () => {
  const state = P.emptyState();
  P.addTime(state, 15, '2026-02-28');
  P.addTime(state, 15, '2026-03-01');
  assert.equal(P.streak(state, '2026-03-01'), 2);
  assert.equal(P.streak(state, '2026-03-02'), 2);
  assert.equal(P.streak(state, '2026-03-03'), 0);
});

test('un quiz compte la journée dans la série', () => {
  const state = P.emptyState();
  P.submitQuiz(state, 'p/l', [{ key: 'a', correct: true }], day);
  assert.equal(P.streak(state, day), 1);
});

test('sauvegarde : aller-retour, données douteuses écartées', () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const state = P.emptyState();
  P.openLesson(state, 'p', 'l', day);
  P.save(storage, state);
  assert.deepEqual(P.load(storage), state);
  assert.throws(() => P.normalize({ foo: 1 }));
  assert.throws(() => P.normalize({ version: 1, lessons: [] }));
  const cleaned = P.normalize({ version: 1, reviews: { x: { stage: 'a' } }, time: { [day]: 'beaucoup' }, settings: { theme: '<b>' } });
  assert.deepEqual(cleaned.reviews, {});
  assert.deepEqual(cleaned.time, {});
  assert.equal(cleaned.settings.theme, 'auto');
  store.set(P.STORAGE_KEY, 'pas du json');
  assert.deepEqual(P.load(storage), P.emptyState());
});

test('le Markdown échappe le HTML', () => {
  const html = markdown(['## <script>', '', '- `<a>` et **gras**', '', '| a | b |', '|---|---|', '| 1 | 2 |']);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('<code>&lt;a&gt;</code>'));
  assert.ok(html.includes('<strong>gras</strong>'));
  assert.ok(html.includes('<td>1</td>'));
});
