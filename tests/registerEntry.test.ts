import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  registerEntryId, residentName, dedupeResidents, dedupeArrivals, arrivalsWithoutProfile, currentResidents, findProfile
} from '../src/utils/registerEntry.ts';

describe('registerEntryId', () => {
  it('is the same for the arrival save and the master sync, so one person gets one row', () => {
    assert.equal(registerEntryId(' MST/123 ', 'Jane Doe', '2026-12-24'), registerEntryId('mst/123', 'JANE DOE', '2026-12-24T00:00:00.000Z'));
  });
  it('differs for another stay', () => {
    assert.notEqual(registerEntryId('MST/123', 'Jane Doe', '2026-12-24'), registerEntryId('MST/123', 'Jane Doe', '2027-01-02'));
  });
});

describe('residentName', () => {
  it('drops the "-" placeholder last name', () => {
    assert.equal(residentName('Jane', '-'), 'Jane');
    assert.equal(residentName('Jane', 'Doe'), 'Jane Doe');
  });
});

describe('dedupeResidents', () => {
  const row = (o: any) => ({ id: 'x', hotel: 'H', roomNo: '1', portRef: '', name: 'Jane Doe', checkInDate: '2026-12-24', ...o });
  it('shows one row per person and fills its blanks from the repeats', () => {
    const out = dedupeResidents([
      row({ id: 'a', portRef: 'MST/1', email: 'j@example.com', contactNo: '07', createdAt: '2026-12-24T10:00:00Z' }),
      row({ id: 'b', portRef: 'MST/1', gender: 'Female', createdAt: '2026-12-24T11:00:00Z' })
    ] as any);
    assert.equal(out.length, 1);
    const { id, email, contactNo, gender } = out[0];
    assert.deepEqual({ id, email, contactNo, gender }, { id: 'b', email: 'j@example.com', contactNo: '07', gender: 'Female' });
  });
  it('merges a repeat with no Port Ref and a "-" surname into the referenced row', () => {
    const out = dedupeResidents([row({ id: 'a', portRef: 'MST/1', name: 'Jane' }), row({ id: 'b', name: 'Jane -' })] as any);
    assert.equal(out.length, 1);
    assert.equal(out[0].portRef, 'MST/1');
  });
  it('keeps different people with the same name and different Port Refs', () => {
    assert.equal(dedupeResidents([row({ id: 'a', portRef: 'MST/1' }), row({ id: 'b', portRef: 'MST/2' })] as any).length, 2);
  });
});

describe('dedupeArrivals', () => {
  it('lists a person once, keeping the newest record', () => {
    const out = dedupeArrivals([
      { id: 'a', portReference: 'MST/1', name: 'Jane', createdAt: '2026-12-01' },
      { id: 'b', portReference: 'mst/1 ', name: 'Jane', createdAt: '2026-12-02' }
    ] as any);
    assert.deepEqual(out.map(a => a.id), ['b']);
  });
});

describe('arrivalsWithoutProfile', () => {
  it('returns only the arrivals with no Service User', () => {
    const arrivals = [
      { id: 'a', portReference: 'MST/1', name: 'Jane Doe' },
      { id: 'b', portReference: 'MST/2', name: 'John Roe' },
      { id: 'c', portReference: '', name: 'Sam', dob: '1990-01-01' },
      { id: 'd', portReference: 'MST/3', name: 'Gone', status: 'Cancelled' }
    ];
    const users = [
      { externalReference: 'mst/1', firstName: 'Jane', lastName: 'Doe' },
      { externalReference: '', firstName: 'Sam', lastName: '-', dateOfBirth: '1990-01-01' }
    ];
    assert.deepEqual(arrivalsWithoutProfile(arrivals as any, users as any).map(a => a.id), ['b']);
  });
});

describe('currentResidents', () => {
  const row = (o: any) => ({ id: 'x', hotel: 'H', roomNo: '101', portRef: 'MST/1', name: 'Hayat Adan', checkInDate: '2026-10-27', occupied: 'Yes', ...o });
  const user = (o: any) => ({ externalReference: 'MST/1', firstName: 'Hayat', lastName: 'Adan', status: 'Active', ...o });
  it('lists an occupied resident once and leaves out checked-out rows', () => {
    const out = currentResidents([row({ id: 'a' }), row({ id: 'b', occupied: 'No' }), row({ id: 'c', portRef: 'MST/2', name: 'Gone', occupied: 'No' })] as any, [user({})] as any);
    assert.deepEqual(out.map(r => r.id), ['a']);
  });
  it('leaves out a resident whose profile is discharged or archived', () => {
    assert.equal(currentResidents([row({})] as any, [user({ status: 'Discharged' })] as any).length, 0);
    assert.equal(currentResidents([row({})] as any, [user({ archiveStatus: 'Archived' })] as any).length, 0);
  });
  it('keeps a hand-typed entry that has no profile', () => {
    assert.equal(currentResidents([row({})] as any, [] as any).length, 1);
  });
});

describe('findProfile', () => {
  it('does not link a row to a namesake with another Port Ref', () => {
    assert.equal(findProfile({ portRef: 'MST/9', name: 'Hayat Adan' }, [{ externalReference: 'MST/1', firstName: 'Hayat', lastName: 'Adan' }]), undefined);
  });
});
