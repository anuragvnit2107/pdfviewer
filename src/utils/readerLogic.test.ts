import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPage,
  clampZoom,
  stepZoom,
  computeFitToWidthZoom,
  computeFitToPageZoom,
  normalizeRotation,
  computeRenderWindow,
  getPresetSettings,
  computeFilterVisuals,
  parseSavedPage,
  formatWarmthLabel,
  estimateTextureMemoryMb,
  DEFAULT_BLUE_LIGHT,
} from './readerLogic';

test('clampPage bounds values safely within document range', () => {
  assert.equal(clampPage(-3, 50), 1);
  assert.equal(clampPage(0, 50), 1);
  assert.equal(clampPage(12.4, 50), 12);
  assert.equal(clampPage(999, 50), 50);
  assert.equal(clampPage(5, 0), 1);
});

test('clampZoom and stepZoom respect min/max limits', () => {
  assert.equal(clampZoom(0.1), 0.5);
  assert.equal(clampZoom(10), 3.0);
  assert.equal(stepZoom(1, 'in') > 1, true);
  assert.equal(stepZoom(1, 'out') < 1, true);
  assert.equal(stepZoom(3.0, 'in'), 3.0);
  assert.equal(stepZoom(0.5, 'out'), 0.5);
});

test('computeFitToWidthZoom fits page cleanly inside container padding', () => {
  const zoom = computeFitToWidthZoom(964, 600, 64);
  assert.equal(zoom, 1.5);
  assert.equal(computeFitToWidthZoom(0, 600), 1);
});

test('computeFitToPageZoom constrains by the tighter dimension', () => {
  assert.equal(computeFitToPageZoom(840, 640, 600, 800, 40), 0.75);
  assert.equal(computeFitToPageZoom(0, 600, 600, 800), 1);
});

test('normalizeRotation wraps cleanly to quarter turns', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
});

test('computeRenderWindow enforces visible plus one above and below and evicts distant pages', () => {
  const result = computeRenderWindow(5, 6, 500, [1, 2, 4, 5, 6, 7, 12], 1);
  assert.deepEqual(result.keepPages, [4, 5, 6, 7]);
  assert.deepEqual(result.evictPages, [1, 2, 12]);
});

test('computeRenderWindow clamps at document start and end', () => {
  const start = computeRenderWindow(1, 1, 10, [1, 2, 3], 1);
  assert.deepEqual(start.keepPages, [1, 2]);
  assert.deepEqual(start.evictPages, [3]);

  const end = computeRenderWindow(10, 10, 10, [8, 9, 10], 1);
  assert.deepEqual(end.keepPages, [9, 10]);
  assert.deepEqual(end.evictPages, [8]);
});

test('Blue Light Filter presets and visual output calculate consistently', () => {
  const reading = getPresetSettings('reading', DEFAULT_BLUE_LIGHT);
  assert.equal(reading.enabled, true);
  assert.equal(reading.warmth, 42);
  assert.equal(reading.brightness, 90);

  const visuals = computeFilterVisuals(reading);
  assert.equal(visuals.isActive, true);
  assert.match(visuals.tintRgba, /^rgba\(255, 152, 46, 0\.14\d*\)$/);
  assert.equal(visuals.brightnessCss, 'brightness(0.9)');

  const off = getPresetSettings('off', reading);
  assert.equal(off.enabled, false);
  assert.equal(computeFilterVisuals(off).isActive, false);
});

test('parseSavedPage and formatWarmthLabel handle edge cases', () => {
  assert.equal(parseSavedPage('42', 100), 42);
  assert.equal(parseSavedPage('999', 100), 100);
  assert.equal(parseSavedPage('bad', 100), 1);
  assert.equal(parseSavedPage(null, 100), 1);
  assert.equal(formatWarmthLabel(0), 'Off');
  assert.equal(formatWarmthLabel(100), '100% · 2800K');
});

test('estimateTextureMemoryMb reflects 4-byte RGBA texture budget', () => {
  // 1024 x 1024 x 4 bytes = exactly 4 MB per page
  assert.equal(estimateTextureMemoryMb(3, 1024, 1024), 12);
});
