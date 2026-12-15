import type { Reflection } from '@/features/reflections/types';

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

/** Example cards for trying the app out. Only the developer menu adds them. */
export function sampleReflections(): Reflection[] {
  return [
    {
      id: `sample-reply-${Date.now().toString(36)}`,
      savedAt: daysAgo(1),
      topic: 'dating',
      title: 'Waiting on a reply',
      summary: 'I sent a message and haven’t heard back yet.',
      feelings: ['anxious', 'uncertain'],
      needs: ['reassurance', 'clarity'],
      lines: [
        { id: 's1k1', side: 'known', text: 'I texted Sam on Tuesday about Friday', trap: null },
        { id: 's1k2', side: 'known', text: 'She posted a story an hour later', trap: null },
        {
          id: 's1a1',
          side: 'assumed',
          text: 'She probably thinks I’m too much',
          trap: { id: 'mind-reading', quote: 'She probably thinks I’m too much' },
        },
      ],
      unknowns: ['What’s going on in her day'],
      perspectives: ['She may have read it at a busy moment and meant to reply later.'],
      honestQuestion: 'Do you know why she hasn’t replied, or only that she hasn’t yet?',
      concern: null,
      nextStep: { kind: 'wait', note: 'Give it until Thursday, then check in once' },
      words: {
        text: 'I texted Sam on Tuesday about Friday. She posted a story an hour later. She probably thinks I’m too much.',
        answers: [],
      },
      reminder: { at: daysAgo(0), notificationId: null },
      revisits: [],
      resolved: false,
    },
    {
      id: `sample-plans-${Date.now().toString(36)}`,
      savedAt: daysAgo(9),
      topic: 'friendship',
      title: 'Left out of plans',
      summary: 'Plans were made without me.',
      feelings: ['left-out', 'hurt'],
      needs: ['belonging'],
      lines: [
        { id: 's2k1', side: 'known', text: 'The group went bowling on Saturday', trap: null },
        {
          id: 's2a1',
          side: 'assumed',
          text: 'They always leave me out',
          trap: { id: 'always-never', quote: 'They always leave me out' },
        },
      ],
      unknowns: ['Why the plan came together the way it did'],
      perspectives: [
        'It may have come together quickly, without much thought about who was missing.',
      ],
      honestQuestion: 'Do you know for sure you were left out on purpose?',
      concern: null,
      nextStep: { kind: 'ask', note: 'Ask Maya if I can come next time' },
      words: { text: 'The group went bowling on Saturday. They always leave me out.', answers: [] },
      reminder: null,
      revisits: [
        {
          at: daysAgo(6),
          stepTaken: 'yes',
          happened: 'Asked Maya. It was a last-minute plan and she invited me to the next one.',
          seeNow: 'It wasn’t about me.',
        },
      ],
      resolved: true,
    },
  ];
}
