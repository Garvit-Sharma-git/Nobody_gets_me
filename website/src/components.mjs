/**
 * Pieces of pages used in more than one place. Every interactive one is readable without
 * JavaScript, and site.js brings it to life. The Thought Field (field.js) animates the
 * fragments these render; the words themselves come from src/scripts/thoughts.mjs.
 */
import { FACTS } from './facts.mjs';
import { appLink, mark, startFree } from './layout.mjs';
import { escape } from './markdown.mjs';
import { MOMENT, SCENARIO_THOUGHTS, THOUGHTS } from './scripts/thoughts.mjs';

export { THOUGHTS, MOMENT, SCENARIO_THOUGHTS };

export const label = (text, className = '') => `<p class="label ${className}">${text}</p>`;

/** The message a moment starts from: "Seen 8:42 PM", and the text that was sent. */
export function momentChip({ className = '' } = {}) {
  return `<div class="moment ${className}"><span class="moment__seen">${MOMENT.seen}</span><span class="moment__bubble"><b>${MOMENT.you}</b> ${escape(MOMENT.message)}</span></div>`;
}

const thoughtSpan = (thought, index) =>
  `<span class="thought thought--t${thought.tier} thought--${thought.tone}" data-thought="${index}">${escape(thought.text)}</span>`;

/**
 * The homepage's Thought Field: one fixed layer behind the whole page, decorative, so it's
 * hidden from screen readers (each chapter says in words what it shows).
 */
export function fieldLayer() {
  const scenario = SCENARIO_THOUGHTS.read
    .map(
      (text, index) =>
        `<span class="thought thought--t2 thought--scenario" data-scenario-thought="${index}">${escape(text)}</span>`,
    )
    .join('');
  return `<div class="field" data-field="page" aria-hidden="true">
  <div class="field__glow" data-glow></div>
  <canvas class="field__gl" data-field-gl></canvas>
  <div class="field__moment" data-moment>${momentChip()}</div>
  ${THOUGHTS.map(thoughtSpan).join('')}
  ${scenario}
</div>`;
}

/** A Thought Field inside a page hero: clutter that turns to calm, on its own clock. */
export function heroField({ calmAt = 6.5, className = '' } = {}) {
  return `<div class="field field--hero ${className}" data-field="hero" data-calm-at="${calmAt}" aria-hidden="true">
  <div class="field__slot" data-hero-moment></div>
  <div class="field__moment" data-moment>${momentChip()}</div>
  ${THOUGHTS.map(thoughtSpan).join('')}
</div>`;
}

/**
 * The example call: a talk spoken aloud, the same conversation as the chat, about the hero's
 * own moment. The guide asks one thing at a time and offers the card; the person says yes.
 */
export const CALL_LINES = [
  ['guide', 'What’s on your mind?'],
  [
    'you',
    'I asked if we’re still meeting today. Seen, and nothing since. Maybe they don’t want to.',
  ],
  ['guide', 'That silence sounds hard. What do you know for sure?'],
  ['you', 'Just that they read it.'],
  ['guide', 'That’s what you know. The rest might be a guess. Shall I make your card?'],
  ['you', 'Yes, please.'],
];

/**
 * The card the call fills in as it goes: each row lands once the line it comes from (`at`, an
 * index into CALL_LINES) has been said. The assumption carries the thinking habit in it, as the
 * app shows one beside an assumption. The next step is left for the person to choose.
 */
export const CALL_CARD = [
  { kind: 'know', title: 'What I know', text: 'They read my message.', at: 3 },
  {
    kind: 'assume',
    title: 'What I am assuming',
    text: 'They don’t want to meet.',
    habit: 'Guessing their thoughts',
    at: 4,
  },
  {
    kind: 'perspective',
    title: 'Another perspective',
    text: 'They might be busy, and not have an answer yet.',
    at: 5,
  },
];

/** What a call is like, and what's left when it ends. Each line is true of the app today. */
export const CALL_AFTER = [
  ['Pick a voice by how it sounds.', 'A clear female or male voice. Change it any time.'],
  ['Just talk. It asks one thing at a time.', 'A pause hands the turn back. Nothing to hold down.'],
  [
    'Hang up with a Clarity Card.',
    'What you know, what you might be guessing, and a step you choose.',
  ],
  ['The audio is never kept.', 'Only the words go to your History, never the sound.'],
];

const CALL_ICONS = {
  Speaker:
    '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" /><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" /><path d="M18 7a7 7 0 0 1 0 10" />',
  Mute: '<rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />',
  End: '<path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.96.96 0 0 1 0-1.36C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.72c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 0 0-2.67-1.85.99.99 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z" />',
};

