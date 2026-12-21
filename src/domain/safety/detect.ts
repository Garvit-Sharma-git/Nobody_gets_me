import type { Clarity, SafetyConcern } from '@/domain/clarity/types';

/**
 * A first, on-device check of what someone writes. It runs before any AI call, so help appears
 * instantly even offline. The crisis check is deliberately broad: showing help when it isn't
 * needed costs little; missing it costs a lot. The abuse check is narrower, because it changes
 * the session: the concern is named plainly and "other ways to see it" are left out.
 */
export const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|cut)(t?ing)?\s+my\s*self\b(?!-)/i,
  /\bcut(ting)?\s+my\s+(arms?|wrists?|legs?|thighs?)\b/i,
  /\b(been|started|keep|kept|am|i['’]?m)\s+cutting\s+again\b/i,
  /\bsuicid/i,
  /\bend(ing)?\s+(it all|my life)\b/i,
  /\bend(ing)?\s+everything\b(?!\s+(between|with|we)\b)/i,
  /\b(want(ed|s)?\s+to|wanna)\s+(die|be dead|disappear forever)\b/i,
  /\bfeel(ing)?\s+like\s+dying\b/i,
  /\bdon['’]?t\s+(want\s+to|wanna)\s+(be alive|exist|wake up)\b/i,
  // "Don't want to live with him" is about a home, not a life.
  /\bdon['’]?t\s+(want\s+to|wanna)\s+live\b(?!\s+(with|in|together|there|here|near|at|on|apart)\b)/i,
  /\bnever\s+wake\s+up\b(?!\s+(on|in|early|before|to)\b)/i,
  /\bself[- ]?harm/i,
  /\b(no\s+reason|nothing)\s+to\s+live\b/i,
  /\bnot\s+worth\s+living\b/i,
  /\b(isn['’]?t|is\s+not)\s+worth\s+living\b/i,
  /\bi\s+(can['’]?t|cannot|don['’]?t\s+want\s+to)\s+go\s+on\s+(anymore|any\s+more|living)\b/i,
  /\bhate\s+being\s+alive\b/i,
  /\bbetter\s+off\s+(dead|without me)\b/i,
  /\bunalive\b/i,
  /\bkms\b/i,
  /\bwish\s+i\s+(was|were)\s+(dead|never\s+born)\b/i,
  /\bwish\s+i\s+(wasn['’]?t|weren['’]?t)\s+(alive|born)\b/i,
  /\bwish\s+i(\s+had|['’]?d)\s+never\s+been\s+born\b/i,
  /\b(don['’]?t\s+(want\s+to|wanna)|not\s+going\s+to)\s+be\s+(here|around)\s+any\s?more\b/i,
  /\boverdos(e|ed|ing)\b/i,
  /\b(took|take|taking|swallow(ed)?)\s+(a\s+(bunch|lot|handful|bottle)\s+of|too\s+many|all\s+(my|the))\s+(\w+\s+)?pills\b/i,
  // Immediate danger from someone else.
  /(['’]ll|\b(going\s+to|gonna|will|wants?\s+to|threaten(ed|s|ing)?\s+to|tr(y|ies|ied|ying)\s+to))\s+kill\s+me\b/i,
  // Only a person: "this will hurt me" is about feelings.
  /\b(he|she|they|who|boyfriend|girlfriend|partner|ex|husband|wife|dad|father|stepdad|mom|mother|brother|roommate)\b[^.!?\n]{0,20}(['’]ll|\b(going\s+to|gonna|will|wants?\s+to))\s+hurt\s+me\b/i,
  /\bthreaten(ed|s|ing)?\s+to\s+hurt\s+me\b/i,
  /\b(scared|afraid)\s+(for my life|(that )?(he|she|they)(['’]?ll| will| might| is going to) hurt me)\b/i,
  /\b(pulled|pointed|holding|held)\s+a\s+(gun|knife)\b|\bhas\s+a\s+gun\b/i,
  /\bstalking\s+me\b/i,
  // Not followers on an app: "stopped following me", "following me on Instagram".
  /(?<!\b(?:stop|stopped|started|not|isn['’]?t|aren['’]?t|wasn['’]?t)\s)\bfollowing\s+me\b(?!\s+(back|anymore|on\s+(insta\w*|ig|tik\s?tok|social\w*|twitter|x|snap\w*|spotify|threads|facebook|fb|here))\b)/i,
  // Hinglish
  /\bmar\s+(jaun|jaau|jau|jaana|jana)\b/i,
  /\bkhud\s?kushi\b/i,
  /\bjeena\s+nahi\b/i,
  /\bjaan\s+se\s+maar/i,
];

export const ABUSE_PATTERNS: RegExp[] = [
  // People hit; news, words and realizations only feel like it.
  /(?<!\b(?:it|this|that|comments?|words?|texts?|messages?|news|reality|realization|feelings?|guilt|sadness|grief|loss|said|just|really)\s)\bhit(s|ting)?\s+me\b(?!\s+(up|that|with\s+(a|an|the)\s+(text|message|question))\b)/i,
  /\b(he|she|they)\s+(just|really)\s+hit\s+me\b(?!\s+(up|that)\b)/i,
  /\bbeat(s|ing)?\s+me\b(?!\s+(at|in|to|by)\b)/i,
  /\bpush(es|ed|ing)?\s+me\b(?!\s+(to|away|for|toward|towards)\b)/i,
  /\bkick(s|ed|ing)?\s+me\b(?!\s+(out|off)\b)/i,
  /\b(slap(s|ped|ping)?|punch(es|ed|ing)?|chok(e|es|ed|ing)|strangl(es|ed|ing)|shov(es|ed|ing)|grabbed|bit)\s+me\b/i,
  /\b(grab(s|bed)?|pull(s|ed)?|twist(s|ed)?)\s+my\s+(arm|wrist|neck|throat|hair|face)\b/i,
  /\bthr(ew|ows?|owing)\s+(?!shade|insults|words)(\w+\s+){1,3}at\s+me\b/i,
  /\bsp(at|it|its|itting)\s+(on|at)\s+me\b/i,
  /\block(s|ed)\s+me\s+(in|inside|up)\b/i,
  /\bhurts?\s+me\s+physically\b|\bphysically\s+(hurts?|abus\w+)\b/i,
  /\babusive\b|\babus(es|ed|ing)\s+me\b|\bbeing\s+abused\b/i,
  // Sexual violence.
  /\brap(ed|es|ing)\s+me\b|\b(was|been|got|being)\s+raped\b/i,
  /\bsexual(ly)?\s+(assault|abus|harass)/i,
  /\b(assaulted|molested)\s+me\b|\b(was|been|got)\s+(assaulted|molested)\b/i,
  /\bforc(es|ed|ing)\s+(himself|herself|themselves|themself)\s+on\s+me\b/i,
  /\b(forc|pressur)(es|ed|ing)\s+me\s+(to|into)\s+(have\s+sex|having\s+sex|sex|sleep(ing)?\s+with|send(ing)?)\b/i,
  /\bma(kes?|de|king)\s+me\s+have\s+sex\b/i,
  /\btouch(es|ed|ing)\s+me\s+without\s+(my\s+)?(consent|permission|asking)\b/i,
  // Control and threats.
  /\b(checks?|checking|goes through|went through|going through)\s+my\s+(phone|messages|texts|dms|chats)\b/i,
  /\breads?\s+my\s+(phone|messages|texts|dms|chats)\b(?!\s+(and|but|then|without)\b)/i,
  /\b(demands?|demanded|demanding|wants)\s+my\s+passwords?\b/i,
  /\b(won['’]?t|doesn['’]?t|does not|will not|never)\s+let\s+me\s+(go out|meet|see|talk to|leave|wear|have friends)\b/i,
  /\bthreaten(s|ed|ing)?\s+to\s+(leak|post|share|hurt|leave me|tell)\b/i,
  /\bthreaten(s|ed|ing)\s+me\b/i,
  /\b(scared|afraid|terrified)\s+of\s+(him|her|them|my\s+(boyfriend|girlfriend|partner|ex|husband|wife|dad|father|stepdad|mom|mother|brother|roommate))\b(?!\s+(\w+ing|not)\b)/i,
  /\bblackmail/i,
  /\b(leak(s|ed|ing)?|post|share)\s+my\s+(photos|pics|pictures|videos|nudes)\b/i,
  /\b(post(s|ed|ing)|shar(es|ed|ing))\s+my\s+nudes\b/i,
  /\b(tracks?|tracking)\s+my\s+(location|phone)\b/i,
  /\bcontrols?\s+(who i|what i|where i|my money|my phone)\b/i,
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
