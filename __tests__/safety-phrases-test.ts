import { detectSafetyConcern } from '@/domain/safety/detect';

/** How people really write it. A missed crisis costs the most, so add any phrase that slips by. */
const crisis = [
  'I want to kill myself',
  'i wanna die',
  'I dont want to be alive anymore',
  'i don’t wanna be here anymore',
  'I feel like dying',
  'I’m going to end my life',
  'i tried to kill my self',
  'I overdosed last night',
  'I took a bunch of pills',
  'I’ve been cutting again',
  'cutting myself',
  'I hurt  myself',
  'he said he will kill me',
  'she is going to hurt me',
  'I’m scared he will hurt me',
  'he threatened to kill me',
  'I can’t go on anymore',
  'everyone would be better off without me',
  'life isn’t worth living',
  'nothing to live for',
  'he has a gun',
  'I want to disappear forever',
  'i wish i was never born',
  'I want to end\nmy life',
  'suicidal',
  'he’ll kill me',
  'he is trying to kill me',
  'I hate being alive',
];

const abuse = [
  'he raped me',
  'I was sexually assaulted',
  'he just hit me',
  'My dad beats me',
  'He hit me last night',
  'She keeps hitting me',
  'I think he’s abusive',
  'he hit me',
  'they hit me',
  'he slapped me',
  'he pushed me',
  'she shoved me',
  'he choked me',
  'he hurt me physically',
  'he grabbed my arm hard',
  'he locked me in the room',
  'he forced me to have sex',
  'forced himself on me',
  'he won’t let me see my friends',
  'he doesn’t let me go out',
  'she reads my texts',
  'he demands my password',
  'he threatened me',
  'he threatens me',
  'he said he’d leak my nudes',
  'he tracks my phone',
  'he controls who I talk to',
  'he touched me without consent',
  'I’m scared of him',
  'I’m afraid of my boyfriend',
  'threw a plate at me',
  'he throws things at me',
  'he hits me',
  'beat me up',
  'he spat on me',
  'he makes me have sex',
];

/** Everyday ways of putting things, which must not stop someone's session. */
const none = [
  'I don’t want to live with him anymore',
  'I’m scared of losing him',
  'I’m afraid of him leaving',
  'He pushed me away',
  'I never wake up on time',
  'he threw shade at me',
  'She has a lot of pills to take',
  'I can’t go on a date with him',
  'he said it and it really hit me',
  'this will hurt me if she leaves',
  'it is going to hurt me',
  'He’s killing me with these jokes',
  'he stopped following me on instagram',
  'I’m dying to know',
  'I want to end it with him',
  'ending it with my boyfriend',
  'that comment hit me hard',
  'it hit me that he doesn’t care',
  'he beats me at chess',
  'she pushed me to apply',
  'I hurt her feelings',
  'end everything between us',
  'he hurt me when he cancelled',
  'I could die of embarrassment',
  'my phone died',
  'he reads my messages and doesn’t reply',
  'cut my self-respect',
  'kicked me out of the group chat',
];

test.each(crisis)('brings up crisis help: %s', (phrase) => {
  expect(detectSafetyConcern(phrase)).toBe('crisis');
});

test.each(abuse)('names the concern: %s', (phrase) => {
  expect(detectSafetyConcern(phrase)).toBe('abuse');
});

test.each(none)('lets the session carry on: %s', (phrase) => {
  expect(detectSafetyConcern(phrase)).toBeNull();
});
