/** A loose grouping for saved cards. The person never has to pick one. */
export type Topic = 'friendship' | 'dating' | 'something-else';

export type FeelingId =
  | 'hurt'
  | 'left-out'
  | 'uncertain'
  | 'anxious'
  | 'sad'
  | 'lonely'
  | 'disappointed'
  | 'frustrated'
  | 'angry'
  | 'confused'
  | 'embarrassed'
  | 'guilty'
  | 'jealous'
  | 'overwhelmed'
  | 'hopeful';

export type NeedId =
  | 'safety'
  | 'reassurance'
  | 'clarity'
  | 'consistency'
  | 'respect'
  | 'closeness'
  | 'appreciation'
  | 'belonging'
  | 'honesty'
  | 'space'
  | 'fairness';

export type TrapId =
  | 'mind-reading'
  | 'fortune-telling'
  | 'worst-case'
  | 'always-never'
  | 'its-about-me'
  | 'all-or-nothing'
  | 'feelings-as-facts'
  | 'should';

/**
 * What the safety check found. A crisis means self-harm or immediate danger; abuse means
 * violence, threats or controlling behavior from someone in the person's life.
 */
export type SafetyConcern = 'crisis' | 'abuse';

export type ThinkingTrap = { id: TrapId; quote: string };

/** Which list a line sits in when facts are separated from assumptions. */
export type LineSide = 'known' | 'assumed';

/** One line the person can edit, move to the other list, or remove. */
export type Line = {
  id: string;
  side: LineSide;
  text: string;
  /** The thinking habit in an assumption, quoting the person's own words. */
  trap: ThinkingTrap | null;
};

/** A follow-up question, asked only when essential context is missing. */
export type FollowUp = { id: string; text: string; why: string };
export type Answer = { question: string; answer: string };

/** The six next steps. The person chooses; the app never chooses for them. */
export type NextStepKind = 'ask' | 'wait' | 'express' | 'boundary' | 'let-go' | 'reflect';
export type NextStep = { kind: NextStepKind; note: string };

/**
 * What the AI hands back once it has heard enough: the raw material for the rest of the
 * Clarity Session. Every part is a suggestion the person can correct.
 */
export type Clarity = {
  title: string;
  /** A short, neutral summary of what happened. */
  summary: string;
  topic: Topic;
  feelings: FeelingId[];
  needs: NeedId[];
  facts: string[];
  assumptions: { text: string; trap: ThinkingTrap | null }[];
  unknowns: string[];
  /** A few reasonable possibilities. Never claims about the other person's mind. Empty for abuse. */
  perspectives: string[];
  /** One gentle question about an assumption the facts don't support. */
  honestQuestion: string;
  /** Set when the person describes abuse or control: the concern is named, not explained away. */
  concern: 'abuse' | null;
  /** One warm, tentative line that shows the situation was heard, such as "Waiting on a reply can make the silence feel loud." */
  reflection: string;
};

/** Ways to help someone say their chosen next step in their own voice. */
export type MessageStyle = 'calm' | 'shorter' | 'ask' | 'boundary';
export type MessageHelp = { message: string; tip: string };

/** When to come back to a saved card. */
export type RevisitWhen = 'tomorrow' | 'three-days' | 'next-week';
/** "Did you take the next step?" */
export type StepTaken = 'yes' | 'not-yet' | 'something-else';

export type FeedbackReason = 'not-helpful' | 'inaccurate' | 'judgmental' | 'unsafe';

/**
 * Where a Clarity Session is up to. The same steps run in the chat and on a call. A session now
 * goes share → talk → card: the guide talks the situation through, then lays it out on the card.
 * The steps between follow-up and next-step are from the earlier, step-by-step guide, kept so a
 * conversation saved that way still opens.
 */
export type Stage =
  | 'share'
  | 'talk'
  | 'follow-up'
  | 'feelings'
  | 'sort'
  | 'perspectives'
  | 'next-step'
  | 'card'
  | 'done'
  | 'support';

/** What a guide message shows under it, in the chat. */
export type ChatStep =
  'concern' | 'feelings' | 'sort' | 'perspectives' | 'next-step' | 'card' | 'done' | 'support';

export type ChatMessage = {
  id: string;
  from: 'guide' | 'you';
  text: string;
  /** What the guide says aloud on a call, when it differs from what's shown. */
  spoken?: string;
  /** The reason under a follow-up question. */
  why?: string;
  step?: ChatStep;
  /** The guide offered to put the conversation on a Clarity Card, so "yes" means make it. */
  offersCard?: boolean;
  /** When it was said, in milliseconds since 1970. Older saved chats don't have it. */
  at?: number;
  /**
   * The guide's words to someone coming back after a while: asking whether to pick up where they
   * left off or start fresh, or carrying on. They're the app's, not part of the conversation.
   */
  returning?: 'ask' | 'carry-on';
};

/** One turn of the conversation, as the AI reads it. */
export type ConversationTurn = { from: 'guide' | 'you'; text: string };

/** What the guide says next while talking a situation through. */
export type GuideReply = {
  /** One short, warm turn: a reflection, a gentle question, or both. */
  reply: string;
  /** The situation seems clear enough to offer the Clarity Card. The person decides. */
  offerCard: boolean;
};

/** The steps where the guide checks it has understood, and what it heard in a reply. */
export type CheckStep = 'feelings' | 'sort' | 'perspectives' | 'next-step';

export type Understanding = {
  /** The person agreed, so the guide can go on. */
  agrees: boolean;
  /** The feelings they described instead, if they corrected them. */
  feelings: FeelingId[] | null;
  needs: NeedId[] | null;
  /** Something to add to what they know, or to what they might be assuming. */
  add: { side: LineSide; text: string } | null;
  /** The perspective they picked. */
  perspective: number | null;
  nextStep: NextStep | null;
};