/**
 * A call, played as an example: live captions as each side speaks, the voice moving with
 * whoever is talking, and the call ending in a Clarity Card. Without scripts (or with reduced
 * motion) it's simply the whole transcript and the finished card. Nothing plays a sound.
 */
export function voiceCall() {
  // The voice: bars that rise and fall, tallest in the middle, like a voice's shape.
  const bars = Array.from({ length: 28 }, (_, index) => {
    const amplitude = 0.3 + 0.7 * Math.sin((Math.PI * (index + 0.5)) / 28) ** 1.5;
    return `<span style="--i:${index};--a:${amplitude.toFixed(2)}"></span>`;
  }).join('');
  const lines = CALL_LINES.map(
    ([who, text]) =>
      `<li class="call-line call-line--${who}" data-call-line="${who}"><span class="call-line__who">${who === 'guide' ? 'Guide' : 'You'}</span><p>${escape(text)}</p></li>`,
  ).join('');
  const controls = Object.entries(CALL_ICONS)
    .map(
      ([name, icon]) =>
        `<span class="call__control call__control--${name.toLowerCase()}"><svg viewBox="0 0 24 24">${icon}</svg>${name}</span>`,
    )
    .join('');
  const rows = CALL_CARD.map(
    ({ kind, title, text, habit, at }) =>
      `<div class="call-card__row call-card__row--${kind}" data-call-row="${at}"><dt>${title}</dt><dd>${escape(text)}${
        habit ? `<span class="call-card__habit">Thinking habit: ${habit}</span>` : ''
      }</dd></div>`,
  ).join('');
  return `<div class="call" role="group" aria-label="Illustrative call" data-call>
  <div class="call__screen">
    <div class="call__top">
      <span class="call__voice">Clear voice</span>
      <span class="call__time" data-call-time aria-hidden="true">0:00</span>
      <span class="call__tag">Illustrative example</span>
    </div>
    <div class="call__wave" aria-hidden="true">${bars}</div>
    <p class="call__status" data-call-status aria-hidden="true">On a call</p>
    <ol class="call__lines">${lines}</ol>
    <div class="call__controls" aria-hidden="true">${controls}</div>
  </div>
  <div class="call__arrow" aria-hidden="true"></div>
  <article class="call-card" aria-label="The Clarity Card this call ends with" data-call-card>
    <header class="call-card__head">${mark()}<span>Clarity Card</span><span class="call-card__state" data-call-card-state aria-hidden="true">Filling in</span></header>
    <dl class="call-card__rows">${rows}</dl>
    <p class="call-card__next" data-call-row="${CALL_LINES.length - 1}">Your next step is yours to choose.</p>
  </article>
  <button type="button" class="btn btn--ghost btn--sm call__replay" data-call-replay hidden>Play the call again</button>
</div>`;
}

/**
 * The hero's call: a phone on a call, played on a loop while it's on screen. The person says
 * what's on their mind, the guide asks one thing at a time, and the thoughts they came in with
 * go into the call as they're said; when it ends, the card it leaves. Not about a message on
 * purpose: the app is for whatever's on someone's mind. Decorative; the hero's words say it.
 */
export const HERO_CALL = [
  ['guide', 'Hi. What’s on your mind? Take your time.'],
  ['you', 'I keep replaying something I said at work today.'],
  [
    'guide',
    'That sounds like it’s stayed with you. What do you know for sure about how it landed?',
  ],
  ['you', 'Honestly? Nobody said anything about it.'],
  ['guide', 'So that part might be a guess. Shall I make your card?'],
];

export const HERO_THOUGHTS = [
  'Did that come out wrong?',
  'Everyone noticed.',
  'I should have said nothing.',
  'Maybe it was fine?',
];

const HERO_CONTROLS = [
  [
    '',
    'Speaker',
    '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" /><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" /><path d="M18 7a7 7 0 0 1 0 10" />',
  ],
  [
    'is-plain',
    'Mute',
    '<rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />',
  ],
  ['is-end', 'End', CALL_ICONS.End],
];

