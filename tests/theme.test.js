import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { THEME_COLORS, THEME_KEY, readTheme, saveTheme, themeFromSaved } from '../src/lib/theme-choice.js';

const fakeStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
  };
};
const blocked = () => { throw new Error('SecurityError'); };

// ---- src/lib/theme-choice.js ----
test('the app is light when nothing has been chosen', () => {
  assert.equal(readTheme(() => fakeStorage()), 'light');
});
test('the app is dark only when the user turned dark mode on', () => {
  assert.equal(readTheme(() => fakeStorage({ [THEME_KEY]: 'dark' })), 'dark');
  assert.equal(readTheme(() => fakeStorage({ [THEME_KEY]: 'light' })), 'light');
});
test('anything other than "dark" saved means light', () => {
  for (const value of [null, undefined, '', 'Dark', 'system', 'true']) {
    assert.equal(themeFromSaved(value), 'light', String(value));
  }
});
test('blocked storage means light', () => {
  assert.equal(readTheme(blocked), 'light');
});
test('turning dark mode on is remembered, and turning it off goes back to light', () => {
  const storage = fakeStorage();
  saveTheme('dark', () => storage);
  assert.equal(readTheme(() => storage), 'dark');
  saveTheme('light', () => storage);
  assert.equal(readTheme(() => storage), 'light');
});
test('saving with blocked storage does not throw', () => {
  assert.doesNotThrow(() => saveTheme('dark', blocked));
});

// ---- the script in index.html that sets the theme before first paint ----
function runStartupScript({ storage, systemDark }) {
  const html = readFileSync('index.html', 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const meta = { content: THEME_COLORS.light, setAttribute(name, value) { this[name] = value; } };
  const documentElement = { dataset: {} };
  const matchMedia = () => ({ matches: systemDark });
  const context = {
    localStorage: storage,
    matchMedia,
    window: { matchMedia },
    document: { documentElement, querySelector: () => meta },
  };
  vm.runInNewContext(script, context);
  return { theme: documentElement.dataset.theme, barColor: meta.content };
}

test('on load, the app is light even when the device is set to dark', () => {
  assert.deepEqual(runStartupScript({ storage: fakeStorage(), systemDark: true }), { theme: 'light', barColor: THEME_COLORS.light });
});
test('on load, the app is dark when the user turned dark mode on', () => {
  const storage = fakeStorage({ [THEME_KEY]: 'dark' });
  assert.deepEqual(runStartupScript({ storage, systemDark: false }), { theme: 'dark', barColor: THEME_COLORS.dark });
});
test('on load, the app stays light when the user turned dark mode off', () => {
  const storage = fakeStorage({ [THEME_KEY]: 'light' });
  assert.equal(runStartupScript({ storage, systemDark: true }).theme, 'light');
});
test('on load, blocked storage means light', () => {
  const storage = { getItem: blocked };
  assert.equal(runStartupScript({ storage, systemDark: true }).theme, 'light');
});
