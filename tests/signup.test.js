import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMAIL_MISMATCH,
  MIN_PASSWORD_LENGTH,
  PASSWORD_MISMATCH,
  canSignUp,
  emailsMatch,
  mismatches,
  passwordLengthError,
  passwordsMatch,
  SECRET_CODE,
  secretCodeError,
} from '../src/lib/signup.js';

// A form that passes every check. Each test changes only what it's about.
const valid = { email: 'ann@example.com', confirmEmail: 'ann@example.com', password: 'abcdefgh', confirmPassword: 'abcdefgh', secretCode: 'apple' };
const form = (changes) => ({ ...valid, ...changes });
const bothChecked = { email: true, password: true };
const none = { email: false, password: false };

// ---- matching rules ----
test('emails match regardless of capitals and surrounding spaces', () => {
  assert.equal(emailsMatch('ann@example.com', 'Ann@Example.COM'), true);
  assert.equal(emailsMatch(' ann@example.com', 'ann@example.com  '), true);
});
test('different emails, or an empty or missing confirmation, do not match', () => {
  assert.equal(emailsMatch('ann@example.com', 'ann@example.org'), false);
  assert.equal(emailsMatch('ann@example.com', 'anne@example.com'), false);
  assert.equal(emailsMatch('ann@example.com', ''), false);
  assert.equal(emailsMatch('ann@example.com', undefined), false);
});
test('passwords have to match exactly, including capitals and spaces', () => {
  assert.equal(passwordsMatch('abcdefgh', 'abcdefgh'), true);
  assert.equal(passwordsMatch('abcdefgh', 'abcdefgx'), false);
  assert.equal(passwordsMatch('abcdefgh', 'ABCDEFGH'), false);
  assert.equal(passwordsMatch('abcdefgh', 'abcdefgh '), false);
  assert.equal(passwordsMatch('abcdefgh', ''), false);
  assert.equal(passwordsMatch('abcdefgh', undefined), false);
});
test('a password shorter than 8 characters is too short', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.match(passwordLengthError('abcdefg'), /too short/);
  assert.match(passwordLengthError(''), /too short/);
  assert.match(passwordLengthError(), /too short/);
  assert.equal(passwordLengthError('abcdefgh'), '');
});

// ---- marking the boxes ----
test('the mismatch messages', () => {
  assert.equal(EMAIL_MISMATCH, 'Emails do not match.');
  assert.equal(PASSWORD_MISMATCH, 'Passwords do not match.');
});
test('nothing is marked before a confirm box has been checked', () => {
  assert.deepEqual(mismatches(form({ confirmEmail: 'x@example.com', confirmPassword: 'nope' }), {}), none);
  assert.deepEqual(mismatches(form({ confirmEmail: 'x@example.com', confirmPassword: 'nope' })), none);
});
test('once checked, a mismatched email pair is marked', () => {
  assert.deepEqual(mismatches(form({ confirmEmail: 'x@example.com' }), { email: true }), { email: true, password: false });
});
test('once checked, a mismatched password pair is marked', () => {
  assert.deepEqual(mismatches(form({ confirmPassword: 'abcdefgx' }), { password: true }), { email: false, password: true });
});
test('each pair is marked on its own', () => {
  const both = form({ confirmEmail: 'x@example.com', confirmPassword: 'abcdefgx' });
  assert.deepEqual(mismatches(both, { email: true }), { email: true, password: false });
  assert.deepEqual(mismatches(both, { password: true }), { email: false, password: true });
  assert.deepEqual(mismatches(both, bothChecked), { email: true, password: true });
});
test('an empty confirm box is not marked, even after it was checked', () => {
  assert.deepEqual(mismatches(form({ confirmEmail: '', confirmPassword: '' }), bothChecked), none);
});
test('matching pairs are never marked', () => {
  assert.deepEqual(mismatches(valid, bothChecked), none);
  assert.deepEqual(mismatches(form({ confirmEmail: 'ANN@example.com ' }), bothChecked), none);
});
test('fixing either box clears the mark straight away', () => {
  const typo = form({ confirmEmail: 'ann@exmple.com', confirmPassword: 'abcdefgx' });
  assert.deepEqual(mismatches(typo, bothChecked), { email: true, password: true });
  // Fix the confirm boxes.
  assert.deepEqual(mismatches({ ...typo, confirmEmail: 'ann@example.com', confirmPassword: 'abcdefgh' }, bothChecked), none);
  // Or change the boxes above to match the confirm boxes instead.
  assert.deepEqual(mismatches({ ...typo, email: 'ann@exmple.com', password: 'abcdefgx' }, bothChecked), none);
});
test('changing the box above after confirming marks the pair again', () => {
  assert.deepEqual(mismatches(form({ email: 'bob@example.com' }), bothChecked), { email: true, password: false });
  assert.deepEqual(mismatches(form({ password: 'different' }), bothChecked), { email: false, password: true });
});

// ---- whether the form can be sent ----
test('a fully matching form with a long enough password can be sent', () => {
  assert.equal(canSignUp(valid), true);
  assert.equal(canSignUp(form({ confirmEmail: 'Ann@Example.com' })), true);
});
test('the form cannot be sent with mismatched emails', () => {
  assert.equal(canSignUp(form({ confirmEmail: 'x@example.com' })), false);
  assert.equal(canSignUp(form({ confirmEmail: '' })), false);
});
test('the form cannot be sent with a short password, even if both boxes match', () => {
  assert.equal(canSignUp(form({ password: 'abc', confirmPassword: 'abc' })), false);
});
test('the form cannot be sent with mismatched passwords', () => {
  assert.equal(canSignUp(form({ confirmPassword: 'abcdefgx' })), false);
  assert.equal(canSignUp(form({ confirmPassword: '' })), false);
});

// ---- secret code ----
test('the secret code is apple', () => {
  assert.equal(SECRET_CODE, 'apple');
  assert.equal(secretCodeError('apple'), '');
});
test('spaces around the secret code are ignored', () => {
  assert.equal(secretCodeError('  apple '), '');
});
test('any other secret code is refused, including different capitals or nothing', () => {
  for (const code of ['Apple', 'APPLE', 'apples', 'pear', '', undefined]) {
    assert.equal(secretCodeError(code), "That secret code isn't right.", String(code));
  }
});
test('the form cannot be sent without the right secret code', () => {
  assert.equal(canSignUp(form({ secretCode: 'apple' })), true);
  assert.equal(canSignUp(form({ secretCode: 'pear' })), false);
  assert.equal(canSignUp(form({ secretCode: '' })), false);
});
