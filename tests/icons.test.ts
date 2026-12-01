import { describe, expect, it } from 'vitest';
import { guessIcon } from '../src/lib/icons';

describe('guessIcon', () => {
  it('matches whole-word starts, not fragments', () => {
    expect(guessIcon('Labour')).toBe('hardhat'); // not "lab"
    expect(guessIcon('Tiles & flooring')).toBe('grid'); // not "ring"
    expect(guessIcon('Carpentry')).toBe('hammer'); // not "car"
    expect(guessIcon('Flight tickets')).toBe('travel'); // not "light"
    expect(guessIcon('Lighting')).toBe('lamp');
    expect(guessIcon('Lab tests')).toBe('lab');
    expect(guessIcon('Gold ring')).toBe('jewel');
    expect(guessIcon('Car service')).toBe('car');
  });
  it('covers common categories', () => {
    expect(guessIcon('Waterproofing')).toBe('building');
    expect(guessIcon('Catering')).toBe('food');
    expect(guessIcon('Groceries')).toBe('cart');
    expect(guessIcon('Hotel stay')).toBe('stay');
    expect(guessIcon('School fees')).toBe('school');
    expect(guessIcon('Something unusual')).toBe('receipt');
  });
});
