import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { accessToken } from '../src/worker/access.js';

const app = {
  team: 'https://team.cloudflareaccess.com',
  audience: 'this-app',
};
const ours = await generateKeyPair('RS256');
const theirs = await generateKeyPair('RS256');
const keys = createLocalJWKSet({
  keys: [{ ...(await exportJWK(ours.publicKey)), kid: 'k', alg: 'RS256' }],
});

const PERSON = { email: 'someone@example.com', sub: 'someone' };
const DEVICE = { common_name: 'phone.access', sub: '' };
const sign = (
  claims = PERSON,
  { aud = app.audience, iss = app.team, exp = '1h', key = ours.privateKey } = {}
) => {
  const jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k' })
    .setAudience(aud)
    .setIssuer(iss);
  if (exp) jwt.setExpirationTime(exp);
  return jwt.sign(key);
};
const ask = (jwt, settings = app) =>
  accessToken(
    new Request('https://x.test/api', {
      headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {},
    }),
    settings,
    keys
  );

test('a valid token says who it is for: a person or a device', async () => {
  assert.equal((await ask(await sign())).email, PERSON.email);
  const device = await ask(await sign(DEVICE));
  assert.equal(device.common_name, DEVICE.common_name);
  assert.equal(device.email, undefined);
});

test('everything else is refused', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const claims = { ...PERSON, aud: app.audience, iss: app.team, exp: 9e9 };
  const secret = new TextEncoder().encode('x'.repeat(32));
  const refused = {
    'no token': null,
    'not a token': 'hello',
    'for another app': await sign(PERSON, { aud: 'other-app' }),
    'from another team': await sign(PERSON, {
      iss: 'https://evil.cloudflareaccess.com',
    }),
    'signed by someone else': await sign(PERSON, { key: theirs.privateKey }),
    expired: await sign(PERSON, { exp: '-1m' }),
    'without an end': await sign(PERSON, { exp: null }),
    unsigned: `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify(claims))}.`,
    'another way of signing': await new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256', kid: 'k' })
      .sign(secret),
  };
  for (const [what, jwt] of Object.entries(refused))
    assert.equal(await ask(jwt), null, what);
});

test('nobody gets in before Access is set up, even with a good token', async () => {
  const jwt = await sign();
  assert.equal(await ask(jwt, {}), null);
  assert.equal(await ask(jwt, { team: app.team }), null);
  assert.equal(await ask(jwt, { ...app, audience: '' }), null);
  assert.equal(await ask(jwt, { audience: app.audience }), null);
});
