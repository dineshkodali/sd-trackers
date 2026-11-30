import { describe, expect, it } from 'vitest';
import { checkNewPassword, MIN_PASSWORD_LENGTH } from '../../src/auth/passwordPolicy';

describe('checkNewPassword', () => {
  const long = 'a'.repeat(MIN_PASSWORD_LENGTH);

  it('rejects a password shorter than the minimum, even when it matches', () => {
    const r = checkNewPassword('short', 'short');
    expect(r).toMatchObject({ ok: false, lengthOk: false, matches: true });
    expect(r.error).toContain(String(MIN_PASSWORD_LENGTH));
  });

  it('accepts a password exactly at the minimum length', () => {
    expect(checkNewPassword(long, long).ok).toBe(true);
  });

  it('rejects a long password whose confirmation differs', () => {
    const r = checkNewPassword(long, long + 'x');
    expect(r).toMatchObject({ ok: false, lengthOk: true, matches: false });
    expect(r.error).toMatch(/do not match/);
  });

  it('never treats an empty confirmation as a match', () => {
    expect(checkNewPassword('', '').matches).toBe(false);
  });
});
