import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { Linking } from './support/mocks/react-native.mjs'; // the same stand-in the app gets
import { saveToken } from '../src/lib/api.ts';
import { isPayPageUrl, openPaypalCheckout } from '../src/lib/paypal.ts';

const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const SITE = 'https://ledgerline-saas.vercel.app';

describe('PayPal test checkout from the phone', () => {
  afterEach(async () => {
    mock.restoreAll();
    await saveToken(null);
  });

  it("only opens Ledgerline's own pay page for that plan", () => {
    assert.equal(isPayPageUrl(`${SITE}/pay/plan?plan=scale&t=abc`, 'scale'), true);
    assert.equal(isPayPageUrl(`${SITE}/pay/plan?plan=growth&t=abc`, 'scale'), false);
    assert.equal(isPayPageUrl('https://evil.example/pay/plan?plan=scale&t=abc', 'scale'), false);
    assert.equal(isPayPageUrl(`${SITE}.evil.example/pay/plan?plan=scale&t=abc`, 'scale'), false);
    assert.equal(isPayPageUrl(null, 'scale'), false);
  });

  it('asks the server for a pay link with the saved token and opens it in the browser', async () => {
    await saveToken('abc.def');
    const fetchMock = mock.method(globalThis, 'fetch', async () =>
      reply(200, { url: `${SITE}/pay/plan?plan=scale&t=link` }),
    );
    const open = mock.method(Linking, 'openURL', async () => true);
    await openPaypalCheckout('scale');
    const [url, init] = fetchMock.mock.calls[0].arguments;
    assert.equal(url, `${SITE}/api/billing/pay-link`);
    assert.equal(init.method, 'POST');
    assert.equal(init.body, JSON.stringify({ plan: 'scale' }));
    assert.equal(init.headers.Authorization, 'Bearer abc.def');
    assert.deepEqual(
      open.mock.calls.map((c) => c.arguments[0]),
      [`${SITE}/pay/plan?plan=scale&t=link`],
    );
  });

  it('opens nothing when the server refuses or answers with another address', async () => {
    const open = mock.method(Linking, 'openURL', async () => true);
    mock.method(globalThis, 'fetch', async () => reply(403, { error: 'Only the company owner can do that.' }));
    await assert.rejects(openPaypalCheckout('scale'), /owner/);
    mock.restoreAll();
    mock.method(globalThis, 'fetch', async () =>
      reply(200, { url: 'https://elsewhere.example/pay/plan?plan=scale&t=x' }),
    );
    const open2 = mock.method(Linking, 'openURL', async () => true);
    await assert.rejects(openPaypalCheckout('scale'), /Couldn't open PayPal/);
    assert.equal(open.mock.callCount() + open2.mock.callCount(), 0);
  });
});
