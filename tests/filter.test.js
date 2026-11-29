import test from 'node:test';
import assert from 'node:assert/strict';
import { filterMembers, filterProjects, indentsSubprojects } from '../src/lib/filter.js';

const row = (id, name, description, status, depth = 0) => ({ item: { id, name, description, status }, depth });
const projects = [
  row(1, 'Fix the park benches', 'Two are broken', 'active'),
  row(2, 'Food drive', 'Collect cans at the park', 'active', 1),
  row(3, 'Paint the fence', '', 'completed'),
];
const ids = (list) => list.map((r) => r.item.id);

test('every project shows, active and completed, in tree order with depths kept', () => {
  assert.deepEqual(filterProjects(projects), projects);
});
test('search matches name or description, case-insensitive', () => {
  assert.deepEqual(ids(filterProjects(projects, 'PARK')), [1, 2]);
});
test('search finds completed projects too', () => {
  assert.deepEqual(ids(filterProjects(projects, 'fence')), [3]);
});
test('every search word must match', () => {
  assert.deepEqual(ids(filterProjects(projects, 'park cans')), [2]);
});
test('blank search ignores whitespace', () => {
  assert.deepEqual(ids(filterProjects(projects, '   ')), [1, 2, 3]);
});
test('missing description does not crash', () => {
  assert.deepEqual(ids(filterProjects([{ item: { id: 4, name: 'X', status: 'active' }, depth: 0 }], 'x')), [4]);
});

test('subprojects are indented under their parents when not searching', () => {
  assert.equal(indentsSubprojects(), true);
  assert.equal(indentsSubprojects('  '), true);
});
test('subprojects are not indented while searching', () => {
  assert.equal(indentsSubprojects('park'), false);
});

// ---- Member search ----
const members = [
  { id: 'a', name: 'Ana Lopez', email: 'ana@example.com', phone: '(989) 555-1234' },
  { id: 'b', name: 'Ben Carter', email: 'bcarter@svsu.edu', phone: '(517) 555-9876' },
  { id: 'c', name: 'Chris Ana', email: 'chris@example.org', phone: '(313) 222-0000' },
];
const memberIds = (list) => list.map((m) => m.id);

test('member search: blank search returns everyone', () => {
  assert.deepEqual(memberIds(filterMembers(members, '')), ['a', 'b', 'c']);
  assert.deepEqual(memberIds(filterMembers(members, '   ')), ['a', 'b', 'c']);
  assert.deepEqual(memberIds(filterMembers(members)), ['a', 'b', 'c']);
});
test('member search: matches names case-insensitively', () => {
  assert.deepEqual(memberIds(filterMembers(members, 'BEN')), ['b']);
  assert.deepEqual(memberIds(filterMembers(members, 'ana')), ['a', 'c']);
});
test('member search: matches emails', () => {
  assert.deepEqual(memberIds(filterMembers(members, 'svsu.edu')), ['b']);
  assert.deepEqual(memberIds(filterMembers(members, 'Example.COM')), ['a']);
});
test('member search: matches phone numbers as stored', () => {
  assert.deepEqual(memberIds(filterMembers(members, '(989) 555-1234')), ['a']);
});
test('member search: matches phone numbers by digits, ignoring punctuation', () => {
  assert.deepEqual(memberIds(filterMembers(members, '9895551234')), ['a']);
  assert.deepEqual(memberIds(filterMembers(members, '555-98')), ['b']);
  assert.deepEqual(memberIds(filterMembers(members, '555')), ['a', 'b']);
});
test('member search: every word must match', () => {
  assert.deepEqual(memberIds(filterMembers(members, 'ana example.org')), ['c']);
  assert.deepEqual(memberIds(filterMembers(members, 'ana 989')), ['a']);
});
test('member search: no match returns an empty list', () => {
  assert.deepEqual(memberIds(filterMembers(members, 'zelda')), []);
  assert.deepEqual(memberIds(filterMembers(members, '000-1111')), []);
});
test('member search: punctuation-only words do not match everyone by digits', () => {
  assert.deepEqual(memberIds(filterMembers(members, '()')), []);
});
test('member search: missing fields do not crash', () => {
  assert.deepEqual(memberIds(filterMembers([{ id: 'x', name: 'Solo' }], 'solo')), ['x']);
  assert.deepEqual(memberIds(filterMembers([{ id: 'y' }], '555')), []);
});
