import test from 'node:test';
import assert from 'node:assert/strict';
import { canDictate, insertTranscript, micPosition } from '../src/lib/dictation.js';

// A stand-in for a form field, with the parts canDictate looks at.
const field = (tagName, type, extra = {}) => ({
  tagName,
  type: type ?? (tagName === 'INPUT' ? 'text' : undefined),
  disabled: false,
  readOnly: false,
  dataset: {},
  getAttribute: (name) => (name === 'type' ? type ?? null : null),
  ...extra,
});

// ---- which fields take dictation ----
test('text boxes, search boxes and text areas take dictation', () => {
  assert.equal(canDictate(field('INPUT', 'text')), true);
  assert.equal(canDictate(field('INPUT', 'search')), true);
  assert.equal(canDictate(field('INPUT')), true);
  assert.equal(canDictate(field('TEXTAREA')), true);
});
test('email, password, phone, date and other special fields do not', () => {
  for (const type of ['email', 'password', 'tel', 'date', 'number', 'checkbox', 'radio', 'submit', 'button']) {
    assert.equal(canDictate(field('INPUT', type)), false, type);
  }
});
test('read-only, disabled and opted-out fields do not', () => {
  assert.equal(canDictate(field('INPUT', 'text', { readOnly: true })), false);
  assert.equal(canDictate(field('TEXTAREA', undefined, { disabled: true })), false);
  assert.equal(canDictate(field('INPUT', 'text', { dataset: { noDictation: '' } })), false);
});
test('buttons, selects and nothing at all do not', () => {
  assert.equal(canDictate(field('BUTTON', 'button')), false);
  assert.equal(canDictate(field('SELECT')), false);
  assert.equal(canDictate(null), false);
});

// ---- putting the words in ----
test('dictating into an empty field fills it', () => {
  assert.deepEqual(insertTranscript({ value: '', selectionStart: 0, selectionEnd: 0 }, 'buy folding tables'), { value: 'buy folding tables', caret: 18 });
});
test('words go where the cursor is, with a space after the text before them', () => {
  assert.deepEqual(insertTranscript({ value: 'Bring chairs', selectionStart: 12, selectionEnd: 12 }, 'and tables'), { value: 'Bring chairs and tables', caret: 23 });
  assert.deepEqual(insertTranscript({ value: 'Bring  now', selectionStart: 6, selectionEnd: 6 }, 'chairs'), { value: 'Bring chairs now', caret: 12 });
});
test('no extra space when there already is one', () => {
  assert.deepEqual(insertTranscript({ value: 'Bring ', selectionStart: 6, selectionEnd: 6 }, 'chairs'), { value: 'Bring chairs', caret: 12 });
});
test('selected text is replaced', () => {
  assert.deepEqual(insertTranscript({ value: 'Bring chairs', selectionStart: 6, selectionEnd: 12 }, 'tables'), { value: 'Bring tables', caret: 12 });
});
test('with no cursor position, the words go at the end', () => {
  assert.deepEqual(insertTranscript({ value: 'Bring' }, 'chairs'), { value: 'Bring chairs', caret: 12 });
});
test('nothing heard leaves the field as it was', () => {
  assert.deepEqual(insertTranscript({ value: 'Bring', selectionStart: 2, selectionEnd: 2 }, '  '), { value: 'Bring', caret: 2 });
});
test("the words are cut off at the field's length limit", () => {
  assert.deepEqual(insertTranscript({ value: 'Hi', selectionStart: 2, selectionEnd: 2, maxLength: 8 }, 'there friend'), { value: 'Hi there', caret: 8 });
  assert.deepEqual(insertTranscript({ value: 'Full', selectionStart: 4, selectionEnd: 4, maxLength: 4 }, 'more'), { value: 'Full', caret: 4 });
  assert.deepEqual(insertTranscript({ value: '', selectionStart: 0, selectionEnd: 0, maxLength: -1 }, 'no limit'), { value: 'no limit', caret: 8 });
});

// ---- where the button goes ----
test('the microphone sits inside the right edge, centered on a one-line box', () => {
  assert.deepEqual(micPosition({ top: 100, right: 400, height: 48 }, false), { left: 362, top: 108 });
});
test('in a text area, it sits near the top', () => {
  assert.deepEqual(micPosition({ top: 100, right: 400, height: 160 }, true), { left: 362, top: 106 });
});
