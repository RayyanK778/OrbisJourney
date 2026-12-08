import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_VIEW, formatView, parseView } from './url.ts';

test('reads a full view', () => {
  assert.deepEqual(parseView('?year=-323&lat=33&lon=44&zoom=3&sel=macedonian-empire'), {
    year: -323, lat: 33, lon: 44, zoom: 3, sel: 'macedonian-empire',
  });
});

test('falls back to defaults for anything missing or malformed', () => {
  assert.deepEqual(parseView(''), DEFAULT_VIEW);
  assert.deepEqual(parseView('?year=abc&lat=&zoom=NaN&sel=<script>'), DEFAULT_VIEW);
});

test('keeps values in range', () => {
  const v = parseView('?year=0&lat=100&lon=190&zoom=40');
  assert.equal(v.year, 1, 'year 0 does not exist');
  assert.equal(v.lat, 85);
  assert.equal(v.lon, -170);
  assert.equal(v.zoom, 6);
  assert.equal(parseView('?year=-5000').year, -2000);
  assert.equal(parseView('?year=1914.6').year, 1915);
});

test('round-trips', () => {
  const view = { year: -1, lat: 12.345, lon: -77.777, zoom: 2.5, sel: 'rome' };
  assert.deepEqual(parseView(formatView(view)), { ...view, lat: 12.35, lon: -77.78 });
  assert.equal(formatView({ ...DEFAULT_VIEW }).includes('sel'), false);
});
