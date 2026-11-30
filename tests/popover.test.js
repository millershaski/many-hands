import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorPoint, popoverPosition } from '../src/lib/popover.js';

const rect = { left: 100, top: 200, bottom: 236 };
const viewport = { width: 1000, height: 800 };
const size = { width: 300, height: 200 };

// ---- where it opens ----
test('a popup opens at the point that was clicked', () => {
  assert.deepEqual(anchorPoint({ clientX: 420, clientY: 310, detail: 1 }, rect), { x: 420, y: 310 });
});
test('opened from the keyboard, a popup opens under the button', () => {
  assert.deepEqual(anchorPoint({ clientX: 0, clientY: 0, detail: 0 }, rect), { x: 100, y: 236 });
  assert.deepEqual(anchorPoint({ clientX: 50, clientY: 60, detail: 0 }, rect), { x: 100, y: 236 });
});

// ---- staying on screen ----
test('with room, its top-left corner is at the point', () => {
  assert.deepEqual(popoverPosition({ x: 400, y: 300 }, size, viewport), { left: 400, top: 300 });
});
test('near the right edge, it moves left to stay on screen', () => {
  assert.deepEqual(popoverPosition({ x: 900, y: 300 }, size, viewport), { left: 692, top: 300 });
});
test('near the bottom, it opens above the point', () => {
  assert.deepEqual(popoverPosition({ x: 400, y: 700 }, size, viewport), { left: 400, top: 500 });
});
test('with no room above or below, it sits as low as it fits', () => {
  assert.deepEqual(popoverPosition({ x: 400, y: 150 }, { width: 300, height: 700 }, viewport), { left: 400, top: 92 });
});
test('it never goes past the top or left edge', () => {
  assert.deepEqual(popoverPosition({ x: 2, y: 3 }, size, viewport), { left: 8, top: 8 });
  assert.deepEqual(popoverPosition({ x: 400, y: 100 }, { width: 1200, height: 900 }, viewport), { left: 8, top: 8 });
});