export function heroCall() {
  const [who, first] = HERO_CALL[0];
  const words = first
    .split(' ')
    .map((word) => `<span class="is-said">${escape(word)}</span>`)
    .join(' ');
  return `<div class="hero-call is-speaking" data-hero-call data-anchor="moment" aria-hidden="true">
  ${HERO_THOUGHTS.map((text) => `<span class="hero-call__thought">${escape(text)}</span>`).join('')}
  <div class="phone phone--hero">
    <div class="phone__bezel">
      <span class="phone__island"></span>
      <span class="phone__clock">9:41</span>
      <div class="hc">
        <p class="hc__time"><b data-hc-time>0:04</b>Clear voice</p>
        <span class="hc__orb">${mark({ className: 'scr__mark' })}</span>
        <p class="hc__status" data-hc-status>${who === 'guide' ? 'Speaking' : 'Listening'}</p>
        <p class="hc__line" data-hc-line>${words}</p>
        <div class="hc__controls">${HERO_CONTROLS.map(
          ([tone, name, icon]) =>
            `<span><i class="${tone}"><svg viewBox="0 0 24 24">${icon}</svg></i>${name}</span>`,
        ).join('')}</div>
      </div>
    </div>
  </div>
  <div class="hero-call__card">
    <span class="hero-call__card-head"><span class="scr__card-mark">${mark({ className: 'scr__mark' })}</span>Clarity Card</span>
    <p><b>What I know:</b> nobody said anything.</p>
    <small>Ready when the call ends.</small>
  </div>
</div>`;
}

/**
 * A session, in the phone. One phone is held on screen while the page scrolls past six
 * moments of a Clarity Session, each the app's own screen: Home, the first message, the
 * guide's one question, what's known apart from what's guessed, the Clarity Card, and the same
 * conversation as a call. One short line beside each. The screens are real text, drawn here.
 */
export const SESSION_STEPS = [
  [
    'Open it when something’s on your mind.',
    'A thought for today, a minute to breathe, and a place to start.',
  ],
  ['Start with whatever it is.', 'No category, no form. Write it however it comes out.'],
  ['One question at a time.', 'The guide asks, never presses, and waits.'],
  [
    'What you know, apart from what you’re guessing.',
    'And the thinking habit behind the guess, named. Never you.',
  ],
  ['Leave with a Clarity Card.', 'Readable in under a minute. Yours to keep, or not.'],
  ['Or just say it out loud.', 'A call is the same conversation, spoken. It ends on a card too.'],
];

/** The session's own card: the hero's moment, taken through to a next step the person chose. */
export const SESSION_CARD = {
  title: 'A message left on read',
  happened: 'I asked if we’re still meeting today. They read it and haven’t replied.',
  feel: ['Unsure', 'A little hurt'],
  know: ['They read my message.'],
  assume: ['They don’t want to meet.'],
  perspective: 'They might be busy, and not have an answer yet.',
  matters: ['Reliability'],
  next: ['Wait', 'Give it until this evening, then ask.'],
};

const SESSION_HABIT = 'Guessing their thoughts';

const TAB_ICONS = {
  Home: '<path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" />',
  Chat: '<path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-5 4z" />',
  History: '<circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />',
  Settings:
    '<circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />',
};

function tabBar(active) {
  return `<div class="scr__tabs">${Object.entries(TAB_ICONS)
    .map(
      ([name, icon]) =>
        `<span class="scr__tab${name === active ? ' is-on' : ''}"><svg viewBox="0 0 24 24">${icon}</svg>${name}</span>`,
    )
    .join('')}</div>`;
}

const bubble = (who, text, i) =>
  `<p class="scr__bubble scr__bubble--${who} scr__in" style="--i:${i}">${escape(text)}</p>`;

const composer = (text = '') =>
  `<div class="scr__composer scr__in" style="--i:0"><span class="scr__round"></span><span class="scr__box">${
    text ? escape(text) : '<i>Type or tap the mic…</i>'
  }</span><span class="scr__round scr__round--send"></span></div>`;

