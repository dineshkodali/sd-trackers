import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// The CI release gate depends on this parser. Node prints "ℹ pass N" on a TTY (Node 24) and TAP "# pass N" when piped (Node 22).
const run = (kind: string, content: string) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'summ-')), 'report.log');
  fs.writeFileSync(file, content);
  const r = spawnSync(process.execPath, ['scripts/ci/summarize.mjs', 'Label', kind, file], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout };
};

describe('scripts/ci/summarize.mjs', () => {
  it('reads the spec-reporter format', () => {
    const r = run('node-test-log', 'ℹ tests 3\nℹ pass 3\nℹ fail 0\nℹ skipped 0\n');
    expect(r.out).toContain('| Label | PASS | 3 | 0 | 0 |');
    expect(r.code).toBe(0);
  });
  it('reads the TAP format and fails on failures, naming the failing test', () => {
    const r = run('node-test-log', '# tests 5\n# pass 4\n# fail 1\n# skipped 0\nnot ok 3 - broken thing\n');
    expect(r.out).toContain('| Label | FAIL | 4 | 1 | 0 |');
    expect(r.out).toContain('broken thing');
    expect(r.code).toBe(1);
  });
  it('reports NOT RUN, never PASS, for an empty report', () => {
    const r = run('node-test-log', '   ');
    expect(r.out).toContain('NOT RUN');
  });
  it('is importable as a CLI', () => {
    expect(() => execFileSync(process.execPath, ['--check', 'scripts/ci/summarize.mjs'])).not.toThrow();
  });
});
