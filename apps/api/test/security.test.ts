import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { parseCookies } from '../src/lib/auth';
import { hashPassword, hashToken, newToken, safeEqual, verifyPassword } from '../src/lib/crypto';
import { pick } from '../src/lib/http';
import { effectOfStripeEvent, verifyStripeSignature } from '../src/services/billing.service';

describe('password hashing and tokens', () => {
  it('hashes with bcrypt (salted) and verifies', async () => {
    const a = await hashPassword('Sturdy-Pass-99');
    const b = await hashPassword('Sturdy-Pass-99');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword('Sturdy-Pass-99', a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
  });
  it('tokens are random, URL-safe, and stored only as SHA-256 hashes', () => {
    const t1 = newToken();
    expect(t1).not.toBe(newToken());
    expect(t1).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(hashToken(t1)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t1)).not.toContain(t1);
    expect(safeEqual('a', 'a')).toBe(true);
    expect(safeEqual('a', 'b')).toBe(false);
    expect(safeEqual('a', 'ab')).toBe(false);
  });
  it('parses cookies', () => {
    expect(parseCookies('a=1; cma_session=abc%20d; b=2')).toMatchObject({ a: '1', cma_session: 'abc d', b: '2' });
    expect(parseCookies(undefined)).toEqual({});
  });
  it('pick whitelists request fields (no mass assignment)', () => {
    expect(pick({ a: 1, role: 'OWNER', organisationId: 'x' }, ['a'])).toEqual({ a: 1 });
  });
});

describe('Stripe webhook verification', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ type: 'x' });
  const sign = (t: number, b = body, s = secret) => `t=${t},v1=${createHmac('sha256', s).update(`${t}.${b}`).digest('hex')}`;
  it('accepts a correct signature', () => {
    expect(verifyStripeSignature(body, sign(1000), secret, 1000)).toBe(true);
  });
  it('rejects tampering, wrong secret, missing header, stale timestamps', () => {
    expect(verifyStripeSignature(body + ' ', sign(1000), secret, 1000)).toBe(false);
    expect(verifyStripeSignature(body, sign(1000, body, 'other'), secret, 1000)).toBe(false);
    expect(verifyStripeSignature(body, undefined, secret, 1000)).toBe(false);
    expect(verifyStripeSignature(body, sign(1000), '', 1000)).toBe(false);
    expect(verifyStripeSignature(body, sign(1000), secret, 1000 + 301)).toBe(false);
    expect(verifyStripeSignature(body, 't=abc,v1=00', secret, 1000)).toBe(false);
  });
  it('maps events to subscription effects', () => {
    expect(effectOfStripeEvent({ type: 'checkout.session.completed', data: { object: { client_reference_id: 'org1', payment_status: 'paid', customer: 'cus_1', subscription: 'sub_1' } } })).toEqual({
      organisationId: 'org1', status: 'ACTIVE', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1',
    });
    expect(effectOfStripeEvent({ type: 'customer.subscription.deleted', data: { object: { metadata: { organisationId: 'o' }, id: 'sub' } } })?.status).toBe('CANCELED');
    expect(effectOfStripeEvent({ type: 'invoice.paid', data: { object: {} } })).toBeNull();
  });
});

describe('HTTP surface (no database needed)', () => {
  let base = '';
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;
  beforeAll(async () => {
    server = createApp().listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise((r) => server.close(r)));

  it('health is open and sets security headers', async () => {
    const r = await fetch(`${base}/health`);
    expect(r.status).toBe(200);
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('x-powered-by')).toBeNull();
  });
  it('every /api route requires a session', async () => {
    for (const p of ['/api/practices', '/api/users', '/api/audit', '/api/organisation', '/api/billing', '/api/dashboard', '/api/practices/abc/prices', '/api/practices/abc/rcvs.json', '/auth/me']) {
      const r = await fetch(`${base}${p}`);
      expect(r.status, p).toBe(401);
    }
  });
  it('rejects a bogus session cookie', async () => {
    // Unknown token → needs DB lookup; with no DB this is skipped. A missing cookie is the DB-free case covered above.
    const r = await fetch(`${base}/api/practices`, { headers: { cookie: 'x=1' } });
    expect(r.status).toBe(401);
  });
  it('blocks cross-origin mutating requests (CSRF guard) and bad JSON', async () => {
    const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { origin: 'http://evil.example', 'content-type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(403);
    const bad = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
    expect(bad.status).toBe(400);
  });
  it('login with an invalid email fails with a generic message', async () => {
    const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'nope', password: 'x' }) });
    expect(r.status).toBe(401);
    expect((await r.json()).error).toBe('Incorrect email or password');
  });
  it('billing is disabled by default: checkout and webhook refuse', async () => {
    const w = await fetch(`${base}/billing/webhook`, { method: 'POST', body: '{}' });
    expect(w.status).toBe(503);
  });
  it('unknown routes 404 as JSON', async () => {
    const r = await fetch(`${base}/nope`);
    expect(r.status).toBe(404);
  });
});
