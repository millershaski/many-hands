import test from 'node:test';
import assert from 'node:assert/strict';
import { notify, onNotice } from '../src/lib/notices.js';

test('everyone listening hears a notice', () => {
  const heard = [];
  const stopA = onNotice((m) => heard.push(`a:${m}`));
  const stopB = onNotice((m) => heard.push(`b:${m}`));
  notify('Saved');
  stopA();
  stopB();
  assert.deepEqual(heard, ['a:Saved', 'b:Saved']);
});
test('after stopping, a listener hears nothing more', () => {
  const heard = [];
  const stop = onNotice((m) => heard.push(m));
  notify('one');
  stop();
  notify('two');
  assert.deepEqual(heard, ['one']);
});
test('a notice with nobody listening goes nowhere, without an error', () => {
  assert.doesNotThrow(() => notify('nobody hears this'));
});
