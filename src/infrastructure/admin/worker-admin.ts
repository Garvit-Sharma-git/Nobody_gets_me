import { z } from 'zod';

import type { AdminAccounts } from '@/application/ports/admin';
import { callWorker } from '@/infrastructure/ai/remote-engine';

const moment = z.string().nullable();

const overviewSchema = z.object({
  asOf: z.string(),
  complete: z.boolean(),
  totals: z.object({
    accounts: z.number(),
    active: z.object({ day: z.number(), week: z.number(), month: z.number() }),
    onboarded: z.number(),
    plusRequests: z.number(),
    subscribers: z.number(),
  }),
  accounts: z.array(
    z.object({
      email: z.string().nullable(),
      emailConfirmed: z.boolean(),
      signInWith: z.array(z.string()),
      disabled: z.boolean(),
      createdAt: moment,
      lastSignInAt: moment,
      lastActiveAt: moment,
      age: z.enum(['adult', 'under-18', 'not-answered']),
      onboarded: z.boolean(),
      plusRequestedAt: moment,
      plan: z.enum(['free', 'plus']),
      sessionsUsed: z.number(),
    }),
  ),
});

/**
 * Asks the AI Worker, as the signed-in person. The Worker alone decides who's an admin: to
 * everyone else it answers as if the address didn't exist, and so does this.
 */
export const workerAdmin: AdminAccounts = {
  async load() {
    let response: Response;
    try {
      response = await callWorker('/admin/accounts', {});
    } catch {
      // Nobody signed in, or a build with no Worker.
      return { kind: 'not-admin' };
    }
    if (response.status === 404 || response.status === 401 || response.status === 403) {
      return { kind: 'not-admin' };
    }
    const body = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    if (!response.ok) {
      return { kind: body?.error?.code === 'admin_not_set_up' ? 'not-set-up' : 'unavailable' };
    }
    const parsed = overviewSchema.safeParse(body);
    return parsed.success ? { kind: 'ok', overview: parsed.data } : { kind: 'unavailable' };
  },
};

/** The demo has no server, so it has no admin. */
export const demoAdmin: AdminAccounts = {
  load: async () => ({ kind: 'not-admin' }),
};
