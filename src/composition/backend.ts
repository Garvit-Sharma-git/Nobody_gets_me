import type { ReflectionEngine } from '@/application/ports/reflection-engine';
import { demoEngine } from '@/infrastructure/ai/demo-engine';
import { remoteEngine } from '@/infrastructure/ai/remote-engine';
import { isFirebaseConfigured, isRemoteAiOn } from '@/infrastructure/backend/env';

export { queryClient } from '@/infrastructure/backend/query-client';

/**
 * The real AI is used only when the backend is configured and explicitly switched on with
 * EXPO_PUBLIC_USE_REMOTE_AI=1. Otherwise the clearly labelled demo engine runs.
 */
export const reflectionEngine: ReflectionEngine =
  isRemoteAiOn && isFirebaseConfigured ? remoteEngine : demoEngine;