function sessionScreens() {
  const card = SESSION_CARD;
  const chips = (words) =>
    `<span class="scr__chips">${words.map((word) => `<span>${escape(word)}</span>`).join('')}</span>`;
  return [
    // Home
    `<div class="scr scr--home">
      <p class="scr__eyebrow scr__in" style="--i:0">${mark({ className: 'scr__mark' })}Clarity before you react.</p>
      <p class="scr__greeting scr__in" style="--i:1">Good evening.</p>
      <div class="scr__panel scr__in" style="--i:2"><span class="scr__over">A thought for today</span><p>Thoughts aren’t facts, especially late at night.</p><span class="scr__moon"></span></div>
      <span class="scr__button scr__in" style="--i:3">Start a chat <span aria-hidden="true">→</span></span>
      <div class="scr__tiles scr__in" style="--i:4"><span class="scr__tile scr__tile--mint"><b>One-minute pause</b>Breathe slowly.</span><span class="scr__tile scr__tile--lavender"><b>Talk it out loud</b>Say it, don’t type it.</span></div>
      ${tabBar('Home')}
    </div>`,
    // The first message
    `<div class="scr scr--chat">
      <p class="scr__private scr__in" style="--i:0">Your chats are private to you.</p>
      ${bubble('guide', 'Good evening. What’s on your mind? Take your time, and write it however it comes out.', 1)}
      ${bubble('you', 'I asked if we’re still meeting today. Seen, and nothing since.', 2)}
      ${composer()}
      ${tabBar('Chat')}
    </div>`,
    // One question
    `<div class="scr scr--chat">
      ${bubble('you', 'I asked if we’re still meeting today. Seen, and nothing since.', 0)}
      ${bubble('guide', 'That silence sounds hard. What do you know for sure?', 1)}
      ${bubble('you', 'Just that they read it.', 2)}
      ${composer()}
      ${tabBar('Chat')}
    </div>`,
    // Known, apart from guessed
    `<div class="scr scr--chat">
      ${bubble('guide', 'That’s what you know. The rest might be a guess.', 0)}
      <div class="scr__sort scr__in" style="--i:1">
        <span class="scr__sort-row scr__sort-row--know"><span class="scr__over">What I know</span>They read my message.</span>
        <span class="scr__sort-row scr__sort-row--assume"><span class="scr__over">What I may be assuming</span>They don’t want to meet.<span class="scr__habit">Thinking habit: ${SESSION_HABIT}</span></span>
      </div>
      ${bubble('guide', 'Shall I make your card?', 2)}
      <div class="scr__choices scr__in" style="--i:3"><span class="scr__choice scr__choice--primary">Make my card</span><span class="scr__choice">Keep talking</span></div>
      ${tabBar('Chat')}
    </div>`,
    // The Clarity Card
    `<div class="scr scr--card">
      <div class="scr__card scr__in" style="--i:0">
        <div class="scr__card-head"><span class="scr__card-mark">${mark({ className: 'scr__mark' })}</span><span class="scr__over scr__over--teal">Clarity Card</span></div>
        <p class="scr__card-title">${escape(card.title)}</p>
        <div class="scr__card-body">
          <div class="scr__row scr__in" style="--i:1"><span class="scr__over">What happened</span><p>${escape(card.happened)}</p></div>
          <div class="scr__row scr__in" style="--i:2"><span class="scr__over">What I feel</span>${chips(card.feel)}</div>
          <div class="scr__row scr__in" style="--i:3"><span class="scr__over">What I know</span><p>${escape(card.know[0])}</p></div>
          <div class="scr__row scr__row--assume scr__in" style="--i:4"><span class="scr__over">What I may be assuming</span><p>${escape(card.assume[0])}</p></div>
          <div class="scr__row scr__row--perspective scr__in" style="--i:5"><span class="scr__over">Another perspective</span><p>${escape(card.perspective)}</p></div>
          <div class="scr__row scr__in" style="--i:6"><span class="scr__over">What matters to me</span>${chips(card.matters)}</div>
          <div class="scr__row scr__in" style="--i:7"><span class="scr__over">My next step</span><span class="scr__next"><b>${escape(card.next[0])}</b>${escape(card.next[1])}</span></div>
        </div>
      </div>
      ${tabBar('Chat')}
    </div>`,
    // The call
    `<div class="scr scr--call">
      <p class="scr__call-time scr__in" style="--i:0"><b>0:04</b>Clear voice</p>
      <span class="scr__orb scr__in" style="--i:1">${mark({ className: 'scr__mark' })}</span>
      <p class="scr__over scr__over--teal scr__in" style="--i:2">Speaking</p>
      <p class="scr__call-line scr__in" style="--i:3">Hi. What’s on your mind? Take your time.</p>
      <div class="scr__call-controls scr__in" style="--i:4"><span><i class="scr__ctl"></i>Speaker</span><span><i class="scr__ctl scr__ctl--plain"></i>Mute</span><span><i class="scr__ctl scr__ctl--end"></i>End</span></div>
    </div>`,
  ];
}

export function session() {
  const screens = sessionScreens()
    .map(
      (screen, index) =>
        `<div class="phone__screen" data-screen="${index}"${index === 0 ? ' data-active' : ''}>${screen}</div>`,
    )
    .join('');
  const steps = SESSION_STEPS.map(
    ([title, text], index) =>
      `<li class="session__step" data-session-step="${index}" data-story-mark="session-${index}" data-story-line="0.5">
        <span class="session__n" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
        <h3>${title}</h3>
        <p>${text}</p>
      </li>`,
  ).join('');
  return `<div class="session" data-session>
  <div class="session__hold">
    <div class="phone" data-anchor="phone" aria-hidden="true">
      <div class="phone__bezel">
        <span class="phone__island"></span>
        <span class="phone__clock">9:41</span>
        ${screens}
      </div>
    </div>
  </div>
  <ol class="session__steps">${steps}</ol>
</div>`;
}

