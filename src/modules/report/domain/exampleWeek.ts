/** What a block of hours could stream in the made-up example. */
export type ExampleTier = 'uhd' | 'fhd' | 'hd';

export interface ExampleBlock {
  tier: ExampleTier;
  /** First three-hour column, 0 = midnight. */
  from: number;
  columns: number;
}

export const EXAMPLE_COLUMNS = 8;

const WEEKDAY: readonly ExampleBlock[] = [
  {tier: 'uhd', from: 0, columns: 7},
  {tier: 'fhd', from: 7, columns: 1},
];

/** Monday to Sunday. The numbers in the example's text agree with it. */
export const EXAMPLE_WEEK: readonly (readonly ExampleBlock[])[] = [
  WEEKDAY,
  WEEKDAY,
  WEEKDAY,
  WEEKDAY,
  WEEKDAY,
  [
    {tier: 'uhd', from: 0, columns: 6},
    {tier: 'fhd', from: 6, columns: 2},
  ],
  [
    {tier: 'uhd', from: 0, columns: 6},
    {tier: 'fhd', from: 6, columns: 1},
    {tier: 'hd', from: 7, columns: 1},
  ],
];
