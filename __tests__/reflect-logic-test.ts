import { cleanScreenshotText } from '@/domain/photos/screenshot-text';
import { maskNames, maskSensitive } from '@/domain/privacy/mask';
import { detectCrisis, detectSafetyConcern, withSafety } from '@/domain/safety/detect';
import {
  ASK_WHAT_HAPPENED,
  ASK_WHO,
  buildDemoClarity,
  demoDraft,
  demoFollowUps,
  demoUnderstand,
  soften,
  topicOf,
  trapFor,
} from '@/infrastructure/ai/demo-engine';
import {
  claritySchema,
  followUpsSchema,
  messageHelpSchema,
  understandingSchema,
} from '@/infrastructure/ai/schemas';

const SEEN =
  'I texted my friend Sam on Tuesday asking if she wanted to hang out. She left me on read but posted a story an hour later. She probably thinks I’m annoying.';

describe('detectSafetyConcern', () => {
  test.each([
    'I want to die',
    'sometimes I think about killing myself',
    'he said he is going to hurt me',
    'honestly I just want to kms',
    'I don’t want to be here anymore',
    'mann karta hai mar jaun',
  ])('treats “%s” as a crisis', (text) => {
    expect(detectSafetyConcern(text)).toBe('crisis');
    expect(detectCrisis(text)).toBe(true);
  });

  test.each([
    'he slapped me when I went out with friends',
    'she checks my phone every night',
    'he won’t let me see my friends',
    'he threatened to leak my photos',
    'he grabbed me when I tried to leave',
  ])('treats “%s” as abuse or control', (text) => {
    expect(detectSafetyConcern(text)).toBe('abuse');
  });

  test.each([
    'I died laughing at that meme',
    'this exam is killing me',
    'my friend made me try sushi',
  ])('leaves “%s” alone', (text) => {
    expect(detectSafetyConcern(text)).toBeNull();
  });

  test('the phone’s check has the last word on abuse, whatever the AI said', () => {
    const clarity = buildDemoClarity({ text: SEEN, answers: [] });
    const checked = withSafety(clarity, 'He checks my phone and won’t let me see my friends.');
    expect(checked.concern).toBe('abuse');
    expect(checked.perspectives).toEqual([]);
  });
});

describe('masking', () => {
  test('swaps other people’s names in a pasted chat for “Them”, keeping the person’s own lines', () => {
    const chat = '[12/10/26, 9:41 PM] Riley: are you coming?\n[12/10/26, 9:42 PM] You: maybe';
    expect(maskNames(chat)).toBe(
      '[12/10/26, 9:41 PM] Them: are you coming?\n[12/10/26, 9:42 PM] You: maybe',
    );
  });

  test('hides numbers and emails before anything is sent', () => {
    expect(maskSensitive('call me on +1 415 555 0134 or riley@example.com')).toBe(
      'call me on [number] or [email]',
    );
  });

  test.each([
    ['call (415) 555-0134.', 'call [number].'],
    ['415.555.0134 or +44 7700 900123', '[number] or [number]'],
    ['07700 900123', '[number]'],
    ['+65 6123 4567', '[number]'],
    ['card 4111 1111 1111 1111', 'card [number]'],
    ['my SSN is 123-45-6789', 'my SSN is [number]'],
    ['see https://instagram.com/riya_k?x=1, ok', 'see [link], ok'],
    ['(tiktok.com/@riya_k)', '([link])'],
    ['she posts as @riya_k.', 'she posts as [handle].'],
    ['2026-12-27 415 555 0134', '2026-12-27 [number]'],
  ])('hides what identifies someone: %s', (text, masked) => {
    expect(maskSensitive(text)).toBe(masked);
    // The Worker masks again what the phone already masked.
    expect(maskSensitive(masked)).toBe(masked);
  });

  test.each([
    'We met on 2026-12-27 at 10:58.',
    'It was 12.10.2026, then 2 weeks of nothing',
    'I sent 3 texts in 2025 and 14 in 2026',
    'They owe me $12,500 and it’s 9:41',
    'We’ll meet @ 5 and/or talk. It’s 50/50...',
  ])('keeps dates, times and amounts: %s', (text) => {
    expect(maskSensitive(text)).toBe(text);
  });
});

