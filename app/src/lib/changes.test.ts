import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bordersDiffer, nextChange, previousChange } from './changes.ts';

const changes = [-500, -1, 1, 14, 1914];

test('borders differ only when a change year lies after the earlier year, up to the later one', () => {
  assert.equal(bordersDiffer(changes, 1800, 1900), false);
  assert.equal(bordersDiffer(changes, 1913, 1914), true);
  assert.equal(bordersDiffer(changes, 1914, 1915), false, 'the change happened in 1914 itself');
  assert.equal(bordersDiffer(changes, 1915, 1913), true, 'works backwards too');
  assert.equal(bordersDiffer(changes, 14, 14), false);
});

test('the step from 1 BCE to 1 CE is a single year', () => {
  assert.equal(bordersDiffer(changes, -1, 1), true, '1 CE is a change year');
  assert.equal(bordersDiffer([-1], -1, 1), false, 'no change in 1 CE');
  assert.equal(bordersDiffer([-1], -2, -1), true);
});

test('previous and next change', () => {
  assert.equal(previousChange(changes, 1950), 1914);
  assert.equal(previousChange(changes, 1914), 14, 'from a change year, goes to the one before');
  assert.equal(previousChange(changes, 1), -1);
  assert.equal(previousChange(changes, -500), undefined);
  assert.equal(nextChange(changes, -1), 1);
  assert.equal(nextChange(changes, 14), 1914);
  assert.equal(nextChange(changes, 1914), undefined);
  assert.equal(nextChange([], 5), undefined);
});
