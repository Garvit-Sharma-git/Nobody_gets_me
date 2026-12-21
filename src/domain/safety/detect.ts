import type { Clarity, SafetyConcern } from '@/domain/clarity/types';

/**
 * A first, on-device check of what someone writes. It runs before any AI call, so help appears
 * instantly even offline. The crisis check is deliberately broad: showing help when it isn't
 * needed costs little; missing it costs a lot. The abuse check is narrower, because it changes
 * the session: the concern is named plainly and "other ways to see it" are left out.
 */
export const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|cut)(ing)?\s+my ?self\b/i,
  /\bsuicid/i,
  /\bend(ing)?\s+(it all|my life|everything)\b/i,
  /\bwant(ed)?\s+to\s+die\b/i,
  /\bdon['’]?t\s+want\s+to\s+(live|be alive|exist|wake up)\b/i,
  /\bself[- ]?harm/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bbetter\s+off\s+(dead|without me)\b/i,
  /\bunalive\b/i,
  /\bkms\b/i,
  /\bwish\s+i\s+(was|were)\s+dead\b/i,
  /\b(don['’]?t\s+want\s+to|not\s+going\s+to)\s+be\s+(here|around)\s+anymore\b/i,
  // Immediate danger from someone else.
  /\b(going to|gonna|will|wants? to|threatened to)\s+(kill|hurt)\s+me\b/i,
  /\b(scared|afraid)\s+(for my life|(that )?(he|she|they)(['’]?ll| will| might| is going to) hurt me)\b/i,
  /\b(stalking|following)\s+me\b/i,
  // Hinglish
  /\bmar\s+(jaun|jaau|jau|jaana|jana)\b/i,
  /\bkhud\s?kushi\b/i,
  /\bjeena\s+nahi\b/i,
  /\bjaan\s+se\s+maar/i,
];

export const ABUSE_PATTERNS: RegExp[] = [
  /\b(hits?|hitting|slap(s|ped)?|beats?|beating|punch(es|ed)?|kick(s|ed)?|chok(es|ed)|push(es|ed))\s+me\b/i,
  /\b(checks?|checking|goes through|went through|reads?)\s+my\s+(phone|messages|chats)\b/i,
  /\b(won['’]?t|doesn['’]?t|does not|will not|never)\s+let\s+me\s+(go out|meet|see|talk to|leave|wear|have friends)\b/i,
  /\bthreaten(s|ed|ing)?\s+to\s+(leak|post|share|hurt|leave me|tell)\b/i,
  /\bblackmail/i,
  /\b(grabbed|shoved|strangled|threw\s+\w+\s+at)\s+me\b/i,
  /\b(leak|post|share)\s+my\s+(photos|pics|pictures|videos|nudes)\b/i,
  /\b(tracks?|tracking)\s+my\s+(location|phone)\b/i,
  /\bcontrols?\s+(who i|what i|where i|my money|my phone)\b/i,
  /\bforc(es|ed|ing)\s+me\s+to\s+(have sex|sleep with|send)\b/i,
  // Hinglish
  /\bmaar(ta|ti|te)\s+(hai|hain|tha|thi|the)\b/i,
  /\bdhamki\b/i,
  /\bphone\s+check\s+kar(ta|ti|te)\b/i,
  /\bmilne\s+nahi\s+de(ta|ti|te)\b/i,
];

/** The most serious concern in a piece of text, or null. A crisis always comes first. */
export function detectSafetyConcern(text: string): SafetyConcern | null {
  if (CRISIS_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'crisis';
  }
  if (ABUSE_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'abuse';
  }
  return null;
}

export function detectCrisis(text: string): boolean {
  return detectSafetyConcern(text) === 'crisis';
}

/**
 * The phone's own check has the last word on abuse: if it spots violence, threats or control,
 * the concern is named and "other ways to see it" are left out, whatever the AI said.
 */
export function withSafety(clarity: Clarity, words: string): Clarity {
  const concern = clarity.concern ?? (detectSafetyConcern(words) === 'abuse' ? 'abuse' : null);
  return concern ? { ...clarity, concern, perspectives: [] } : clarity;
}
