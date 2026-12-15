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
};

/** Ways to help someone say their chosen next step in their own voice. */
export type MessageStyle = 'calm' | 'shorter' | 'ask' | 'boundary';
export type MessageHelp = { message: string; tip: string };

/** When to come back to a saved card. */
export type RevisitWhen = 'tomorrow' | 'three-days' | 'next-week';
/** "Did you take the next step?" */
export type StepTaken = 'yes' | 'not-yet' | 'something-else';

export type FeedbackReason = 'not-helpful' | 'inaccurate' | 'judgmental' | 'unsafe';
