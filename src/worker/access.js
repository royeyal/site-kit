// The second lock, for a Worker behind Cloudflare Access. Access already asks for
// a login before a request gets here; this makes sure it really did, and for this
// app. If Access is ever switched off by mistake, the API closes instead of
// opening. The project needs the package `jose`.
import { createRemoteJWKSet, jwtVerify } from 'jose';

const keySets = new Map(); // one per team, reused between requests

function keysOf(team) {
  if (!keySets.has(team)) {
    keySets.set(
      team,
      createRemoteJWKSet(new URL('/cdn-cgi/access/certs', team))
    );
  }
  return keySets.get(team);
}

/** What a valid Access token for this app says, or null for anybody else.
    A token that is valid isn't always a person: `email` is there for somebody who
    logged in, and `common_name` for the key of a device (a service token). So the
    site still has to decide who may do what.
    `team` is 'https://….cloudflareaccess.com' and `audience` the AUD of the app.
    Without either of them nobody gets in. `keys` is for the tests. */
export async function accessToken(request, { team, audience }, keys) {
  if (!team || !audience) return null; // not set up yet

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, keys ?? keysOf(team), {
      issuer: team,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp'],
    });
    return payload;
  } catch (error) {
    console.warn('Access token refused:', error.code ?? error.message);
    return null;
  }
}
