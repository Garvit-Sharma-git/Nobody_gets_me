import type { FeedbackReason } from '@/domain/clarity/types';

/** Where in the app a response was flagged. */
export type FeedbackPlace = 'questions' | 'feelings' | 'sort' | 'perspectives' | 'card' | 'message';

export type Feedback = {
  id: string;
  at: string;
  place: FeedbackPlace;
  reason: FeedbackReason;
  /** Optional words about what went wrong. */
  note: string;
};
