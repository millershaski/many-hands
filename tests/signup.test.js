import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PASSWORD_LENGTH, signUpPasswordError } from '../src/lib/signup.js';

test('matching passwords of at least 8 characters are fine', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.equal(signUpPasswordError({ password: 'abcdefgh', confirmPassword: 'abcdefgh' }), '');
  assert.equal(signUpPasswordError({ password: 'a much longer passphrase', confirmPassword: 'a much longer passphrase' }), '');
});
test('a password shorter than 8 characters is too short', () => {
  assert.match(signUpPasswordError({ password: 'abcdefg', confirmPassword: 'abcdefg' }), /too short/);
  assert.match(signUpPasswordError({ password: '', confirmPassword: '' }), /too short/);
});
test('the confirmation has to match the password exactly', () => {
  assert.match(signUpPasswordError({ password: 'abcdefgh', confirmPassword: 'abcdefgx' }), /don't match/);
  assert.match(signUpPasswordError({ password: 'abcdefgh', confirmPassword: '' }), /don't match/);
  assert.match(signUpPasswordError({ password: 'abcdefgh', confirmPassword: 'ABCDEFGH' }), /don't match/);
  assert.match(signUpPasswordError({ password: 'abcdefgh', confirmPassword: 'abcdefgh ' }), /don't match/);
});
test('a missing confirmation counts as not matching', () => {
  assert.match(signUpPasswordError({ password: 'abcdefgh' }), /don't match/);
});
test('too short is reported before a mismatch', () => {
  assert.match(signUpPasswordError({ password: 'abc', confirmPassword: 'xyz' }), /too short/);
});
