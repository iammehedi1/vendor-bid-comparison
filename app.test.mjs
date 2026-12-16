import assert from 'node:assert/strict';
import { test } from 'node:test';

test('malformed saved browser state falls back to the example data instead of crashing', async () => {
  const main = { innerHTML: '', addEventListener() {} };
  const feedback = { textContent: '', dataset: {}, focus() {} };
  const repo = { href: '', dataset: {}, textContent: '' };
  const storage = new Map([['demo:vendor-bid-comparison:v1', JSON.stringify({ version: 1, data: {} })]]);
  globalThis.document = {
    querySelector(selector) {
      if (selector === '[data-repo]') return repo;
      if (selector === '#workspace') return main;
      if (selector === '#feedback') return feedback;
      return null;
    }
  };
  globalThis.location = { hostname: 'localhost' };
  globalThis.localStorage = {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key)
  };
  await import(new URL('./app.mjs?test=invalid-state', import.meta.url));
  assert.match(main.innerHTML, /Bid comparison matrix/);
  assert.match(feedback.textContent, /could not be read/);
  assert.equal(feedback.dataset.tone, 'error');
});
