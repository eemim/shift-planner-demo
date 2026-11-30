// Office decisions on offer requests: approving the volunteers changes the published plan,
// rejecting them lets the cascade continue.
//
// Approval is the only place where a published plan changes. A sick worker's jobs go to
// the replacement (the partner keeps theirs); an extra-work job gets the volunteer pair.
// The office sees which hard rules the change would newly break (e.g. a part-time worker
// over their weekly cap) and may approve anyway, as with manual edits.
import { approveAcceptances, rejectAcceptances, volunteersOf } from './offerCascade';
import { applyCascadeStep, offerRequestById } from './offerRequests';
import { planCovering, planViolations } from './plans';
import type { AppState, ApprovedPlan, EmployeeId, OfferRequest, OfferRequestId } from './types';
import type { ScheduleViolation } from './validator';

function publishedPlanOf(state: AppState, request: OfferRequest): ApprovedPlan {
  const plan = planCovering(state, request.subject.date);
  if (plan?.status !== 'approved') {
    throw new Error(`No published plan covers ${request.subject.date}.`);
  }
  return plan;
}

/** The published plan with the request's volunteers put in. */
function withVolunteers(state: AppState, request: OfferRequest): AppState {
  const plan = publishedPlanOf(state, request);
  const { subject } = request;
  const [first, second] = volunteersOf(request.cascade);
  if (!first) throw new Error(`Offer request ${request.id} has no volunteer.`);

  if (subject.kind === 'sick_cover') {
    const takeOver = (employeeId: EmployeeId) =>
      employeeId === subject.absentEmployeeId ? first : employeeId;
    return {
      ...state,
      assignments: state.assignments.map((assignment) =>
        assignment.planId === plan.id && subject.jobIds.includes(assignment.jobId)
          ? {
              ...assignment,
              employeeA: takeOver(assignment.employeeA),
              employeeB: takeOver(assignment.employeeB),
            }
          : assignment,
      ),
    };
  }
  if (!second) throw new Error(`Offer request ${request.id} has only one volunteer.`);
  return {
    ...state,
    assignments: [
      ...state.assignments,
      ...subject.jobIds.map((jobId) => ({
        planId: plan.id,
        jobId,
        employeeA: first,
        employeeB: second,
      })),
    ],
  };
}

function violationKey(violation: ScheduleViolation): string {
  return JSON.stringify(violation);
}

/**
 * The hard rules approving the volunteers would newly break in the published plan.
 * Rules the plan already breaks are left out; so is the sick worker's own assignment or
 * the unassigned extra-work job, which approval fixes.
 */
export function approvalWarnings(state: AppState, requestId: OfferRequestId): ScheduleViolation[] {
  const request = offerRequestById(state, requestId);
  const plan = publishedPlanOf(state, request);
  const before = new Set(planViolations(state, plan).map(violationKey));
  return planViolations(withVolunteers(state, request), plan).filter(
    (violation) => !before.has(violationKey(violation)),
  );
}

/** The office approves the volunteers: the published plan changes and balances follow. */
export function approveOfferRequest(state: AppState, requestId: OfferRequestId): AppState {
  const request = offerRequestById(state, requestId);
  const step = approveAcceptances(request.cascade);
  return applyCascadeStep(withVolunteers(state, request), requestId, step);
}

/** The office rejects the volunteers; the offer goes out again where the cascade stopped. */
export function rejectOfferRequest(state: AppState, requestId: OfferRequestId): AppState {
  const request = offerRequestById(state, requestId);
  return applyCascadeStep(state, requestId, rejectAcceptances(request.cascade));
}
