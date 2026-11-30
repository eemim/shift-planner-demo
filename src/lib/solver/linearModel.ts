// Linear model: a small typed description of a MILP and its CPLEX LP text, the input
// format of the HiGHS wrapper. Models are built as data, so no model code formats text.

export interface LinearTerm {
  coefficient: number;
  variable: string;
}

export interface LinearConstraint {
  name: string;
  terms: LinearTerm[];
  sense: '<=' | '>=' | '=';
  rightHandSide: number;
}

/**
 * Variables are continuous and non-negative unless listed as binary or integer. A variable
 * may repeat within one expression; HiGHS adds the coefficients up.
 */
export interface LinearModel {
  /** Minimized. */
  objective: LinearTerm[];
  constraints: LinearConstraint[];
  binaryVariables: string[];
  integerVariables: string[];
}

/** Shorthand for a term with coefficient 1. */
export function term(variable: string, coefficient = 1): LinearTerm {
  return { coefficient, variable };
}

function formatTerms(terms: readonly LinearTerm[]): string {
  return terms
    .map(({ coefficient, variable }) => {
      const sign = coefficient < 0 ? '-' : '+';
      return `${sign} ${String(Math.abs(coefficient))} ${variable}`;
    })
    .join(' ');
}

export function toLpText(model: LinearModel): string {
  const constraints = model.constraints.map(
    ({ name, terms, sense, rightHandSide }) =>
      ` ${name}: ${formatTerms(terms)} ${sense} ${String(rightHandSide)}`,
  );
  const variableSection = (heading: string, variables: readonly string[]) =>
    variables.length > 0 ? [heading, ` ${variables.join(' ')}`] : [];
  return [
    'Minimize',
    ` obj: ${formatTerms(model.objective)}`,
    'Subject To',
    ...constraints,
    ...variableSection('Binary', model.binaryVariables),
    ...variableSection('General', model.integerVariables),
    'End',
    '',
  ].join('\n');
}
