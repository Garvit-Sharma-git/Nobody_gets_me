/**
 * Who's calling. The app sends the person's Firebase ID token; it's checked against Google's
 * public keys for Firebase, so the Worker needs no Google secret of its own.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { emailNotConfirmed, notSignedIn } from './errors.js';

const GOOGLE_KEYS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ),
);

/** The signed-in person's id, once their email is confirmed or Google vouched for it. */
export async function signedIn(request: Request, projectId: string): Promise<string> {
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '')
    .trim();
  if (!token) {
    throw notSignedIn();
  }
  let payload;
  try {
    ({ payload } = await jwtVerify(token, GOOGLE_KEYS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    }));
  } catch {
    throw notSignedIn();
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw notSignedIn();
  }
  const provider = (payload.firebase as { sign_in_provider?: string } | undefined)
    ?.sign_in_provider;
  if (payload.email_verified !== true && provider !== 'google.com') {
    throw emailNotConfirmed();
  }
  return payload.sub;
}