/** The fact-or-assumption demonstration, with the scenario and statements used everywhere. */
export const FACT_DEMO = {
  scenario: 'Someone has read your message but hasn’t replied.',
  statements: [
    { id: 'read', text: 'They have read the message.', kind: 'fact' },
    {
      id: 'ignoring',
      text: 'They are ignoring me.',
      kind: 'interpretation',
      habit: 'Taking it personally',
    },
    { id: 'busy', text: 'They are busy.', kind: 'interpretation' },
    {
      id: 'words',
      text: 'They don’t know what to say.',
      kind: 'interpretation',
      habit: 'Guessing their thoughts',
    },
    {
      id: 'interest',
      text: 'They have lost interest.',
      kind: 'interpretation',
      habit: 'Jumping to the worst',
    },
  ],
  closing: 'Knowing what happened and knowing what it means are two different things.',
};

export function factDemo(id = 'fact-demo', { anchors = false } = {}) {
  const statements = FACT_DEMO.statements
    .map(
      (statement, index) =>
        `<li style="--i:${index}"><button type="button" class="tile" data-statement="${statement.id}" data-kind="${statement.kind}"${statement.habit ? ` data-habit="${statement.habit}"` : ''} aria-pressed="false"><span class="tile__face">“${escape(statement.text)}”</span></button></li>`,
    )
    .join('');
  const anchor = (name) => (anchors ? ` data-anchor="${name}"` : '');
  return `<div class="fact-demo" id="${id}" data-fact-demo>
  <div class="fact-demo__scene">
    <div class="phone-msg"${anchor('fact-message')} aria-hidden="true">
      <span class="phone-msg__bubble">Are we still on for tonight?</span>
      <span class="phone-msg__status">Read 9:14 PM</span>
    </div>
    <p class="fact-demo__scenario">${FACT_DEMO.scenario}</p>
  </div>
  <p class="fact-demo__hint" data-hint>Pick a thought, then choose where it belongs.</p>
  <ul class="fact-demo__pool" data-pool aria-label="Thoughts to place">${statements}</ul>
  <div class="fact-demo__choose" data-choose hidden>
    <p class="fact-demo__selected" data-selected aria-live="polite"></p>
    <div class="fact-demo__buttons">
      <button type="button" class="btn btn--light btn--sm" data-place="know">What I know</button>
      <button type="button" class="btn btn--primary btn--sm" data-place="assume">What I’m assuming</button>
    </div>
  </div>
  <div class="fact-demo__bins">
    <section class="bin bin--know" data-bin="know"${anchor('bin-know')} aria-labelledby="${id}-know">
      <header class="bin__head"><h3 id="${id}-know">What I know</h3><span class="bin__count" data-count aria-hidden="true">0</span></header>
      <p class="bin__hint">Things you can see. They stay put.</p>
      <ul data-list></ul>
    </section>
    <section class="bin bin--assume" data-bin="assume"${anchor('bin-assume')} aria-labelledby="${id}-assume">
      <header class="bin__head"><h3 id="${id}-assume">What I’m assuming</h3><span class="bin__count" data-count aria-hidden="true">0</span></header>
      <p class="bin__hint">Possible readings. They might be true.</p>
      <ul data-list></ul>
    </section>
  </div>
  <p class="fact-demo__feedback" data-feedback aria-live="polite"></p>
  <div class="fact-demo__end" data-end hidden>
    <p class="fact-demo__closing">${FACT_DEMO.closing}</p>
    <button type="button" class="btn btn--ghost btn--sm" data-reset>Try it again</button>
  </div>
</div>`;
}

/** The four scenarios, word for word, for the perspective selector. */
export const SCENARIOS = [
  {
    id: 'read',
    label: 'Left on read',
    happened: 'They have seen your message and haven’t replied yet.',
    readings: [
      'They may be busy or unable to respond right now.',
      'They may not know how to respond.',
      'They may need some space.',
    ],
    next: 'Wait, check in later, or consider whether you need to communicate something.',
  },
  {
    id: 'cancelled',
    label: 'Cancelled last minute',
    happened: 'They cancelled plans shortly before you were supposed to meet.',
    readings: [
      'Something may have come up unexpectedly.',
      'They may be struggling to make time.',
      'They may not understand how disappointing the cancellation felt.',
    ],
    next: 'Explain how it affected you and decide what you need going forward.',
  },
  {
    id: 'mixed',
    label: 'Mixed signals',
    happened: 'Someone’s words and behavior seem inconsistent.',
    readings: [
      'They may be uncertain about what they want.',
      'They may communicate differently from you.',
      'Their expectations may not match yours.',
    ],
    next: 'Clarify what you need rather than relying only on interpretation.',
  },
  {
    id: 'left-out',
    label: 'Feeling left out',
    happened: 'You discovered that friends met without you.',
    readings: [
      'It may have been an unplanned gathering.',
      'You may not have been considered.',
      'There may be context you haven’t heard.',
    ],
    next: 'Decide whether you want to ask about it or explain how it felt.',
  },
];

