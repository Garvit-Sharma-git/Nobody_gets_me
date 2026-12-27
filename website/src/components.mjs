/**
 * Pieces of pages used in more than one place. Every interactive one is readable without
 * JavaScript, and site.js brings it to life. The Thought Field (field.js) animates the
 * fragments these render; the words themselves come from src/scripts/thoughts.mjs.
 */
import { FACTS } from './facts.mjs';
import { mark, startFree } from './layout.mjs';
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
export const CALL_AFTER = ['Talk. It listens.', 'One question at a time.', 'Hang up with clarity.'];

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
      <span class="call__voice">Warm voice</span>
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
    <p class="plan__status" role="note">Plus isn’t available to buy yet. Start with Free; it’s all you need to begin.</p>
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
