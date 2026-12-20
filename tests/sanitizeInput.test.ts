import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeText, sanitizeRecord } from '../src/utils/sanitizeInput.ts';

test('control characters and script elements are removed', () => {
  assert.equal(sanitizeText('a\u0000b<script>alert(1)</script>c'), 'abc');
  assert.equal(sanitizeText('line1\nline2'), 'line1\nline2');
});
test('plain form fields lose every tag; the server keeps ordinary markup', () => {
  assert.equal(sanitizeText('<b onclick="x()">Hi</b>', { stripTags: true }), 'Hi');
  assert.equal(sanitizeText('<b>Hi</b>'), '<b>Hi</b>');
  assert.equal(sanitizeText('3 < 5 and 7 > 2', { stripTags: true }), '3 < 5 and 7 > 2');
});
test('unsafe links are emptied and attachment data URLs are left alone', () => {
  assert.equal(sanitizeText('javascript:alert(1)'), '');
  const img = 'data:image/png;base64,AAAA';
  assert.equal(sanitizeText(img), img);
});
test('records are cleaned deeply and spaces trimmed', () => {
  const out = sanitizeRecord({ name: '  Ann\u0007 ', nested: { note: '<script>x</script>ok' }, list: ['<i>a</i>'], n: 3 }, { stripTags: true });
  assert.deepEqual(out, { name: 'Ann', nested: { note: 'ok' }, list: ['a'], n: 3 });
});
