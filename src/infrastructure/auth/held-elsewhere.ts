import { z } from 'zod';

import type { HeldElsewhere } from '@/application/ports/personal-data';
import { callWorker } from '@/infrastructure/ai/remote-engine';
import { demoAuth } from '@/infrastructure/auth/demo-auth';
import { attempt } from '@/infrastructure/backend/attempt';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';

const countsSchema = z.object({
  plan: z.string(),
  month: z.string().nullable(),
  sessionsUsed: z.number(),
  countedSessions: z.array(z.object({ at: z.string(), readings: z.number() })),
  // The free trial, from a Worker that has one.
  trial: z
    .object({
      sessionsUsed: z.number(),
      aiRequests: z.number(),
      voiceRequests: z.number(),
      sessions: z.array(z.object({ at: z.string(), replies: z.number() })),
    })
    .optional(),
  requests: z.array(z.object({ period: z.string(), count: z.number() })),
});

const NONE = { plan: 'free', month: null, sessionsUsed: 0, countedSessions: [], requests: [] };

const moment = (value: string | undefined) => {
  const at = Date.parse(value ?? '');
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};

/** What Firebase and the AI Worker hold about the signed-in person. */
export const firebaseHeld: HeldElsewhere = {
  account() {
    const user = requireFirebase().auth.currentUser;
    return (
      user && {
        email: user.email ?? '',
        emailConfirmed: user.emailVerified,
        name: user.displayName,
        photoUrl: user.photoURL,
        signInWith: user.providerData.map((info) => info.providerId),
        createdAt: moment(user.metadata.creationTime),
        lastLogInAt: moment(user.metadata.lastSignInTime),
      }
    );
  },

  async counts() {
    // A build with no Worker has nothing counted anywhere.
    if (!env.aiUrl) {
      return NONE;
    }
    return attempt(
      async () => {
        const response = await callWorker('/my-data', {});
        if (!response.ok) {
          throw new Error(`status ${response.status}`);
        }
        return countsSchema.parse(await response.json());
      },
      { canPass: () => true, withinMs: 8000 },
    );
  },
};

/** The demo has no server: the account is only an email on this phone. */
export const demoHeld: HeldElsewhere = {
  account() {
    const user = demoAuth.user();
    return (
      user && {
        email: user.email,
        emailConfirmed: true,
        name: null,
        photoUrl: null,
        signInWith: ['demo'],
        createdAt: null,
        lastLogInAt: null,
      }
    );
  },
  counts: async () => NONE,
};
