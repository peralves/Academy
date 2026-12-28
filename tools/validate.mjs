// Vérifie le catalogue et tous les programmes. Usage : node tools/validate.mjs
import { readFile } from 'node:fs/promises';
import { SCHEMA } from '../js/visuals/schema.js';

const root = new URL('../content/', import.meta.url);
const errors = [];
const check = (ok, message) => { if (!ok) errors.push(message); };
const read = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const text = v => typeof v === 'string' && v.trim().length > 0;
const lines = v => Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string');
const slug = v => /^[a-z0-9-]+$/.test(v ?? '');

const catalog = await read('catalog.json');
let programs = 0, lessons = 0, questions = 0;

for (const subject of catalog.categories.flatMap(c => c.subjects)) {
  for (const level of subject.levels) {
    const where = `${subject.id}/${level}.json`;
    check(catalog.levels[level], `${where} : niveau inconnu`);
    let program;
    try { program = await read(where); } catch (error) { errors.push(`${where} : ${error.message}`); continue; }
    programs++;
    check(text(program.title) && text(program.description), `${where} : titre ou description manquant`);
    check(program.modules?.length > 0, `${where} : aucun module`);
    const ids = new Set();
    const unique = id => { check(slug(id), `${where} : identifiant invalide « ${id} »`); check(!ids.has(id), `${where} : identifiant en double « ${id} »`); ids.add(id); };
    const question = q => {
      unique(q.id);
      questions++;
      check(text(q.q) && text(q.ok) && text(q.why), `${where} ${q.id} : question incomplète`);
      check(lines(q.no) && !q.no.includes(q.ok) && new Set(q.no).size === q.no.length, `${where} ${q.id} : mauvaises réponses invalides`);
    };
    for (const m of program.modules ?? []) {
      unique(m.id);
      check(text(m.title) && text(m.summary), `${where} ${m.id} : titre ou résumé manquant`);
      if (!m.lessons?.length) { check(Array.isArray(m.lessons), `${where} ${m.id} : « lessons » doit être une liste`); continue; }
      check(m.exam?.length >= 5, `${where} ${m.id} : examen de moins de 5 questions`);
      m.exam?.forEach(question);
      for (const l of m.lessons) {
        unique(l.id);
        lessons++;
        check(text(l.title) && l.duration > 0, `${where} ${l.id} : titre ou durée manquant`);
        check(lines(l.essentiel) && lines(l.approfondi) && lines(l.keyPoints), `${where} ${l.id} : texte manquant`);
        const words = (l.essentiel ?? []).join(' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
        check(words >= 120, `${where} ${l.id} : cours trop court (${words} mots, 120 au moins)`);
        check(l.quiz?.length >= 3, `${where} ${l.id} : quiz de moins de 3 questions`);
        l.quiz?.forEach(question);
        check(l.visuals?.length > 0, `${where} ${l.id} : aucune illustration`);
        for (const v of l.visuals ?? []) {
          let ok = false;
          try { ok = !!SCHEMA[v.type]?.(v.params ?? {}); } catch { ok = false; }
          check(ok, `${where} ${l.id} : illustration « ${v.type} » inconnue ou mal paramétrée`);
        }
      }
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`OK : ${programs} programmes, ${lessons} leçons, ${questions} questions.`);
