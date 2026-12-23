import { EngineError, type ReflectionEngine } from '@/application/ports/reflection-engine';
import { demoEngine } from '@/infrastructure/ai/demo-engine';
import { remoteEngine } from '@/infrastructure/ai/remote-engine';
import { isFirebaseConfigured, isRemoteAiOn } from '@/infrastructure/backend/env';

export { queryClient } from '@/infrastructure/backend/query-client';

/** An AI that isn't set up: every request fails, and the chat says it couldn't reach the AI. */
const notSetUp: ReflectionEngine = {
  kind: 'remote',
  followUps: () => Promise.reject(new EngineError('unavailable')),
  converse: () => Promise.reject(new EngineError('unavailable')),
  clarify: () => Promise.reject(new EngineError('unavailable')),
  draft: () => Promise.reject(new EngineError('unavailable')),
  understand: () => Promise.reject(new EngineError('unavailable')),
};

/**
 * The real AI, once the backend is configured and switched on with EXPO_PUBLIC_USE_REMOTE_AI=1.
 * The scripted demo never reaches people: it runs only in the tests, or when a developer asks for
 * it with EXPO_PUBLIC_DEMO_AI=1. Otherwise there are no stand-in replies, only an honest "couldn't
 * reach the AI".
 */
const demoAllowed = process.env.NODE_ENV === 'test' || process.env.EXPO_PUBLIC_DEMO_AI === '1';

export const reflectionEngine: ReflectionEngine =
  isRemoteAiOn && isFirebaseConfigured ? remoteEngine : demoAllowed ? demoEngine : notSetUp;
