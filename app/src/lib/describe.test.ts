import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatEntitySpan, wikipediaUrl } from './describe.ts';

test('entity spans say when they run past the site range', () => {
  assert.equal(formatEntitySpan(980, 1700), '980 CE – 1700 CE');
  assert.equal(formatEntitySpan(980, 2023), '980 CE – after 2000 CE');
  assert.equal(formatEntitySpan(-3100, -30), 'before 2000 BCE – 30 BCE');
  assert.equal(formatEntitySpan(-5, -5), '5 BCE');
});

test('Wikipedia links use underscores and escape the rest', () => {
  assert.equal(wikipediaUrl('Kingdom of Denmark'), 'https://en.wikipedia.org/wiki/Kingdom_of_Denmark');
  assert.equal(wikipediaUrl('Hán (state)'), 'https://en.wikipedia.org/wiki/H%C3%A1n_(state)');
});
