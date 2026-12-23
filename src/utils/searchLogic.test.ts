import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findMatchesInText,
  stepMatchIndex,
  splitTextWithHighlights,
} from './searchLogic.ts';

test('findMatchesInText finds case-insensitive matches with snippets and indices', () => {
  const text = 'Power flow analysis governs electrical power systems across power grids.';
  const matches = findMatchesInText(text, 'power', 4, false);
  assert.equal(matches.length, 3);
  assert.deepEqual(
    matches.map((m) => [m.pageNumber, m.start, m.end, m.indexOnPage]),
    [
      [4, 0, 5, 0],
      [4, 39, 44, 1],
      [4, 60, 65, 2],
    ]
  );
  assert.ok(matches[1].snippet.includes('electrical power systems'));
});

test('findMatchesInText respects matchCase flag', () => {
  const text = 'Power flow and power factor.';
  assert.equal(findMatchesInText(text, 'Power', 1, true).length, 1);
  assert.equal(findMatchesInText(text, 'Power', 1, false).length, 2);
  assert.equal(findMatchesInText(text, '', 1, false).length, 0);
});

test('stepMatchIndex wraps cleanly forward and backward', () => {
  assert.equal(stepMatchIndex(-1, 0, 1), -1);
  assert.equal(stepMatchIndex(-1, 4, 1), 0);
  assert.equal(stepMatchIndex(-1, 4, -1), 3);
  assert.equal(stepMatchIndex(3, 4, 1), 0);
  assert.equal(stepMatchIndex(0, 4, -1), 3);
  assert.equal(stepMatchIndex(1, 4, 1), 2);
});

test('splitTextWithHighlights splits strings accurately without losing characters', () => {
  const input = 'ABCD parameters satisfy AD - BC = 1 for abcd networks.';
  const parts = splitTextWithHighlights(input, 'abcd', false, 2);
  assert.equal(parts.map((p) => p.text).join(''), input);
  const hits = parts.filter((p) => p.isMatch);
  assert.equal(hits.length, 2);
  assert.equal(hits[0].matchIndex, 2);
  assert.equal(hits[1].matchIndex, 3);
});
