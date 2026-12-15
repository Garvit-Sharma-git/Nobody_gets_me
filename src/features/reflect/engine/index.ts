import { demoEngine } from '@/features/reflect/engine/demo-engine';
import { remoteEngine } from '@/features/reflect/engine/remote-engine';
import type { ReflectionEngine } from '@/features/reflect/engine/types';
import { isSupabaseConfigured } from '@/lib/env';

/**
 * The real AI is used only when the backend is configured and explicitly switched on with
 * EXPO_PUBLIC_USE_REMOTE_AI=1. Otherwise the clearly labelled demo engine runs.
 */
const useRemote = process.env.EXPO_PUBLIC_USE_REMOTE_AI === '1' && isSupabaseConfigured;

export const reflectionEngine: ReflectionEngine = useRemote ? remoteEngine : demoEngine;
