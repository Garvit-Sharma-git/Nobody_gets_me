/*
 * The Thought Field's words: the thoughts one small moment sets off. Shared by the browser
 * (field.js) and the build (the pages, the covers, the tests), so they never drift apart.
 *
 * Each thought has a tier (1 prominent, 2 supporting, 3 a detail further back), a tone
 * (its colour), and where it sits in the homepage hero: `u` and `v` across and up from the
 * centre of the moment, in half-widths and half-heights of the screen, `z` its depth
 * (negative is further away) and `r` its tilt in degrees. Under 1024px wide, field.js packs
 * them into rows above and below the moment instead, from their real sizes.
 */
export const MOMENT = {
  seen: 'Seen 8:42 PM',
  you: 'You:',
  message: 'Hey, are we still meeting today?',
};

export const THOUGHTS = [
  {
    text: 'Did I say something wrong?',
    tier: 1,
    tone: 'lime',
    u: -0.66,
    v: 0.54,
    // A little further back than the others, so beside the headline it's clear of the words.
    z: -0.3,
    r: -4,
  },
  {
    text: 'Maybe they’re busy.',
    tier: 1,
    tone: 'white',
    u: 0.62,
    v: 0.55,
    z: 0.4,
    r: 3,
  },
  {
    text: 'Was that weird?',
    tier: 1,
    tone: 'white',
    u: -0.62,
    v: 0.05,
    z: 0.3,
    r: 5,
  },
  {
    text: 'Should I follow up?',
    tier: 1,
    tone: 'blue',
    u: 0.65,
    v: 0.0,
    z: 1.0,
    r: -3,
  },
  {
    text: 'Maybe I’m overthinking.',
    tier: 2,
    tone: 'ice',
    u: -0.84,
    v: 0.2,
    z: -0.6,
    r: -2,
  },
  {
    text: 'Why did they say it like that?',
    tier: 2,
    tone: 'ice',
    u: 0.82,
    v: 0.28,
    z: -1.2,
    r: 2,
  },
  {
    text: 'Did something change?',
    tier: 1,
    tone: 'white',
    u: 0.74,
    v: -0.31,
    z: -0.3,
    r: -5,
  },
  {
    text: 'What if I misunderstood?',
    tier: 2,
    tone: 'ice',
    u: -0.42,
    v: -0.9,
    z: -0.5,
    r: 4,
  },
  {
    text: 'I should have said something else.',
    tier: 3,
    tone: 'steel',
    u: -0.56,
    v: 0.88,
    z: -2.6,
    r: -2,
  },
  {
    text: 'Maybe it’s nothing.',
    tier: 2,
    tone: 'ice',
    u: 0.47,
    v: -0.66,
    z: -0.9,
    r: 3,
  },
  {
    text: 'Do they still want to meet?',
    tier: 2,
    tone: 'white',
    u: 0.45,
    v: -0.88,
    z: -0.4,
    r: -3,
  },
  {
    text: 'Should I ask?',
    tier: 1,
    tone: 'lime',
    u: -0.68,
    v: -0.33,
    z: 0.8,
    r: 6,
  },
  { text: 'Did I miss something?', tier: 2, tone: 'ice', u: 0.02, v: -0.9, z: -0.8, r: 2 },
  { text: 'What am I supposed to think?', tier: 3, tone: 'steel', u: 0.52, v: 0.88, z: -2.4, r: 2 },
  {
    text: 'Maybe there’s another explanation.',
    tier: 3,
    tone: 'steel',
    u: 0.9,
    v: -0.62,
    z: -2.0,
    r: -2,
  },
  {
    text: 'Why can’t I stop thinking about this?',
    tier: 2,
    tone: 'ice',
    u: -0.8,
    v: -0.6,
    z: -1.6,
    r: 3,
  },
];

/** The four thoughts that step out of the clutter beside each stage of a Clarity Session. */
export const STAGE_THOUGHTS = [15, 7, 14, 11];

/** The calm ones that stay at the end, in two columns around the last call to action. */
export const RESOLVED_THOUGHTS = [1, 4, 9, 14, 13, 6];

/** Raw thoughts for each situation in the perspective selector; they change with it. */
export const SCENARIO_THOUGHTS = {
  read: ['Are they ignoring me?', 'Should I text again?', 'Maybe they’re just busy.'],
  cancelled: [
    'Did they want to cancel?',
    'Was it something I did?',
    'Should I say it bothered me?',
  ],
  mixed: ['What do they actually want?', 'Am I reading too much into this?', 'Should I just ask?'],
  'left-out': ['Why wasn’t I invited?', 'Do they not want me there?', 'Should I say something?'],
};
