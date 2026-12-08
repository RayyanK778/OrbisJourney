import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entityColor, LAND } from './colors.ts';

const distance = (a: string, b: string) =>
  [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);

test('an entity always gets the same color', () => {
  assert.equal(entityColor('sweden', 3), entityColor('sweden', 3));
  assert.match(entityColor('sweden', 3), /^#[0-9a-f]{6}$/);
});

test('different entities usually get different colors', () => {
  const ids = ['sweden', 'denmark', 'ottoman-empire', 'han', 'han-2', 'roman-empire', 'zhou', 'later-zhou'];
  assert.equal(new Set(ids.map(id => entityColor(id, 3))).size, ids.length);
});

test('lower confidence is closer to the land color', () => {
  const [q1, q2, q3] = ([1, 2, 3] as const).map(q => distance(entityColor('roman-empire', q), LAND));
  assert.ok(q1! < q2! && q2! < q3!, `${q1} < ${q2} < ${q3}`);
});
