import { describe, it, expect } from 'vitest';
import { rankServiceUserMatches } from '../../src/utils/serviceUserSearch';

const u = (id: string, first: string, last: string, port: string, su: string) =>
  ({ id, firstName: first, lastName: last, externalReference: port, suReference: su }) as any;
const users = [
  u('1', 'Ann', 'Lee', 'PORT-1001', 'SU-0001'),
  u('2', 'Bo', 'Khan', 'PORT-10010', 'SU-0002'),
  u('3', 'Cy', 'Port', 'NASS-777', 'SU-0003'),
];

describe('rankServiceUserMatches', () => {
  it('puts an exact Port ref first', () => {
    expect(rankServiceUserMatches(users, 'port-1001')[0].id).toBe('1');
  });
  it('matches by prefix and ignores case/spacing', () => {
    expect(rankServiceUserMatches(users, ' port-100 ').map(x => x.id)).toEqual(['1', '2']);
  });
  it('falls back to names, needs 2+ characters', () => {
    expect(rankServiceUserMatches(users, 'khan').map(x => x.id)).toEqual(['2']);
    expect(rankServiceUserMatches(users, 'p')).toEqual([]);
  });
});
