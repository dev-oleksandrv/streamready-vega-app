import type {ExampleTier} from './domain/exampleWeek';

const PRICE = '$14.99 a year';

export const reportContent = {
  /** On the Result screen. */
  line: {
    title: 'When does your internet slow down?',
    text: `We're thinking about a monthly report, ${PRICE}.`,
    example: 'See an example',
    decline: 'Not interested',
    declined: "Okay, this won't show again.",
  },
  example: {
    mark: 'Example',
    madeUp: 'Made-up numbers, not your internet.',
    eyebrow: 'Monthly report · November',
    headline: '4K by day.',
    headlineSlow: 'Not at 9\u00a0PM.',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    hours: [
      '12\u00a0AM',
      '3\u00a0AM',
      '6\u00a0AM',
      '9\u00a0AM',
      '12\u00a0PM',
      '3\u00a0PM',
      '6\u00a0PM',
      '9\u00a0PM',
    ],
    tiers: {uhd: '4K', fhd: 'Full HD', hd: 'HD'} satisfies Record<
      ExampleTier,
      string
    >,
    findings: [
      {
        title: '9\u00a0PM is the slow spot.',
        text: 'Too slow for 4K in 26 of 28 checks.',
      },
      {
        title: 'Sunday is the worst night.',
        text: 'Down to 3.8\u00a0Mbps at 9\u00a0PM. HD only.',
      },
      {
        title: 'Before 9\u00a0AM is the best time.',
        text: 'Fast enough for 4K in every check.',
      },
    ],
    key: 'Each block is what most checks at that time could stream.',
    limits:
      "Speed checks from the stick, over its Wi‑Fi. They can't tell if the cause is your Wi‑Fi or your provider.",
    question: "This report doesn't exist yet. Would you want it?",
    price: `Planned price: ${PRICE}. There's nothing to pay now.`,
    noAnswer: 'Press Back to return to the result without answering.',
    accept: "I'm interested",
    decline: 'Not interested',
  },
  thanks: {
    headline: "Thanks. That's one more yes.",
    body: "Only the number of answers is saved, not who gave them. The report doesn't exist yet, and there's nothing else to do.",
    back: 'Back to result',
  },
} as const;
