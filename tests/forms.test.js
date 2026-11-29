import test from 'node:test';
import assert from 'node:assert/strict';
import { hasUnsavedChanges, inlineSaveValue } from '../src/lib/forms.js';

const blankProject = { name: '', description: '' };
const savedTask = { projectId: 'p1', parentId: null, title: 'Bring tables', description: 'Two folding tables', status: 'doing', assigneeId: 'u1', dueDate: '2026-11-20' };

test('an untouched form has no changes', () => {
  assert.equal(hasUnsavedChanges(blankProject, { ...blankProject }), false);
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask }), false);
});

test('typing a title into a new form is a change', () => {
  assert.equal(hasUnsavedChanges(blankProject, { ...blankProject, name: 'Coat drive' }), true);
});

test('editing an existing value is a change', () => {
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask, description: 'Three folding tables' }), true);
});

test('changing a non-text field is a change', () => {
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask, assigneeId: '' }), true);
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask, parentId: 't2' }), true);
});

test('clearing an existing due date is a change', () => {
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask, dueDate: '' }), true);
});

test('typing and then erasing text is not a change', () => {
  assert.equal(hasUnsavedChanges(blankProject, { ...blankProject, name: '' }), false);
});

test('whitespace-only edits are not a change, since saving trims them', () => {
  assert.equal(hasUnsavedChanges(blankProject, { ...blankProject, name: '   ' }), false);
  assert.equal(hasUnsavedChanges(savedTask, { ...savedTask, title: 'Bring tables  ' }), false);
});

test('empty, null and undefined count as the same empty value', () => {
  assert.equal(hasUnsavedChanges({ dueDate: null, assigneeId: undefined }, { dueDate: '', assigneeId: '' }), false);
});

test('missing arguments do not crash', () => {
  assert.equal(hasUnsavedChanges(), false);
  assert.equal(hasUnsavedChanges(undefined, { title: 'x' }), true);
});

// ---- edit in place (project name and description, task title and description) ----
test('leaving a changed field saves the trimmed text', () => {
  assert.equal(inlineSaveValue('  Coat drive ', 'Food drive'), 'Coat drive');
});
test('leaving an unchanged field saves nothing, even with extra spaces', () => {
  assert.equal(inlineSaveValue('Food drive', 'Food drive'), null);
  assert.equal(inlineSaveValue('Food drive  ', 'Food drive'), null);
});
test('a required field left empty saves nothing, so it goes back to its value', () => {
  assert.equal(inlineSaveValue('   ', 'Food drive', true), null);
  assert.equal(inlineSaveValue('', 'Food drive', true), null);
});
test('an optional field can be cleared', () => {
  assert.equal(inlineSaveValue('', 'Saturday'), '');
  assert.equal(inlineSaveValue('  ', 'Saturday'), '');
});
test('an empty optional field with no value yet saves nothing', () => {
  assert.equal(inlineSaveValue('', undefined), null);
  assert.equal(inlineSaveValue('', ''), null);
});
