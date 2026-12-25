import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOURNEY_CHAPTERS, journeyProgress, chapterAt } from '../js/portfolio-motion.mjs';

test('journey progress remains valid for short pages and elastic scrolling', () => {
  assert.equal(journeyProgress(-45, 1200), 0);
  assert.equal(journeyProgress(0, 1200), 0);
  assert.equal(journeyProgress(600, 1200), 0.5);
  assert.equal(journeyProgress(1400, 1200), 1);
  assert.equal(journeyProgress(5, 0), 0);
  assert.equal(journeyProgress(5, Infinity), 0);
  assert.equal(journeyProgress(NaN, 100), 0);
});

test('chapter selection uses reading position, handles a very tall chapter and reaches final short landmark', () => {
  const anchors = [{ id: 'a', top: 0 }, { id: 'b', top: 300 }, { id: 'c', top: 2000 }, { id: 'last', top: 2700 }];
  assert.equal(chapterAt(anchors, 0, 600, 2300).id, 'a');
  assert.equal(chapterAt(anchors, 100, 600, 2300).id, 'b');
  assert.equal(chapterAt(anchors, 1600, 600, 2300).id, 'b');
  assert.equal(chapterAt(anchors, 1800, 600, 2300).id, 'c');
  assert.equal(chapterAt(anchors, 2300, 600, 2300).id, 'last');
  assert.equal(chapterAt(anchors, -10, 600, 2300).id, 'a');
  assert.equal(chapterAt([], 0, 600, 0), null);
});

test('every journey chapter corresponds to an existing homepage landmark', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ids = new Set();
  for (const { id, color } of JOURNEY_CHAPTERS) {
    assert.ok(!ids.has(id), id + ' occurs twice');
    ids.add(id);
    assert.ok(html.includes('id="' + id + '"'), id + ' landmark missing');
    assert.match(color, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(JOURNEY_CHAPTERS[0].id, 'home');
  assert.equal(JOURNEY_CHAPTERS.at(-1).id, 'surprise');
});
