import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PASSWORD_LENGTH, signUpError } from '../src/lib/signup.js';

// A form that passes every check. Each test changes only what it's about.
const valid = { email: 'ann@example.com', confirmEmail: 'ann@example.com', password: 'abcdefgh', confirmPassword: 'abcdefgh' };
const form = (changes) => ({ ...valid, ...changes });

test('a fully matching form with a password of at least 8 characters is fine', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.equal(signUpError(valid), '');
  assert.equal(signUpError(form({ password: 'a much longer passphrase', confirmPassword: 'a much longer passphrase' })), '');
});

// ---- email confirmation ----
test('the confirmation email has to match the email', () => {
  assert.match(signUpError(form({ confirmEmail: 'ann@example.org' })), /emails don't match/);
  assert.match(signUpError(form({ confirmEmail: 'anne@example.com' })), /emails don't match/);
});
test('a missing or empty confirmation email counts as not matching', () => {
  assert.match(signUpError(form({ confirmEmail: '' })), /emails don't match/);
  const { confirmEmail, ...noConfirm } = valid;
  assert.match(signUpError(noConfirm), /emails don't match/);
});
test('emails match regardless of capitals and surrounding spaces', () => {
  assert.equal(signUpError(form({ confirmEmail: 'Ann@Example.COM' })), '');
  assert.equal(signUpError(form({ email: ' ann@example.com', confirmEmail: 'ann@example.com  ' })), '');
});
test('an email mismatch is reported before any password problem', () => {
  assert.match(signUpError(form({ confirmEmail: 'x@example.com', password: 'abc', confirmPassword: 'xyz' })), /emails don't match/);
});

// ---- password confirmation ----
test('a password shorter than 8 characters is too short', () => {
  assert.match(signUpError(form({ password: 'abcdefg', confirmPassword: 'abcdefg' })), /too short/);
  assert.match(signUpError(form({ password: '', confirmPassword: '' })), /too short/);
});
test('the confirmation password has to match the password exactly', () => {
  assert.match(signUpError(form({ confirmPassword: 'abcdefgx' })), /passwords don't match/);
  assert.match(signUpError(form({ confirmPassword: '' })), /passwords don't match/);
  assert.match(signUpError(form({ confirmPassword: 'ABCDEFGH' })), /passwords don't match/);
  assert.match(signUpError(form({ confirmPassword: 'abcdefgh ' })), /passwords don't match/);
});
test('a missing confirmation password counts as not matching', () => {
  const { confirmPassword, ...noConfirm } = valid;
  assert.match(signUpError(noConfirm), /passwords don't match/);
});
test('too short is reported before a password mismatch', () => {
  assert.match(signUpError(form({ password: 'abc', confirmPassword: 'xyz' })), /too short/);
});
