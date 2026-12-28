# Academy — plateforme d'apprentissage personnelle

Site statique (HTML, CSS, JavaScript, sans dépendance ni build) publié par GitHub Pages depuis `main` : https://peralves.github.io/Academy/
L'utilisateur écrit en français et demande les nouveaux cours dans le chat.

## Commandes
- `node tools/validate.mjs` : vérifie tous les contenus (obligatoire avant de publier).
- `node --test` : teste le suivi de progression.
- `python -m http.server 8765 --bind 127.0.0.1` : aperçu local.

## Ajouter un module
1. Dans `content/<sujet>/<niveau>.json`, remplir `lessons` (environ 3 leçons) et ajouter `exam` (au moins 5 questions) au module visé.
2. Valider, tester, vérifier dans le navigateur, puis commit et push sur `main`.

## Ajouter un sujet
Ajouter le sujet dans `content/catalog.json`, puis créer un fichier par niveau.

## Qualité des cours
- Un vrai cours : explications, exemples, tableaux, pièges courants. `essentiel` vise 200 mots ou plus (le validateur refuse sous 120).
- **Chaque réponse aux quiz et à l’examen doit être enseignée dans `essentiel`**, jamais seulement dans `approfondi`.

## Format
Leçon : `id`, `title`, `duration` (minutes), `essentiel` et `approfondi` (tableaux de lignes Markdown), `keyPoints`, `visuals`, `quiz`.
Question : `{ "id", "q", "ok", "no": [...], "why" }` — `ok` est la bonne réponse ; l'ordre est mélangé à l'affichage.

**Ne jamais renommer ni réutiliser un `id` existant** : la progression enregistrée en dépend. Les identifiants sont uniques dans un fichier.

## Illustrations
Chaque leçon en a au moins une : `{ "type", "title", "params" }`.
Types et paramètres requis : `js/visuals/schema.js`. Code : `js/visuals/`. Exemples : les fichiers de `content/`.
Un nouveau type s'ajoute dans `schema.js` et `js/visuals/index.js`.

## Exigences
- Portugais **européen** (Portugal), jamais brésilien sauf pour signaler une différence.
- Électronique et domotique : rappeler la sécurité dès qu'il est question du secteur 230 V.
- Le dépôt est public : aucune donnée personnelle.