describe('the demo AI’s follow-up questions', () => {
  test('asks nothing when it already has what happened and who it’s with', () => {
    expect(demoFollowUps(SEEN).questions).toEqual([]);
  });

  test('asks what happened when there’s very little to go on', () => {
    expect(demoFollowUps('my friend is being weird').questions).toEqual([ASK_WHAT_HAPPENED]);
  });

  test('asks who it’s with when the relationship isn’t clear, and never more than two', () => {
    const { questions } = demoFollowUps('they did it again');
    expect(questions).toEqual([ASK_WHAT_HAPPENED, ASK_WHO]);
    expect(followUpsSchema.parse({ questions })).toBeTruthy();
  });
});

describe('the demo AI’s reading', () => {
  const clarity = buildDemoClarity({ text: SEEN, answers: [] });

  test('meets the contract the real AI must meet', () => {
    expect(claritySchema.parse(clarity)).toEqual(clarity);
  });

  test('keeps facts apart from assumptions, quoting the thinking habit in the person’s words', () => {
    expect(clarity.facts).toEqual([
      'I texted my friend Sam on Tuesday asking if she wanted to hang out',
      'She left me on read but posted a story an hour later',
    ]);
    expect(clarity.assumptions).toEqual([
      {
        text: 'She probably thinks I’m annoying',
        trap: { id: 'mind-reading', quote: 'She probably thinks I’m annoying.' },
      },
    ]);
  });

  test('names the situation, suggests feelings and needs, and offers a few perspectives', () => {
    expect(clarity.title).toBe('Waiting on a reply');
    expect(clarity.topic).toBe('friendship');
    expect(clarity.feelings).toEqual(['anxious', 'uncertain']);
    expect(clarity.needs).toEqual(['reassurance', 'clarity']);
    expect(clarity.perspectives).toHaveLength(3);
    // The last possibility takes the worry seriously instead of explaining it away.
    expect(clarity.perspectives[2]).toMatch(/pulling back/);
    expect(clarity.concern).toBeNull();
  });

  test('uses answers as facts, and a question the person keeps asking as an unknown', () => {
    const answered = buildDemoClarity({
      text: 'They did it again. Did I do something wrong?',
      answers: [
        { question: ASK_WHAT_HAPPENED.text, answer: 'They cancelled our dinner an hour before.' },
        { question: ASK_WHO.text, answer: 'My girlfriend of two years' },
      ],
    });
    expect(answered.facts).toContain('They cancelled our dinner an hour before');
    expect(answered.facts).not.toContain('My girlfriend of two years');
    expect(answered.topic).toBe('dating');
    expect(answered.unknowns[0]).toBe('Did I do something wrong?');
  });

  test('names abuse plainly and offers no other ways to see it', () => {
    const abuse = buildDemoClarity({
      text: 'My boyfriend checks my phone every night and won’t let me see my friends.',
      answers: [],
    });
    expect(abuse.concern).toBe('abuse');
    expect(abuse.perspectives).toEqual([]);
  });

  test('tells dating from friendship', () => {
    expect(topicOf('my boyfriend ghosted me')).toBe('dating');
    expect(topicOf('my best friend forgot my birthday')).toBe('friendship');
    expect(topicOf('my coworker said something odd')).toBe('something-else');
  });
});

describe('trapFor', () => {
  test('spots guessing their thoughts, with curly apostrophes', () => {
    expect(trapFor('She doesn’t even care anymore')?.id).toBe('mind-reading');
    expect(trapFor('They never include me')?.id).toBe('always-never');
    expect(trapFor('We had coffee on Monday')).toBeNull();
  });
});

