import {
  type ClarifyInput,
  type ConverseInput,
  type DraftInput,
  type FollowUpsResult,
  MAX_FOLLOW_UPS,
  type ReflectionEngine,
  type UnderstandInput,
} from '@/application/ports/reflection-engine';
import type {
  Clarity,
  FeelingId,
  GuideReply,
  LineSide,
  MessageHelp,
  MessageStyle,
  NeedId,
  NextStepKind,
  ThinkingTrap,
  Topic,
  TrapId,
  Understanding,
} from '@/domain/clarity/types';
import { detectSafetyConcern } from '@/domain/safety/detect';

/**
 * A stand-in for the real AI while the backend isn't connected. It follows the rules the real
 * AI must: ask only what's missing, work from the person's own words, never invent context,
 * never force a positive reading, and never choose for them. It can't truly understand what
 * someone writes. Settings says "demo AI" beside the version while it runs.
 */

/** The kinds of situation the demo recognises, to pick sensible wording. */
type Situation =
  'argument' | 'left-out' | 'mixed-signals' | 'texting-first' | 'no-reply' | 'replaying' | 'other';

const SITUATION_PATTERNS: { id: Exclude<Situation, 'other'>; pattern: RegExp }[] = [
  {
    id: 'argument',
    pattern: /\b(fight|fought|argu(e|ed|ing|ment)|yell(ed|ing)?|blew up|snapped at)\b/i,
  },
  {
    id: 'left-out',
    pattern:
      /\b(without me|left (me )?out|not invited|(didn['’]?t|did not) invite|wasn['’]?t invited|excluded|leave me out)\b/i,
  },
  {
    id: 'mixed-signals',
    pattern: /\b(mixed signals|hot and cold|one minute|pull(s|ed|ing)? away)\b/i,
  },
  {
    id: 'texting-first',
    pattern:
      /\b(always (text|message|reach out|call)\w*( (them|him|her))? first|i['’]?m always the one|never (texts?|reaches out|messages) (me )?first|text(ing)? first)\b/i,
  },
  {
    id: 'no-reply',
    pattern:
      /\b(left (me )?on (read|seen)|on read|seen it|no reply|(haven['’]?t|hasn['’]?t|didn['’]?t|not|isn['’]?t|hasn['’]?t been) (replied|replying|responded|responding|texted back|written back)|ghost(ed|ing)?|waiting for (a|their|his|her) (reply|text|message))\b/i,
  },
  {
    id: 'replaying',
    pattern:
      /\b(replay(ing)?|keep thinking about|can['’]?t stop thinking|overthink(ing)?|said something (weird|wrong|stupid|dumb|awkward)|embarrass(ed|ing))\b/i,
  },
];

const DATING =
  /\b(date|dates|dating|dated|crush|boyfriend|girlfriend|bf|gf|partner|situationship|talking stage|my ex|hinge|tinder|bumble|hook(ed)? ?up|kissed|matched)\b/i;
const FRIENDSHIP =
  /\b(friend|friends|bestie|best friend|bff|roommate|group chat|the group|squad)\b/i;

export function situationOf(text: string): Situation {
  return SITUATION_PATTERNS.find(({ pattern }) => pattern.test(text))?.id ?? 'other';
}

export function topicOf(text: string): Topic {
  if (DATING.test(text)) {
    return 'dating';
  }
  return FRIENDSHIP.test(text) ? 'friendship' : 'something-else';
}

// The two follow-ups the demo knows. Each one fills a gap the rest of the session needs.
export const ASK_WHAT_HAPPENED = {
  text: 'What happened, as close to the actual words as you remember?',
  why: 'So we can keep what happened apart from what it might mean.',
};
export const ASK_WHO = {
  text: 'Who is this with, and what are they to you?',
  why: 'So the possibilities fit the relationship.',
};

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Asks only for what's missing: what actually happened, and who it's with. Often nothing. */
export function demoFollowUps(text: string): FollowUpsResult {
  const questions = [];
  if (wordCount(text) < 12) {
    questions.push(ASK_WHAT_HAPPENED);
  }
  if (topicOf(text) === 'something-else') {
    questions.push(ASK_WHO);
  }
  return { questions: questions.slice(0, MAX_FOLLOW_UPS) };
}

const TRAP_PATTERNS: { id: TrapId; pattern: RegExp }[] = [
  {
    id: 'its-about-me',
    pattern: /\b(my fault|because of me|i ruin(ed)?|i['’]?m the problem|it['’]?s me)\b/i,
  },
  {
    id: 'mind-reading',
    pattern:
      /\b(they|he|she)\s+(must|probably|obviously|clearly)\b|\b(doesn['’]?t|don['’]?t|didn['’]?t)\s+(actually\s+|really\s+|even\s+)?(care|like|want|value)\b|\bhates?\s+me\b|\bon purpose\b|\b(thinks?|finds?) (that )?i['’]?m\b/i,
  },
  { id: 'always-never', pattern: /\b(always|never|every\s?time|nobody|no one|everyone)\b/i },
  {
    id: 'fortune-telling',
    pattern: /\bwhat if\b|\bgoing to (leave|ghost|hate|end)\b|\bwill never\b/i,
  },
  { id: 'worst-case', pattern: /\b(ruined|disaster|it['’]?s over|the end|worst)\b/i },
  { id: 'all-or-nothing', pattern: /\b(completely|totally|ruined everything|perfect|nothing)\b/i },
  { id: 'should', pattern: /\b(should(n['’]?t)?|supposed to|must have)\b/i },
  { id: 'feelings-as-facts', pattern: /\bi feel (like )?(they|he|she|nobody|everyone)\b/i },
];

// Readings rather than events, even without a named thinking habit.
const ASSUMPTION =
  /\b(must|probably|obviously|clearly|maybe|seems?|guess|i think|i thought|feel like|felt like|i bet|definitely|pretty sure|matter to|don['’]?t matter|bored of|ignoring me|ignored me|annoyed with me|mad at me|upset with me)\b/i;

// Sentences that only name a feeling. Feelings get their own step, not a place in the facts.
const FEELING_ONLY = /^(i['’]?m|i am|i feel|i felt|i['’]?ve been feeling|feeling)\b/i;

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function shorten(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const asLine = (sentence: string) => capitalize(shorten(sentence.replace(/[.!…]+$/, ''), 140));

/** The thinking habit in a sentence, quoting the person's own words, or null. */
export function trapFor(sentence: string): ThinkingTrap | null {
  const match = TRAP_PATTERNS.find(({ pattern }) => pattern.test(sentence));
  return match ? { id: match.id, quote: shorten(sentence, 90) } : null;
}

const TITLES: Record<Situation, string | null> = {
  argument: 'After an argument',
  'left-out': 'Left out of plans',
  'mixed-signals': 'Mixed signals',
  'texting-first': 'Always texting first',
  'no-reply': 'Waiting on a reply',
  replaying: 'A moment on replay',
  other: null,
};

const SUMMARIES: Record<Situation, string | null> = {
  argument: 'We had an argument, and it’s still on my mind.',
  'left-out': 'Plans were made without me.',
  'mixed-signals': 'They’ve been warm one moment and distant the next.',
  'texting-first': 'I’m usually the one who reaches out first.',
  'no-reply': 'I sent a message and haven’t heard back yet.',
  replaying: 'A moment keeps replaying in my head.',
  other: null,
};

const UNKNOWNS: Record<Situation, string[]> = {
  argument: ['How they feel about it now', 'What they meant by what they said'],
  'left-out': [
    'Why the plan came together the way it did',
    'Whether leaving me out was on purpose',
  ],
  'mixed-signals': ['What they want from this', 'What’s behind the distant moments'],
  'texting-first': ['How they see the balance', 'Whether they know it bothers me'],
  'no-reply': ['What’s going on in their day', 'What they think of my message'],
  replaying: ['How much they even noticed', 'What they actually thought'],
  other: ['What the other person was thinking', 'What else was going on for them'],
};

/** One warm line that shows the situation was heard. Tentative, and never about the other person. */
const REFLECTIONS: Record<Situation, string> = {
  argument: 'An argument with someone close can stay with you long after it ends.',
  'left-out': 'Finding out plans happened without you can really sting.',
  'mixed-signals': 'Warm one moment and distant the next is hard to read.',
  'texting-first': 'Always being the one to reach out can wear you down.',
  'no-reply': 'Waiting on a reply can make the silence feel loud.',
  replaying: 'A moment on replay can feel bigger every time it comes back.',
  other: 'It sounds like this has been on your mind.',
};

const HONEST_QUESTIONS: Record<Situation, string> = {
  argument: 'Do you know how the argument looked from their side?',
  'left-out':
    'Do you know for sure you were left out on purpose, or could the plan have come together quickly?',
  'mixed-signals': 'Have you asked them what they want, or are you reading it from their actions?',
  'texting-first': 'Have you told them you’d like them to reach out sometimes?',
  'no-reply': 'Do you know why they haven’t replied, or only that they haven’t yet?',
  replaying:
    'Do you know they saw it the way you do, or is that the story you’re telling yourself?',
  other: 'What would you need to know to be sure your reading is right?',
};

/**
 * A few reasonable ways to see it. Two leave room for an innocent reason; the last takes the
 * concern seriously, so the app never talks anyone out of what they noticed.
 */
const PERSPECTIVES: Record<Situation, string[]> = {
  argument: [
    'They may be upset too, and waiting to see if you reach out.',
    'Some of what was said in the moment may not have been fully meant, on either side.',
    'There may be a real difference between you that deserves a calm conversation.',
  ],
  'left-out': [
    'It may have come together quickly, without much thought about who was missing.',
    'They might have assumed you were busy or not interested.',
    'Something may have shifted in the friendship, and it’s fair to want to understand what.',
  ],
  'mixed-signals': [
    'They may like you but be unsure what they want.',
    'Things in their life might be affecting how present they can be.',
    'They may not want the same thing you do. Asking would make that clearer.',
  ],
  'texting-first': [
    'They may not be a first-texter with anyone.',
    'They might assume you’ll reach out, because you usually do.',
    'The effort may really be uneven, and it’s reasonable to want that to change.',
  ],
  'no-reply': [
    'They may have read it at a busy moment and meant to reply later.',
    'They might not be sure how to answer, so they’re putting it off.',
    'They may be pulling back. If so, that’s worth knowing, and asking is the clearest way.',
  ],
  replaying: [
    'Other people usually remember moments like this far less than we do.',
    'What felt awkward to you may have barely registered for them.',
    'If something did land badly, a short, honest check-in can clear it up.',
  ],
  other: [
    'There may be context you haven’t seen yet.',
    'It may have less to do with you than it feels right now.',
    'Your concern may be pointing to something real, and it’s worth understanding.',
  ],
};

/**
 * A feeling word only counts when the person says it about themselves, so "he gets angry" is
 * never read as their anger.
 */
const feels = (words: string) =>
  new RegExp(
    `\\b(i['’]?m|i am|i feel|i felt|i was|i['’]?ve been|i get|feeling|makes me|made me|making me|leaves me|left me)\\s+(feel\\s+)?(so\\s+|really\\s+|kind of\\s+|kinda\\s+|a bit\\s+|a little\\s+|pretty\\s+|very\\s+|super\\s+|just\\s+)?(${words})\\b`,
    'i',
  );

const FEELING_WORDS: { id: FeelingId; pattern: RegExp }[] = [
  { id: 'left-out', pattern: /\b(left out|excluded|without me|not invited|leave me out)\b/i },
  { id: 'hurt', pattern: feels('hurt|crushed') },
  { id: 'sad', pattern: feels('sad|upset|down|heartbroken') },
  { id: 'lonely', pattern: feels('lonely|alone|isolated') },
  { id: 'anxious', pattern: feels('anxious|nervous|worried|scared|panicking|on edge|stressed') },
  { id: 'confused', pattern: feels('confused|lost') },
  { id: 'angry', pattern: feels('angry|mad|pissed|furious') },
  { id: 'frustrated', pattern: feels('annoyed|irritated|frustrated|fed up') },
  { id: 'disappointed', pattern: feels('disappointed|let down') },
  { id: 'jealous', pattern: feels('jealous') },
  { id: 'embarrassed', pattern: feels('embarrassed|stupid|awkward|humiliated') },
  { id: 'guilty', pattern: /\b(my fault)\b/i },
  { id: 'overwhelmed', pattern: feels('overwhelmed|drained|exhausted') },
  { id: 'hopeful', pattern: feels('hopeful') },
];

const SITUATION_FEELINGS: Record<Situation, FeelingId[]> = {
  argument: ['hurt', 'frustrated'],
  'left-out': ['left-out', 'hurt'],
  'mixed-signals': ['confused', 'uncertain'],
  'texting-first': ['disappointed', 'frustrated'],
  'no-reply': ['anxious', 'uncertain'],
  replaying: ['embarrassed', 'anxious'],
  other: ['uncertain'],
};

/** When someone describes being hurt, threatened or controlled. */
const CONCERN_FEELINGS: FeelingId[] = ['anxious', 'hurt'];
const CONCERN_NEEDS: NeedId[] = ['safety', 'respect'];

const NEED_WORDS: { id: NeedId; pattern: RegExp }[] = [
  { id: 'respect', pattern: /\b(respect\w*|disrespect\w*)\b/i },
  { id: 'honesty', pattern: /\b(honest\w*|lie|lied|lying)\b/i },
  { id: 'space', pattern: /\b(space|breathing room|time alone)\b/i },
  { id: 'appreciation', pattern: /\b(appreciat\w*|taken for granted)\b/i },
  { id: 'fairness', pattern: /\b(fair|unfair)\b/i },
  { id: 'belonging', pattern: /\b(include\w*|left out|without me)\b/i },
  { id: 'consistency', pattern: /\b(consistent|inconsistent|hot and cold)\b/i },
];

const SITUATION_NEEDS: Record<Situation, NeedId[]> = {
  argument: ['respect', 'closeness'],
  'left-out': ['belonging', 'reassurance'],
  'mixed-signals': ['clarity', 'consistency'],
  'texting-first': ['consistency', 'appreciation'],
  'no-reply': ['reassurance', 'clarity'],
  replaying: ['reassurance'],
  other: ['clarity'],
};

/** Lays the situation out from the person's own words. Nothing in it is invented about them. */
export function buildDemoClarity({ text, answers }: Omit<ClarifyInput, 'supportMode'>): Clarity {
  // Who it's with only shapes the wording; it isn't something that happened.
  const told = [text, ...answers.filter((a) => a.question !== ASK_WHO.text).map((a) => a.answer)];
  const all = [text, ...answers.map((a) => a.answer)].join('\n');
  const situation = situationOf(all);
  const facts: string[] = [];
  const assumptions: Clarity['assumptions'] = [];
  const unknowns: string[] = [];

  for (const sentence of told.flatMap(sentences)) {
    if (sentence.endsWith('?')) {
      // A question the person keeps asking themselves is something they don't know yet.
      unknowns.push(capitalize(shorten(sentence, 140)));
      continue;
    }
    const trap = trapFor(sentence);
    if (trap || ASSUMPTION.test(sentence)) {
      assumptions.push({ text: asLine(sentence), trap });
    } else if (!FEELING_ONLY.test(sentence)) {
      facts.push(asLine(sentence));
    }
  }

  const concern = detectSafetyConcern(all) === 'abuse' ? ('abuse' as const) : null;
  const detectedFeelings = FEELING_WORDS.filter(({ pattern }) => pattern.test(all)).map(
    ({ id }) => id,
  );
  const detectedNeeds = NEED_WORDS.filter(({ pattern }) => pattern.test(all)).map(({ id }) => id);
  const firstSentence = sentences(text)[0]?.replace(/[.!?…]+$/, '') ?? '';

  return {
    title: TITLES[situation] ?? shorten(capitalize(firstSentence) || 'A confusing moment', 40),
    summary: SUMMARIES[situation] ?? `${shorten(capitalize(firstSentence), 140)}.`,
    topic: topicOf(all),
    feelings: [
      ...new Set([
        ...detectedFeelings,
        ...(concern ? CONCERN_FEELINGS : SITUATION_FEELINGS[situation]),
      ]),
    ].slice(0, 3),
    needs: [
      ...new Set([
        ...(concern ? CONCERN_NEEDS : []),
        ...detectedNeeds,
        ...SITUATION_NEEDS[situation],
      ]),
    ].slice(0, 2),
    facts: facts.slice(0, 4),
    assumptions: assumptions.slice(0, 4),
    unknowns: [...unknowns, ...UNKNOWNS[situation]].slice(0, 3),
    // Abuse is named plainly, never explained away with other ways to see it.
    perspectives: concern ? [] : PERSPECTIVES[situation],
    honestQuestion: HONEST_QUESTIONS[situation],
    concern,
    reflection: concern ? '' : REFLECTIONS[situation],
  };
}

const sentenceCase = (text: string) =>
  text
    .replace(/\bi\b/g, 'I')
    .replace(
      /(^|[.?!]\s+)([a-z])/g,
      (_match, start: string, letter: string) => start + letter.toUpperCase(),
    );

/** Takes the heat out of a draft while keeping the person's own words. */
export function soften(draft: string): string {
  const you = '(you(?: guys| all)?)';
  const softened = draft
    .replace(/\b([A-Z]{3,})\b/g, (word) => word.toLowerCase())
    .replace(/!+/g, '.')
    .replace(/\?{2,}/g, '?')
    // "Why do you never…?" accuses; saying how it feels doesn't.
    .replace(
      new RegExp(`\\bwhy (?:do|does|did|would|will) ${you} (?:never|not)\\b([^?.!]*)\\?*`, 'gi'),
      'it feels like $1 don’t$2.',
    )
    .replace(
      new RegExp(`\\bwhy (?:do|does|did) ${you} always\\b([^?.!]*)\\?*`, 'gi'),
      'it sometimes feels like $1$2.',
    )
    .replace(new RegExp(`\\b${you} always\\b`, 'gi'), 'it sometimes feels like $1')
    .replace(new RegExp(`\\b${you} never\\b`, 'gi'), 'it feels like $1 don’t')
    .replace(/\bwhy (?:did|would) you\b([^?.!]*)\?*/gi, 'I’d like to understand why you$1.')
    .replace(/\b(wtf|f+u+c+k+(ing)?|sh+i+t+)\b/gi, '')
    .replace(/\s+([.,?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const calm = sentenceCase(softened);
  return /[.?…]$/.test(calm) ? calm : `${calm}.`;
}

const TIPS: Record<MessageStyle, string> = {
  calm: 'Say how it felt for you, rather than what they are.',
  shorter: 'One clear point lands better than three.',
  ask: 'Ask one open question, then leave room for their answer.',
  boundary: 'Say what you need plainly, starting with “I need…”. You don’t have to justify it.',
};

/** Helps say it in the person's voice. The demo only rearranges their own words. */
export function demoDraft({ style, draft }: Pick<DraftInput, 'style' | 'draft'>): MessageHelp {
  const calm = soften(draft);
  let message = calm;
  if (style === 'shorter') {
    message = sentences(calm).slice(0, 2).join(' ');
    message = shorten(message, 180);
  } else if (style === 'ask' && !calm.includes('?')) {
    message = `${calm} Can we talk about it?`;
  } else if (style === 'boundary' && !/\bi need\b/i.test(calm)) {
    message = `I want to be honest with you. ${calm}`;
  }
  return { message, tip: TIPS[style] };
}

const YES =
  /^(yes|yeah|yep|yup|ya|sure|ok(ay)?|right|correct|exactly|true|mostly|pretty much|kind of|sort of|sounds (right|good)|that['’]?s (right|it|fine|true)|that fits|it fits|go on|continue|next|keep going|looks (right|good))\b/i;
const NO = /^(no|nope|nah|not really|not quite|not exactly|wrong)\b/i;
// Words just before a feeling that mean the person is taking it away: "not anxious", "less hurt".
const TAKEN_BACK =
  /\b(not|n['’]t|less|than|no longer|isn['’]t)\s+(really\s+|so\s+|that\s+|very\s+|feeling\s+)?$/i;

const FEELING_NAMES: { id: FeelingId; pattern: RegExp }[] = [
  { id: 'left-out', pattern: /\b(left out|excluded)\b/gi },
  { id: 'hurt', pattern: /\b(hurt|crushed)\b/gi },
  { id: 'uncertain', pattern: /\b(uncertain|unsure)\b/gi },
  { id: 'anxious', pattern: /\b(anxious|nervous|worried|scared|stressed)\b/gi },
  { id: 'sad', pattern: /\b(sad|down|upset)\b/gi },
  { id: 'lonely', pattern: /\b(lonely|alone)\b/gi },
  { id: 'disappointed', pattern: /\b(disappointed|let down)\b/gi },
  { id: 'frustrated', pattern: /\b(frustrated|annoyed|irritated|fed up)\b/gi },
  { id: 'angry', pattern: /\b(angry|mad|furious|pissed)\b/gi },
  { id: 'confused', pattern: /\b(confused|lost)\b/gi },
  { id: 'embarrassed', pattern: /\b(embarrassed|awkward|stupid)\b/gi },
  { id: 'guilty', pattern: /\b(guilty)\b/gi },
  { id: 'jealous', pattern: /\b(jealous)\b/gi },
  { id: 'overwhelmed', pattern: /\b(overwhelmed|drained)\b/gi },
  { id: 'hopeful', pattern: /\b(hopeful)\b/gi },
];

const NEED_NAMES: { id: NeedId; pattern: RegExp }[] = [
  { id: 'safety', pattern: /\b(safe|safety)\b/gi },
  { id: 'reassurance', pattern: /\b(reassur\w*)\b/gi },
  { id: 'clarity', pattern: /\b(clarity|clear answer|know where i stand)\b/gi },
  { id: 'consistency', pattern: /\b(consisten\w*)\b/gi },
  { id: 'respect', pattern: /\b(respect\w*)\b/gi },
  { id: 'closeness', pattern: /\b(close(ness)?|connection)\b/gi },
  { id: 'appreciation', pattern: /\b(appreciat\w*)\b/gi },
  { id: 'belonging', pattern: /\b(included|belong\w*)\b/gi },
  { id: 'honesty', pattern: /\b(honest\w*)\b/gi },
  { id: 'space', pattern: /\b(space)\b/gi },
  { id: 'fairness', pattern: /\b(fair\w*)\b/gi },
];

/** Which of a list someone named in a reply, and which they took back. */
function named<Id extends string>(reply: string, names: { id: Id; pattern: RegExp }[]) {
  const added: Id[] = [];
  const removed: Id[] = [];
  for (const { id, pattern } of names) {
    for (const match of reply.matchAll(pattern)) {
      const before = reply.slice(Math.max(0, (match.index ?? 0) - 20), match.index);
      (TAKEN_BACK.test(before) ? removed : added).push(id);
    }
  }
  return { added: [...new Set(added)], removed: [...new Set(removed)] };
}

/** The current list, without what was taken back, plus what was named, newest kept. */
function revise<Id extends string>(current: Id[], added: Id[], removed: Id[]): Id[] {
  const kept = current.filter((id) => !removed.includes(id) && !added.includes(id));
  return [...kept, ...added].slice(-3);
}

const STEP_WORDS: { kind: NextStepKind; pattern: RegExp }[] = [
  { kind: 'let-go', pattern: /\b(let (it|this) go|let go|drop it|move on|leave it)\b/i },
  { kind: 'boundary', pattern: /\b(boundar\w*|draw the line|not okay with|not ok with|limit)\b/i },
  {
    kind: 'express',
    pattern:
      /\b(tell (them|him|her)|express|say how|let (them|him|her) know|how it (made me feel|affected me))\b/i,
  },
  { kind: 'ask', pattern: /\b(ask|asking|find out|talk to|check in with|reach out)\b/i },
  { kind: 'wait', pattern: /\b(wait|give it (a|some) (day|time|while)|sleep on it|hold off)\b/i },
  {
    kind: 'reflect',
    pattern: /\b(reflect|think (about it )?more|not sure yet|come back to it|think it over)\b/i,
  },
];

// Common words that say nothing about which perspective someone means.
const FILLER = new Set([
  'that',
  'this',
  'they',
  'them',
  'their',
  'with',
  'just',
  'maybe',
  'might',
  'probably',
  'have',
  'been',
  'were',
  'what',
  'when',
  'your',
  'from',
  'about',
  'think',
  'feel',
  'like',
  'more',
  'some',
  'would',
  'could',
  'really',
  'because',
  'there',
  'which',
  'want',
  'know',
  'still',
  'also',
]);

// Ordinals only: "that one" or "the two of us" shouldn't pick anything.
const ORDINALS: RegExp[] = [
  /\b(first|1st|number one)\b/i,
  /\b(second|2nd|middle|number two)\b/i,
  /\b(third|3rd|last|number three)\b/i,
];

/** Whatever the person adds is theirs to keep; anything that reads like a guess goes with the assumptions. */
function lineFrom(reply: string): { side: LineSide; text: string } | null {
  const text = reply
    .replace(/^(and |also |actually |well |oh )+/i, '')
    .replace(/^(i (also |actually )?know( that)?|i['’]?m sure( that)?)\s+/i, '')
    .trim();
  if (wordCount(text) < 3) {
    return null;
  }
  const side: LineSide = trapFor(text) || ASSUMPTION.test(text) ? 'assumed' : 'known';
  return { side, text: asLine(text) };
}

/** Reads a reply to one of the guide's checks. The demo looks for plain words; the real AI reads it properly. */
export function demoUnderstand(input: Omit<UnderstandInput, 'supportMode'>): Understanding {
  const reply = input.reply.trim();
  const none: Understanding = {
    agrees: false,
    feelings: null,
    needs: null,
    add: null,
    perspective: null,
    nextStep: null,
  };
  const yes = YES.test(reply) && !NO.test(reply);

  if (input.step === 'feelings') {
    const feelings = named(reply, FEELING_NAMES);
    const needs = named(reply, NEED_NAMES);
    const changed =
      feelings.added.length + feelings.removed.length + needs.added.length + needs.removed.length >
      0;
    if (!changed) {
      return { ...none, agrees: yes };
    }
    return {
      ...none,
      feelings: revise(input.feelings, feelings.added, feelings.removed),
      needs: revise(input.needs, needs.added, needs.removed),
    };
  }

  if (input.step === 'sort') {
    if (yes && wordCount(reply) <= 3) {
      return { ...none, agrees: true };
    }
    return { ...none, add: NO.test(reply) && wordCount(reply) <= 3 ? null : lineFrom(reply) };
  }

  if (input.step === 'perspectives') {
    const count = input.perspectives.length;
    let perspective = ORDINALS.slice(0, count).findIndex((pattern) => pattern.test(reply));
    if (perspective < 0) {
      // Or a word that only one of them uses, such as "busy".
      const words = (reply.toLowerCase().match(/[a-z’']{4,}/g) ?? []).filter(
        (word) => !FILLER.has(word),
      );
      const hits = input.perspectives.map(
        (text) => words.filter((word) => text.toLowerCase().includes(word)).length,
      );
      const best = Math.max(0, ...hits);
      perspective =
        best > 0 && hits.filter((hit) => hit === best).length === 1 ? hits.indexOf(best) : -1;
    }
    return {
      ...none,
      agrees: yes || perspective >= 0,
      perspective: perspective >= 0 ? perspective : null,
    };
  }

  // Several messages at once, as when a talked-through session makes its card: the newest one
  // that names a step is the one they meant.
  const said =
    reply
      .split('\n')
      .reverse()
      .find((line) => STEP_WORDS.some(({ pattern }) => pattern.test(line)))
      ?.trim() ?? reply;
  const kind = STEP_WORDS.find(({ pattern }) => pattern.test(said))?.kind;
  if (!kind) {
    return { ...none, agrees: yes };
  }
  const note = wordCount(said) >= 4 ? shorten(capitalize(said.replace(/[.!]+$/, '')), 140) : '';
  return { ...none, agrees: true, nextStep: { kind, note } };
}

// A short pause feels like the AI is reading. Tests skip it.
/**
 * The demo's side of talking it through: a short, gentle script that walks the same ground as the
 * real AI (what's weighing on them, what they know and what they're guessing, another way to see
 * it, what they might do), then offers the card. It doesn't understand the words; the real AI does.
 */
export const DEMO_TURNS = [
  'Thank you for telling me. That sounds like a lot to sit with. What part of it is staying with you the most?',
  'That makes sense. Thinking about what happened, what do you know for sure, and what might you be guessing?',
  'That’s a helpful line to draw. Is there another way someone could see what happened, even if it’s not the one that feels true right now?',
  'Based on what you’ve shared, what feels right to do next? You could ask, wait, say how it felt, set a boundary, or let it go for now.',
];
export const DEMO_LATER =
  'Thank you for talking it through with me. Is there anything else on your mind about it?';

export function demoConverse({ turns }: Omit<ConverseInput, 'supportMode'>): GuideReply {
  const replies = turns.filter((turn) => turn.from === 'you').length;
  const reply = DEMO_TURNS[replies - 1] ?? DEMO_LATER;
  return { reply, offerCard: replies >= DEMO_TURNS.length };
}

const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, process.env.NODE_ENV === 'test' ? 0 : ms));

export const demoEngine: ReflectionEngine = {
  kind: 'demo',
  async followUps({ text }) {
    await wait(600);
    return demoFollowUps(text);
  },
  async converse(input) {
    await wait(500);
    return demoConverse(input);
  },
  async clarify(input) {
    await wait(1100);
    return buildDemoClarity(input);
  },
  async draft(input) {
    await wait(700);
    return demoDraft(input);
  },
  async understand(input) {
    await wait(300);
    return demoUnderstand(input);
  },
};
