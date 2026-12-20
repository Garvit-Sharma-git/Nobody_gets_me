import type { LineSide, NextStepKind, Topic } from '@/domain/clarity/types';
import type { IconName } from '@/presentation/components/icon';
import type { ColorName } from '@/presentation/theme/colors';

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

/** A soft colour for each topic's badge. Dark icons read well on all three. */
export const TOPIC_TINT: Record<Topic, ColorName> = {
  friendship: 'mint',
  dating: 'rose',
  'something-else': 'lavender',
};

/** What's known and what's assumed look the same in onboarding's game and in the chat. */
export const SIDE_ICON: Record<LineSide, IconName> = {
  known: 'checkmark-circle-outline',
  assumed: 'help-circle-outline',
};

export const SIDE_TINT: Record<LineSide, ColorName> = {
  known: 'primarySoft',
  assumed: 'peachSoft',
};