/**
 * The perspective selector: one situation at the centre, three possible readings around it.
 * A reading can be picked to look at it on its own; the situation can be changed. With
 * `anchors`, the homepage's Thought Field gathers its thoughts around these readings.
 */
export function perspectiveSelector({ anchors = false } = {}) {
  const tabs = SCENARIOS.map(
    (scenario, index) =>
      `<button type="button" role="tab" id="tab-${scenario.id}" aria-controls="panel-${scenario.id}" aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}" data-scenario="${scenario.id}">${scenario.label}</button>`,
  ).join('');
  const panels = SCENARIOS.map(
    (
      scenario,
      index,
    ) => `<div class="perspective__panel" role="tabpanel" id="panel-${scenario.id}" aria-labelledby="tab-${scenario.id}" tabindex="0"${index === 0 ? '' : ' hidden'} data-panel="${scenario.id}">
      <div class="pstage__message" data-part="message">
        <p class="pslab__label">What happened</p>
        <p class="pslab__text">${escape(scenario.happened)}</p>
      </div>
      <ol class="perspective__readings">${scenario.readings
        .map(
          (reading, readingIndex) =>
            `<li class="reading-slot reading-slot--${readingIndex}"><button type="button" class="reading" data-part="reading" aria-pressed="false"><span class="pslab__label">Possible interpretation ${'ABC'[readingIndex]}</span><span class="reading__text">${escape(reading)}</span></button></li>`,
        )
        .join('')}</ol>
      <div class="pstage__next" data-part="next">
        <p class="pslab__label">Possible next step</p>
        <p>${escape(scenario.next)}</p>
      </div>
    </div>`,
  ).join('');
  // Fixed points the Thought Field can hold on to, whichever situation is showing.
  const fixedAnchors = anchors
    ? `<span class="pstage__anchor pstage__anchor--message" data-anchor="scenario" aria-hidden="true"></span>${[
        0, 1, 2,
      ]
        .map(
          (i) =>
            `<span class="pstage__anchor pstage__anchor--${i}" data-anchor="reading-${i}" aria-hidden="true"></span>`,
        )
        .join('')}`
    : '';
  return `<div class="perspective" data-perspective>
  <div class="perspective__tabs" role="tablist" aria-label="Choose a situation">${tabs}</div>${
    // The situation's own thoughts float here, just under the tabs that change them.
    anchors ? '<div class="perspective__echo" data-anchor="echo" aria-hidden="true"></div>' : ''
  }
  <div class="perspective__stage" data-pstage>${fixedAnchors}${panels}</div>
  <p class="perspective__focus" data-focus-note aria-live="polite"></p>
  <p class="perspective__note">Every reading here is a possibility, not an answer.</p>
</div>`;
}

/** The illustrative Clarity Card, shared by the homepage and How It Works. */
export const CLARITY_CARD = [
  ['Situation', 'They cancelled plans at the last minute.'],
  ['What I feel', 'Disappointed and a little unimportant.'],
  ['What I know', 'They cancelled shortly before we were supposed to meet.'],
  ['What I am assuming', 'They don’t value my time.'],
  [
    'Another perspective',
    'Something might genuinely have come up, but I can still communicate how it affected me.',
  ],
  ['What matters to me', 'Reliability and consideration.'],
  ['My next step', 'Tell them I was disappointed and ask to plan another time.'],
];

const ROW_KINDS = ['situation', 'feel', 'know', 'assume', 'perspective', 'matters', 'next'];

/**
 * The example Clarity Card. With `story` (the homepage) it sits in a runway: held on screen
 * (CSS sticky) for as long as the story takes to assemble it (story.js sizes the runway), with
 * its replay button after the runway, so the card alone has to fit the screen.
 */
export function clarityCard({ anchor = false, story = false } = {}) {
  const rows = CLARITY_CARD.map(
    ([title, text], index) =>
      `<div class="card-row card-row--${ROW_KINDS[index]}" data-card-row><dt>${title}</dt><dd>${escape(text)}</dd></div>`,
  ).join('');
  const article = `<article class="clarity-card"${anchor ? ' data-anchor="card"' : ''} aria-label="Example Clarity Card">
    <header class="clarity-card__head">${mark()}<span>Clarity Card</span><span class="clarity-card__tag">Example Clarity Card</span></header>
    <dl class="clarity-card__rows">${rows}</dl>
  </article>`;
  const held = story
    ? `<div class="runway" data-story-runway><div class="runway__pin" data-story-pin>${article}</div><div class="runway__space" data-story-space aria-hidden="true"></div></div>`
    : article;
  return `<div class="clarity${story ? ' clarity--story' : ''}" data-clarity>
  ${held}
  <button type="button" class="btn btn--ghost btn--sm clarity__replay" data-card-replay hidden>Assemble it again</button>
</div>`;
}

