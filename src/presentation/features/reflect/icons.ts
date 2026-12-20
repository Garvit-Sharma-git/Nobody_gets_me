import type { NextStepKind, Topic } from '@/domain/clarity/types';
import type { IconName } from '@/presentation/components/icon';

/** How topics and next steps look. Their words live in the domain's taxonomy. */
export const TOPIC_ICON: Record<Topic, IconName> = {
  friendship: 'people-outline',
  dating: 'heart-outline',
  'something-else': 'chatbubble-outline',
};

export const NEXT_STEP_ICON: Record<NextStepKind, IconName> = {
  ask: 'chatbubbles-outline',
  wait: 'time-outline',
  express: 'heart-outline',
  boundary: 'shield-checkmark-outline',
  'let-go': 'leaf-outline',
  reflect: 'bookmark-outline',
};
