import test from 'node:test';
import assert from 'node:assert/strict';
import { memberProfile, profileFromBan } from '../src/lib/members.js';

const when = new Date('2026-01-01');

test('a new profile without a phone is saved with an empty phone', () => {
  assert.deepEqual(memberProfile({ name: 'Ann', email: 'ann@example.com' }), { name: 'Ann', email: 'ann@example.com', phone: '' });
});
test('a new profile keeps a phone when one is given', () => {
  assert.deepEqual(
    memberProfile({ name: 'Ann', email: 'ann@example.com', phone: '(555) 123-4567' }),
    { name: 'Ann', email: 'ann@example.com', phone: '(555) 123-4567' },
  );
});
test('a new profile only has the fields the rules allow', () => {
  assert.deepEqual(Object.keys(memberProfile({ name: 'Ann', email: 'ann@example.com', extra: 1 })).sort(), ['email', 'name', 'phone']);
});

test('lifting a ban restores the saved profile exactly', () => {
  const ban = { id: 'ann', name: 'Ann', email: 'ann@example.com', phone: '(555) 123-4567', memberCreatedAt: when, bannedBy: 'root', createdAt: when };
  assert.deepEqual(profileFromBan(ban), { name: 'Ann', email: 'ann@example.com', phone: '(555) 123-4567', createdAt: when });
});
test('lifting a ban restores a profile that had no phone', () => {
  const ban = { id: 'ann', name: 'Ann', email: 'ann@example.com', phone: '', memberCreatedAt: when, bannedBy: 'root', createdAt: when };
  assert.deepEqual(profileFromBan(ban), { name: 'Ann', email: 'ann@example.com', phone: '', createdAt: when });
});
test('a ban made before profiles were saved restores nothing', () => {
  assert.equal(profileFromBan({ id: 'ann', bannedBy: 'root', createdAt: when }), null);
});
