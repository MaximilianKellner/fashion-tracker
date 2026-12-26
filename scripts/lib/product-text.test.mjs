// Prüft die Erkennung an Beispielen: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASES, HOLDOUT } from './product-text.cases.mjs';
import { parseProductText } from './product-text.mjs';

for (const [text, url, expected] of [...CASES, ...HOLDOUT]) {
  test(text || url, () => {
    const found = parseProductText({ text, url });
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(found[key] ?? null, value, key);
  });
}
