import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { ApiError, apiText, api } from '../src/lib/api.ts';
import { HEALTH, paysLine, platformPath } from '../src/lib/platform.ts';
import { STATUS, money } from '../src/lib/data.ts';

describe('platform console helpers', () => {
  it('builds the console query with only the filters in use', () => {
    assert.equal(platformPath(1), '/api/platform?page=1');
    assert.equal(platformPath(2, 'growth', 'past_due'), '/api/platform?page=2&plan=growth&health=past_due');
    assert.equal(platformPath(1, '', ''), '/api/platform?page=1');
  });

  it('says how a tenant pays', () => {
    assert.equal(paysLine({ price: 0, pays_with: null }, money), 'Free plan');
    assert.match(paysLine({ price: 4900, pays_with: 'paypal' }, money), /^J\$4,?900 a month · PayPal$/);
    assert.match(paysLine({ price: 4900, pays_with: null }, money), /no payment method$/);
  });

  it('keeps red out of the status and health colours', () => {
    for (const s of Object.values(STATUS)) assert.notEqual(s.tone, 'red');
    for (const h of Object.values(HEALTH)) assert.notEqual(h.tone, 'red');
    assert.equal(STATUS.overdue.tone, 'amber');
  });
});

describe('API client extras', () => {
  afterEach(() => mock.restoreAll());

  it('reads plain-text answers such as CSV exports', async () => {
    mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, text: async () => 'a,b\r\n1,2\r\n' }));
    assert.equal(await apiText('/api/export?table=invoices'), 'a,b\r\n1,2\r\n');
  });

  it('gives a clear message when sign-in is paused', async () => {
    mock.method(globalThis, 'fetch', async () => ({ ok: false, status: 429, json: async () => ({}) }));
    await assert.rejects(
      api('/api/auth/login', { body: {} }),
      (e) => e instanceof ApiError && e.status === 429 && /Too many tries/.test(e.message),
    );
  });

  it('sends every request with an abort signal, so a stuck server times out', async () => {
    const f = mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await api('/api/me');
    assert.ok(f.mock.calls[0].arguments[1].signal);
  });
});
