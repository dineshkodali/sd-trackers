import { test } from 'node:test';
import assert from 'node:assert/strict';

// What /api/health answers on each kind of host
let answer = { status: 200, type: 'application/json' };
class FakeXhr {
  status = 0;
  open() {}
  setRequestHeader() {}
  send() { this.status = answer.status; }
  getResponseHeader() { return answer.type; }
}
const store = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const g = globalThis as any;

async function load(host: string, health: typeof answer) {
  answer = health;
  Object.assign(g, { window: { location: { hostname: host, origin: `https://${host}` } }, localStorage: store, sessionStorage: store, XMLHttpRequest: FakeXhr });
  // A fresh copy of the module each time: the probe result is remembered
  return await import(`../src/services/apiService?host=${host}`);
}

test('a static site on its own domain reads the database directly', async () => {
  const api = await load('www.example.org', { status: 404, type: 'text/html' });
  assert.equal(api.shouldPreferDirectSupabase(), true);
});

test('a host with the application server keeps using it', async () => {
  const api = await load('app.example.org', { status: 200, type: 'application/json; charset=utf-8' });
  assert.equal(api.shouldPreferDirectSupabase(), false);
});

test('a server outage is not mistaken for a static site', async () => {
  const api = await load('down.example.org', { status: 502, type: 'text/html' });
  assert.equal(api.shouldPreferDirectSupabase(), false);
});
