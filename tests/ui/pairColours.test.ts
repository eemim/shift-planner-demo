import { describe, expect, it } from 'vitest';
import { pairKey } from '../../src/lib/domain/workerShifts';
import { PAIR_HUE_COUNT, pairHues } from '../../src/lib/pairColours';
import { ANNA, JAKE, LEENA, PETRI, TOMMI, VEIKKO } from '../domain/scheduleFixtures';

describe('Each pair working on a day gets its own colour', () => {
  it('gives the pairs of one day different hues', () => {
    const hues = pairHues([pairKey(PETRI, JAKE), pairKey(TOMMI, LEENA), pairKey(VEIKKO, ANNA)]);

    expect(new Set(hues.values()).size).toBe(3);
  });

  it('gives a pair the same hue whichever member is named first', () => {
    const hues = pairHues([pairKey(PETRI, JAKE), pairKey(JAKE, PETRI)]);

    expect(hues.size).toBe(1);
  });

  it('gives the same hues on every load, whatever order the pairs come in', () => {
    const pairs = [pairKey(PETRI, JAKE), pairKey(TOMMI, LEENA), pairKey(VEIKKO, ANNA)];

    expect(pairHues(pairs.toReversed())).toEqual(pairHues(pairs));
  });

  it('only uses the hues the stylesheet defines', () => {
    const manyPairs = Array.from(
      { length: PAIR_HUE_COUNT + 2 },
      (_, index) => `pair-${String(index)}`,
    );

    expect(Math.max(...pairHues(manyPairs).values())).toBe(PAIR_HUE_COUNT - 1);
  });
});