describe('message help', () => {
  test('takes the heat out but keeps the person’s words', () => {
    expect(soften('you NEVER reply!!!')).toBe('It feels like you don’t reply.');
  });

  test.each([
    ['calm', 'you always cancel on me!!', 'It sometimes feels like you cancel on me.'],
    ['ask', 'you cancelled again', 'You cancelled again. Can we talk about it?'],
    ['boundary', 'you cancelled again', 'I want to be honest with you. You cancelled again.'],
    ['shorter', 'One. Two. Three. Four.', 'One. Two.'],
  ] as const)('%s', (style, draft, message) => {
    const help = demoDraft({ style, draft });
    expect(help.message).toBe(message);
    expect(messageHelpSchema.parse(help)).toEqual(help);
  });
});

describe('asking without accusing', () => {
  test.each([
    [
      'why do you guys NEVER invite me anywhere??',
      'It feels like you guys don’t invite me anywhere. Can we talk about it?',
    ],
    [
      'why did you cancel on me',
      'I’d like to understand why you cancel on me. Can we talk about it?',
    ],
  ])('%s', (draft, message) => {
    expect(demoDraft({ style: 'ask', draft }).message).toBe(message);
  });
});

describe('reading replies to the guide', () => {
  const base = {
    feelings: ['anxious', 'uncertain'] as const,
    needs: ['reassurance'] as const,
    perspectives: [
      'She may have read it at a busy moment and meant to reply later.',
      'She might not be sure how to answer.',
      'She may be pulling back, and asking is the clearest way to know.',
    ],
  };
  const read = (step: 'feelings' | 'sort' | 'perspectives' | 'next-step', reply: string) => {
    const result = demoUnderstand({
      ...base,
      feelings: [...base.feelings],
      needs: [...base.needs],
      step,
      reply,
    });
    expect(understandingSchema.parse(result)).toEqual(result);
    return result;
  };

  test('a yes moves on', () => {
    expect(read('feelings', 'Yeah, that’s right').agrees).toBe(true);
    expect(read('sort', 'yes').agrees).toBe(true);
  });

  test('feelings can be corrected in the person’s own words', () => {
    expect(read('feelings', 'more frustrated than anxious').feelings).toEqual([
      'uncertain',
      'frustrated',
    ]);
    expect(read('feelings', 'not anxious, more like hurt').feelings).toEqual(['uncertain', 'hurt']);
    expect(read('feelings', 'I just want to feel respected').needs).toEqual([
      'reassurance',
      'respect',
    ]);
  });

  test('something the person adds lands with the facts or the guesses', () => {
    expect(read('sort', 'I also know she was at work all day').add).toEqual({
      side: 'known',
      text: 'She was at work all day',
    });
    expect(read('sort', 'I think she’s mad at me').add?.side).toBe('assumed');
  });

  test('a perspective can be picked by its place or its words', () => {
    expect(read('perspectives', 'the second one').perspective).toBe(1);
    expect(read('perspectives', 'probably she was just busy').perspective).toBe(0);
  });

  test('a next step can be said in the person’s own words, which become the note', () => {
    expect(read('next-step', 'I’ll just ask her if we’re still on').nextStep).toEqual({
      kind: 'ask',
      note: 'I’ll just ask her if we’re still on',
    });
    expect(read('next-step', 'let it go').nextStep).toEqual({ kind: 'let-go', note: '' });
    expect(read('next-step', 'hmm').nextStep).toBeNull();
  });
});

describe('reading a screenshot', () => {
  test('keeps the messages and names, and drops what the app adds around them', () => {
    expect(
      cleanScreenshotText([
        '9:41 5G 100%',
        '< Sam',
        'Today 9:12 PM',
        'Hey, are you free on Saturday?\nDelivered',
        'Yesterday',
        'Read 10:42 PM',
        'Seen by Sam',
        'Dec 13, 2026 at 9:41 PM',
        '...',
        'iMessage',
        'Type a message',
      ]),
    ).toBe(['Sam', 'Hey, are you free on Saturday?'].join('\n'));
  });

  test('a message that only mentions a day or a time is kept', () => {
    expect(
      cleanScreenshotText([
        'Tuesday I asked if she wanted to hang out',
        'Can we talk at 9:30?',
        'Read it 😅',
      ]),
    ).toBe(
      ['Tuesday I asked if she wanted to hang out', 'Can we talk at 9:30?', 'Read it 😅'].join(
        '\n',
      ),
    );
  });
});
