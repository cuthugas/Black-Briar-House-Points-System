import { describe, expect, it } from 'vitest';
import { getSuggestionHouseOptions } from '../src/houseOptions.js';

describe('frontend smoke', () => {
  it('has a test harness ready for UI logic', () => {
    expect('Black Briar Lodge').toContain('Briar');
  });

  it('maps public house standings into selectable suggestion options', () => {
    const options = getSuggestionHouseOptions([{ name: 'Oak House' }, { name: 'Sycamore House' }]);
    expect(options).toEqual([
      { label: 'Oak House', value: 'Oak House' },
      { label: 'Sycamore House', value: 'Sycamore House' }
    ]);
  });
});
