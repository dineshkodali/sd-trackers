import test from 'node:test';
import assert from 'node:assert/strict';
import { openStoredDocument, isOpenableDocument, isShareableLink } from '../src/utils/openStoredDocument.ts';

const b64 = (s: string) => Buffer.from(s).toString('base64');

function setup(popupBlocked = false) {
  const calls = { opened: [] as string[], downloaded: [] as Array<{ name: string; blobType?: string }> };
  const blobTypes = new Map<string, string>();
  let n = 0;
  (globalThis as any).window = {
    location: { href: 'https://app.example.com/' },
    open: (url: string) => { calls.opened.push(url); return popupBlocked ? null : {}; },
  };
  (globalThis as any).document = {
    body: { appendChild() {}, removeChild() {} },
    createElement: () => {
      const a: any = { click() { calls.downloaded.push({ name: a.download, blobType: blobTypes.get(a.href) }); } };
      return a;
    },
  };
  (URL as any).createObjectURL = (blob: Blob) => { const u = `blob:test/${++n}`; blobTypes.set(u, blob.type); return u; };
  (URL as any).revokeObjectURL = () => {};
  return { calls, blobTypes };
}

test('a PDF or image opens in a new tab', () => {
  const { calls } = setup();
  openStoredDocument(`data:application/pdf;base64,${b64('%PDF-1.4')}`, 'cert.pdf');
  openStoredDocument(`data:image/png;base64,${b64('png')}`, 'pic.png');
  assert.equal(calls.opened.length, 2);
  assert.equal(calls.downloaded.length, 0);
});

test('Word, Excel and CSV files are downloaded instead of silently doing nothing', () => {
  const { calls } = setup();
  openStoredDocument(`data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${b64('docx')}`, 'lease.docx');
  openStoredDocument(`data:text/csv;base64,${b64('a,b')}`, 'list.csv');
  assert.equal(calls.opened.length, 0);
  assert.deepEqual(calls.downloaded.map(d => d.name), ['lease.docx', 'list.csv']);
  assert.ok(calls.downloaded.every(d => d.blobType === 'application/octet-stream'));
});

test('an unknown type falls back to the file name, and scriptable types are never opened in the browser', () => {
  const { calls } = setup();
  openStoredDocument(`data:application/octet-stream;base64,${b64('%PDF')}`, 'scan.pdf');
  openStoredDocument(`data:;base64,${b64('x')}`, 'photo.jpg');
  assert.equal(calls.opened.length, 2);
  openStoredDocument(`data:text/html;base64,${b64('<script>1</script>')}`, 'page.html');
  openStoredDocument(`data:image/svg+xml;base64,${b64('<svg onload="1"/>')}`, 'x.svg');
  assert.equal(calls.opened.length, 2, 'html and svg must not be opened');
  assert.equal(calls.downloaded.length, 2, 'html and svg are saved, not rendered');
});

test('a blocked pop-up saves the file instead of leaving a dead button', () => {
  const { calls } = setup(true);
  openStoredDocument(`data:application/pdf;base64,${b64('%PDF')}`, 'cert.pdf');
  assert.equal(calls.downloaded.length, 1);
});

test('remote links open in a new tab; other schemes are refused', () => {
  const { calls } = setup();
  openStoredDocument('https://files.example.com/a.pdf', 'a.pdf');
  openStoredDocument('javascript:alert(1)', 'x');
  assert.deepEqual(calls.opened, ['https://files.example.com/a.pdf']);
});

test('only real http(s) links are offered for copying', () => {
  assert.equal(isShareableLink('https://x.test/a.pdf'), true);
  assert.equal(isShareableLink('data:application/pdf;base64,AAAA'), false);
  assert.equal(isOpenableDocument('data:application/pdf;base64,AAAA'), true);
  assert.equal(isOpenableDocument(''), false);
});