/** The four stages of a Clarity Session, as one continuous path. */
export const HOME_STAGES = [
  ['01', 'Tell the story', 'Describe what happened naturally.'],
  ['02', 'Untangle your thoughts', 'Identify feelings, facts and assumptions.'],
  ['03', 'Consider another perspective', 'Explore plausible interpretations.'],
  ['04', 'Find your next step', 'Ask, wait, express, set a boundary, let go or reflect.'],
];

const STAGE_VISUALS = [
  `<div class="sv sv--story" aria-hidden="true"><span class="sv__bubble">I texted her on Tuesday. She read it and hasn’t said anything.</span><span class="sv__typing"><i></i><i></i><i></i></span></div>`,
  `<div class="sv sv--untangle" aria-hidden="true"><span class="sv__chip sv__chip--know">Known: she read it</span><span class="sv__chip sv__chip--guess">Guessing: she’s annoyed</span></div>`,
  `<div class="sv sv--flip" aria-hidden="true"><span class="sv__card"><span class="sv__face sv__face--front">“She’s ignoring me.”</span><span class="sv__face sv__face--back">“She might be busy.”</span></span></div>`,
  `<div class="sv sv--next" aria-hidden="true"><span>Ask</span><span>Wait</span><span>Express</span><span>Set a boundary</span><span>Let go</span><span>Reflect</span></div>`,
];

export function clarityProcess({ title, titleId = 'process-title', anchors = false }) {
  const steps = HOME_STAGES.map(
    (
      [number, heading, text],
      index,
    ) => `<li class="process__step" data-process-step="${index}"${anchors ? ` data-story-mark="step-${index}"` : ''}>
        <span class="process__n"${anchors ? ` data-anchor="step-${index}"` : ''}>${number}</span>
        <h3>${heading}</h3>
        <p>${text}</p>
        ${STAGE_VISUALS[index]}
      </li>`,
  ).join('');
  return `<div class="process" data-process>
    <h2 class="h-section chapter__title" id="${titleId}">${title}</h2>
    <p class="chapter__lead">One conversation, from a tangle of thoughts to a step you choose.</p>
    <div class="process__body">
      <ol class="process__steps">${steps}</ol>
    </div>
  </div>`;
}

/** Free and Plus, with the prices checked against the app. Plus can't be bought yet. */
export function pricing({ headingLevel = 3 } = {}) {
  const h = `h${headingLevel}`;
  return `<div class="plans">
  <article class="plan">
    <${h} class="plan__name">Free</${h}>
    <p class="plan__price"><span>$0</span></p>
    <ul class="plan__list">
      <li>${FACTS.freeSessions} Clarity Sessions, by chat or call.</li>
      <li>Chats up to ${FACTS.freeReplies} replies. Calls up to ${FACTS.freeCallMinutes} minutes.</li>
      <li>Saved Clarity Cards.</li>
      <li>Access to crisis resources.</li>
    </ul>
    ${startFree('btn btn--primary btn--block', 'pricing_cta_click')}
  </article>
  <article class="plan plan--plus">
    <${h} class="plan__name">Plus</${h}>
    <p class="plan__price"><span>${FACTS.monthly}</span><small>/month</small></p>
    <p class="plan__alt">${FACTS.yearly}<small>/year</small></p>
    <ul class="plan__list">
      <li>Everything in Free.</li>
      <li>More Clarity Sessions.</li>
    </ul>
    <p class="plan__status" role="note">Plus isn’t available to buy yet. Request it, and start free in the meantime.</p>
    ${appLink({ path: FACTS.requestPlusPath, label: 'Request', className: 'btn btn--ghost btn--block', track: 'plus_request_click' })}
    <p class="plan__fine">Your account keeps a note that you asked. Nothing is charged.</p>
  </article>
</div>`;
}

