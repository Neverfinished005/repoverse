// Run with: node --test tests/search.test.mjs   (Node 18+, nothing to install)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The site uses plain <script> files, so load them the same way: one shared scope.
const ctx = vm.createContext({ console });
for (const f of ['data', 'catalog', 'search']) {
  vm.runInContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), ctx);
}
const { engine, repos, categories, relationships, stacks } = vm.runInContext(
  `({ engine: new SearchEngine(REPOS, CATEGORIES, RELATIONSHIPS),
      repos: REPOS, categories: CATEGORIES, relationships: RELATIONSHIPS, stacks: CURATED_STACKS })`, ctx);

test('words that are also JavaScript built-ins do not crash the search', () => {
  for (const q of ['constructor', '__proto__', 'constructor injection']) {
    assert.doesNotThrow(() => engine.search(q), q);
  }
});

test('synonyms still widen a search', () => {
  assert.ok(engine.search('k8s').some(r => r.repo.id === 'kubernetes'));
});

test('every repo, link and blueprint points at something that exists', () => {
  const ids = new Set(repos.map(r => r.id));
  const niches = new Set(categories.map(c => c.id));
  assert.equal(ids.size, repos.length, 'repo ids are unique');
  assert.deepEqual([...repos].filter(r => !niches.has(r.category)).map(r => r.id), []);
  assert.deepEqual([...relationships].filter(r => !ids.has(r.source) || !ids.has(r.target)).length, 0);
  assert.deepEqual([...stacks].flatMap(s => [...s.steps]).filter(s => !ids.has(s.repoId)).map(s => s.repoId), []);
});
