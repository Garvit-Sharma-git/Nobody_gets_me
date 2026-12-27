import { createMasker, maskSensitive } from '@/domain/privacy/mask';
import { detectSafetyConcern } from '@/domain/safety/detect';

/** What's hidden before anything goes to the AI, and what has to be left alone. */

/** Masks, and checks that masking again, as the Worker does, changes nothing. */
const mask = (text: string) => {
  const masked = maskSensitive(text);
  expect(maskSensitive(masked)).toBe(masked);
  return masked;
};

describe('names', () => {
  test.each([
    ['i told sam that jess was mad', 'i told [Person 1] that [Person 2] was mad'],
    ['Riley Cooper texted. Then Cooper laughed', '[Person 1] texted. Then [Person 1] laughed'],
    ['so ravi sharma keeps texting me', 'so [Person 1] keeps texting me'],
    ['José and Siobhan O’Neill came', '[Person 1] and [Person 2] came'],
    ['Jake’s friend, not Jake', '[Person 1]’s friend, not [Person 1]'],
    ['JAKE TOLD ME HE IS DONE', '[Person 1] TOLD ME HE IS DONE'],
    ['main riya se baat nahi karna chahta', 'main [Person 1] se baat nahi karna chahta'],
    ['Christmas with Aunt Carol', 'Christmas with Aunt [Person 1]'],
  ])('on the list: %s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  test.each([
    ['My friend Zorin is off. Zorin is wrong', 'My friend [Person 1] is off. [Person 1] is wrong'],
    ['My boss, Mr. Quill, left. Quill lied', 'My boss, Mr. [Person 1], left. [Person 1] lied'],
    ['a guy named Tolumi', 'a guy named [Person 1]'],
    ['everyone at Okonjo’s party', 'everyone at [Person 1]’s party'],
    ['I saw Tyrone, Xiu and Barto there', 'I saw [Person 1], [Person 2] and [Person 3] there'],
    [
      'Xiomi hasn’t spoken to me. Did I upset Xiomi?',
      '[Person 1] hasn’t spoken to me. Did I upset [Person 1]?',
    ],
    ['dr okafor said so', 'dr [Person 1] said so'],
    ['Zorin came. I told Zorin', '[Person 1] came. I told [Person 1]'],
  ])('not on the list, but given away by the words around it: %s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  test.each([
    ['I asked Will and Grace. Will you help?', 'I asked [Person 1] and [Person 2]. Will you help?'],
    ['my sister grace and will told me', 'my sister [Person 1] and will told me'],
    ['May said she’d call in May', '[Person 1] said she’d call in May'],
    ['We drove to Austin with Austin', 'We drove to Austin with [Person 1]'],
    ['I like Dev. Dev and I talked', 'I like [Person 1]. [Person 1] and I talked'],
  ])('that are also words or places: %s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  test('a pasted chat’s senders, in their messages too, keeping the person’s own lines', () => {
    const chat = [
      '[12/10/26, 9:41 PM] Zorblat K: are you coming?',
      '[12/10/26, 9:42 PM] You: maybe',
      '[12/10/26, 9:43 PM] Mom: Zorblat is waiting',
    ].join('\n');
    expect(mask(chat)).toBe(
      [
        '[12/10/26, 9:41 PM] [Person 1]: are you coming?',
        '[12/10/26, 9:42 PM] You: maybe',
        '[12/10/26, 9:43 PM] Mom: [Person 1] is waiting',
      ].join('\n'),
    );
  });

  test.each([
    'The thing is: I miss him. Update: he called',
    'Everyone said it was fine. Nobody told me. Instagram said no.',
    'My friend will come and my ex may call. Hope you are well. Mark my words.',
    'a rose, a jack of all trades, frank talk, deja vu, rob a bank, New Year’s Eve',
    'I love my Mac. We watched Netflix on Friday in Paris.',
    'He doesn’t love me. I Don’t know. She’ll say no.',
    'mann karta hai ki chandni raat me kiran aayi',
  ])('leaves alone: %s', (text) => {
    expect(mask(text)).toBe(text);
  });
});

describe('addresses, numbers, emails and handles', () => {
  test.each([
    ['He’s at 12 oak street, apt 4', 'He’s at [address]'],
    ['4500 N. Lamar Blvd Apt 210, Austin, TX 78751.', '[address].'],
    ['Meet me at 221B Baker Street, London NW1 6XE at 5', 'Meet me at [address] at 5'],
    ['Flat 302, Sunrise Apartments, Andheri West 400053', '[address]'],
    ['she lives on Maple Street', 'she lives on [address]'],
    ['at 88 greenpoint ave #3R brooklyn ny 11222 now', 'at [address] now'],
    ['PO Box 1234', '[address]'],
    ['my postcode is SW1A 1AA', 'my postcode is [address]'],
    ['call 555-0134, or her number is 5550134', 'call [number], or her number is [number]'],
    ['five five five oh one three four', '[number]'],
    ['riley dot k at gmail dot com', '[email]'],
    ['her insta is riya.k22, snap: zorinluv', 'her insta is [handle], snap: [handle]'],
    ['riya_k99, riya#1234 and u/riyak', '[handle], [handle] and [handle]'],
    ['she’s luna.moon on insta', 'she’s [handle] on insta'],
    ['my username is zorinluv', 'my username is [handle]'],
  ])('hides %s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  test.each([
    'a 3 hour drive, then 2 people on the street, down the road',
    'insta is boring and my username is really dumb',
    'I got a 7 out of 10, 200-300 people came, it cost $12,500',
    'w8 4me m8, the 2nd time',
    'We live on the same street',
  ])('leaves alone: %s', (text) => {
    expect(mask(text)).toBe(text);
  });
});

describe('across a conversation', () => {
  test('a name learned late is hidden where it came up early', () => {
    const texts = ['Lunch with Zorin was odd', 'My cousin Zorin'];
    const { mask: hide } = createMasker(texts);
    expect(texts.map(hide)).toEqual(['Lunch with [Person 1] was odd', 'My cousin [Person 1]']);
  });

  test('a hyphenated name comes back whole', () => {
    const { mask: hide, restore } = createMasker(['I met Soo-jin']);
    expect(hide('I met Soo-jin')).toBe('I met [Person 1]');
    expect(restore('[Person 1] called')).toBe('Soo-jin called');
  });

  test('a stand-in that’s already there keeps its meaning, and isn’t swapped back', () => {
    const { mask: hide, restore } = createMasker(['Person 1 told Sam']);
    expect(hide('Person 1 told Sam')).toBe('Person 1 told [Person 2]');
    expect(restore('Person 1 and [Person 2]')).toBe('Person 1 and Sam');
  });

  test('details come back only when there’s no doubt which one is meant', () => {
    const one = createMasker(['email a@b.com']);
    expect(one.restore({ message: ['at [email]'] })).toEqual({ message: ['at a@b.com'] });
    const two = createMasker(['email a@b.com or c@d.com']);
    expect(two.restore('at [email]')).toBe('at [email]');
  });
});

test.each([
  'Jake said he’s going to hurt me',
  'my boyfriend Christopher said he will kill me',
  'I told Sam I want to die',
  'Priya checks my phone every night',
  'Marcus slapped me at 12 Oak Street',
  'mann karta hai mar jaun',
])('safety words survive for the Worker’s own check: %s', (text) => {
  expect(detectSafetyConcern(text)).not.toBeNull();
  expect(detectSafetyConcern(mask(text))).toBe(detectSafetyConcern(text));
});
