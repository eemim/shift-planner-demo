import { describe, expect, it } from 'vitest';
import { term, toLpText, type LinearModel } from '../../src/lib/solver/linearModel';

describe('Linear models are written as CPLEX LP text', () => {
  it('writes the objective, signed terms, constraints, and binary and integer variables', () => {
    const model: LinearModel = {
      objective: [term('x', 2), term('y', -1)],
      constraints: [{ name: 'c1', terms: [term('x'), term('y')], sense: '<=', rightHandSide: 1 }],
      binaryVariables: ['x'],
      integerVariables: ['y'],
    };

    expect(toLpText(model)).toBe(
      [
        'Minimize',
        ' obj: + 2 x - 1 y',
        'Subject To',
        ' c1: + 1 x + 1 y <= 1',
        'Binary',
        ' x',
        'General',
        ' y',
        'End',
        '',
      ].join('\n'),
    );
  });
});
