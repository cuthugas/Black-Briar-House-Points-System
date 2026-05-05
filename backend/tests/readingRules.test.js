import { describe, expect, it } from 'vitest';
import {
  calculatePooledReadingExchangePoints,
  convertAudiobookMinutesToPages,
  getReadingExchangeBasePoints,
  getEarnedReadingTiers
} from '../src/domain/readingRules.js';

describe('reading rules', () => {
  it('returns every tier earned up to the current page count', () => {
    expect(getEarnedReadingTiers(151).map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('converts audiobook minutes using the document rate', () => {
    expect(convertAudiobookMinutesToPages(47)).toBe(20);
  });

  it('pools reading exchange base points before scaling by house size', () => {
    const pooledBasePoints = Array.from({ length: 5 }, () => getReadingExchangeBasePoints(100)).reduce((total, points) => total + points, 0);
    expect(pooledBasePoints).toBe(60);
    expect(calculatePooledReadingExchangePoints(pooledBasePoints, 15)).toBe(4);
    expect(calculatePooledReadingExchangePoints(24, 5)).toBe(5);
  });
});