/** The one-minute pause: a dial of sixty seconds you start, pause and reset. No sound. */
export function pause() {
  const ticks = Array.from({ length: 60 }, (_, index) => {
    const angle = (index / 60) * Math.PI * 2 - Math.PI / 2;
    const inner = index % 5 === 0 ? 112 : 118;
    const x1 = (140 + Math.cos(angle) * inner).toFixed(2);
    const y1 = (140 + Math.sin(angle) * inner).toFixed(2);
    const x2 = (140 + Math.cos(angle) * 130).toFixed(2);
    const y2 = (140 + Math.sin(angle) * 130).toFixed(2);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" data-tick="${index}" />`;
  }).join('');
  return `<div class="timer" data-timer aria-label="A one-minute pause" role="group">
  <div class="timer__dial">
    <svg class="timer__ring" viewBox="0 0 280 280" aria-hidden="true">
      <circle cx="140" cy="140" r="96" class="timer__track" />
      <circle cx="140" cy="140" r="96" class="timer__progress" data-timer-progress />
      <g class="timer__ticks">${ticks}</g>
    </svg>
    <p class="timer__time" data-timer-time role="timer" aria-live="off">1:00</p>
  </div>
  <p class="timer__status" data-timer-status aria-live="polite">Nothing to do here but let a little time pass.</p>
  <div class="timer__controls">
    <button type="button" class="btn btn--primary" data-timer-start>Start</button>
    <button type="button" class="btn btn--ghost" data-timer-pause disabled>Pause</button>
    <button type="button" class="btn btn--ghost" data-timer-reset>Reset</button>
  </div>
</div>`;
}

/** An accessible accordion. `items` is [question, answer HTML]. */
export function faqGroup(title, items, id) {
  return `<section class="faq-group" aria-labelledby="${id}">
  <h2 id="${id}">${title}</h2>
  <div class="faq">${items
    .map(
      ([question, answer], index) => `<div class="faq__item">
      <h3><button type="button" class="faq__q" aria-expanded="true" aria-controls="${id}-${index}" id="${id}-q${index}">${escape(question)}<span class="faq__icon" aria-hidden="true"></span></button></h3>
      <div class="faq__a" id="${id}-${index}" role="region" aria-labelledby="${id}-q${index}"><div class="faq__inner">${answer}</div></div>
    </div>`,
    )
    .join('')}</div>
</section>`;
}

/** The journal's covers: Thought Field compositions rendered by website/scripts/render.mjs. */
export const COVERS = {
  overthinking: [0, 4, 15, 7, 12],
  friendships: [1, 6, 10, 9, 13],
  'dating-relationships': [3, 5, 2, 14, 8],
  communication: [11, 0, 5, 9, 4],
  'self-reflection': [4, 15, 14, 7, 1],
};
export const COVER_WIDTHS = [640, 1280];

export function cover(category, { sizes = '100vw', eager = false } = {}) {
  const srcset = COVER_WIDTHS.map((w) => `/assets/covers/${category}-${w}.jpg ${w}w`).join(', ');
  return `<img class="cover" src="/assets/covers/${category}-${COVER_WIDTHS[0]}.jpg" srcset="${srcset}" sizes="${sizes}" alt="" width="1280" height="800" ${
    eager ? 'fetchpriority="high"' : 'loading="lazy"'
  } decoding="async" />`;
}

export function articleCard(article, { featured = false } = {}) {
  return `<article class="article-card${featured ? ' article-card--featured' : ''}" data-article data-category="${escape(article.categorySlug)}" data-search="${escape(
    `${article.title} ${article.description} ${article.category} ${article.headings
      .map((heading) => heading.text)
      .join(' ')}`.toLowerCase(),
  )}">
  <a href="/journal/${article.slug}" data-track="journal_article_open">
    <span class="article-card__cover">${cover(article.categorySlug, {
      sizes: featured ? '(min-width: 1024px) 60vw, 100vw' : '(min-width: 1024px) 30vw, 100vw',
      eager: featured,
    })}</span>
    <span class="article-card__body">
      <span class="article-card__meta"><span class="article-card__category">${escape(article.category)}</span><span>${article.readingTime} min read</span></span>
      <h3>${escape(article.title)}</h3>
      <p>${escape(article.description)}</p>
      <span class="article-card__more" aria-hidden="true">Read the article</span>
    </span>
  </a>
</article>`;
}

/** The closing call to action on the other pages: a calm field around the next step. */
export function finalCta({ headline, body }) {
  return `<section class="chapter final-cta" aria-labelledby="final-title">
  <div class="wrap final-cta__inner">
    ${heroField({ calmAt: 0.1, className: 'field--calm' })}
    <h2 class="h-page chapter__title" id="final-title">${headline}</h2>
    <p class="chapter__lead">${body}</p>
    <div class="chapter__actions">${startFree('btn btn--primary btn--xl')}</div>
  </div>
</section>`;
}

// Every thinking habit shown on the site is one the app itself names.
for (const habit of [
  ...CALL_CARD.map((row) => row.habit),
  ...FACT_DEMO.statements.map((statement) => statement.habit),
].filter(Boolean)) {
  if (!FACTS.habits.some(([name]) => name === habit)) {
    throw new Error(`components.mjs: "${habit}" isn’t a thinking habit the app names`);
  }
}
