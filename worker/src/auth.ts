/**
 * Who's calling. The app sends the person's Firebase ID token; it's checked against Google's
 * public keys for Firebase, so the Worker needs no Google secret of its own.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { requireAdult } from './age.js';
import { emailNotConfirmed, notSignedIn } from './errors.js';
import { tokenOf } from './tokens.js';

const GOOGLE_KEYS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ),
);

/**
 * The signed-in person's id, once their account has also confirmed being 18 or older. Everything
 * the Worker does for a person goes through this, unless it has a reason to use `signedInAnyAge`.
 */
export async function signedIn(request: Request, projectId: string): Promise<string> {
  const uid = await signedInAnyAge(request, projectId);
  await requireAdult(uid, tokenOf(request) ?? '', projectId);
  return uid;
}

/**
 * The signed-in person's id, once their email is confirmed or Google vouched for it, whatever
 * their age: for deleting an account, and for spotting a crisis before anything else is checked.
 */
export async function signedInAnyAge(request: Request, projectId: string): Promise<string> {
  const token = tokenOf(request);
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
