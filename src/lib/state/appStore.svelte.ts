// App store: the single reactive AppState the UI reads. Every action runs a domain
// function, replaces the state with its result and saves it.
//
// Offer steps can be undone, so the office can go back and try another worker's reply.
// The undo history is session state like `generateOutcome`: any other change (clock,
// schedule, reset) clears it, so an undo never takes back a day's scripted events.
//
// The state is `$state.raw`: domain functions return a new state instead of mutating it,
// so deep reactivity isn't needed, and the state stays a plain object for JSON.
// Actions are arrow functions so they keep `this` when passed straight to onclick.
import * as clock from '../domain/clock';
import { offerExtraWork } from '../domain/extraWork';
import type { OfferResponse } from '../domain/offerCascade';
import { approveOfferRequest, rejectOfferRequest } from '../domain/offerDecisions';
import { respondToOfferRequest } from '../domain/offerRequests';
import * as planEdits from '../domain/planEdits';
import { buildPlanInput, type PlanInput } from '../domain/planInput';
import {
  approvePlan,
  canPlanNextBlock,
  draftPlan,
  nextBlockStart,
  planningStateOf,
  storeDraftPlan,
} from '../domain/plans';
import { createSeedState } from '../domain/seed';
import type { AppState, EmployeeId, OfferRequestId, OrderId } from '../domain/types';
import { solve } from '../solver/solverClient';
import type { PlanResult } from '../solver/solvePlan';
import { loadState, saveState, type KeyValueStorage } from './persistence';

/** Plans one block; the browser solves in a Web Worker, tests can pass anything else. */
export type PlanSolver = (input: PlanInput) => Promise<PlanResult>;

/**
 * What the last "Generate schedule" led to, shown on the schedule card. Not part of
 * `AppState`: it describes this session's last button press, not the company's data.
 */
export type GenerateOutcome =
  | { kind: 'planned'; provenOptimal: boolean }
  | Exclude<PlanResult, { kind: 'planned' }>
  /** The demo changed while solving (clock, reset), so the plan was built on old data. */
  | { kind: 'outdated' };

function browserStorage(): KeyValueStorage | undefined {
  try {
    // Merely reading `localStorage` throws when site data is blocked.
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export class AppStore {
  readonly #solvePlan: PlanSolver;
  readonly #storage = browserStorage();
  readonly #loaded = loadState(this.#storage);

  state = $state.raw<AppState>(this.#loaded.state);
  storageAvailable = $state(this.#loaded.storageAvailable);
  solving = $state(false);
  generateOutcome = $state.raw<GenerateOutcome | null>(null);
  /** The state before each offer step this session, oldest first. */
  #statesBeforeOfferSteps = $state.raw<AppState[]>([]);

  get canUndoOfferStep(): boolean {
    return this.#statesBeforeOfferSteps.length > 0;
  }

  constructor(solvePlan: PlanSolver) {
    this.#solvePlan = solvePlan;
  }

  advanceOneDay = () => {
    this.#update(clock.advanceOneDay(this.state));
  };

  advanceOneWeek = () => {
    this.#update(clock.advanceOneWeek(this.state));
  };

  resetDemo = () => {
    this.generateOutcome = null;
    this.#update(createSeedState());
  };

  /**
   * Plans the next block and stores it as the draft, replacing any earlier draft.
   * Does nothing once the leveling period is fully planned.
   */
  generateSchedule = async () => {
    if (this.solving || !canPlanNextBlock(this.state)) return;
    this.solving = true;
    this.generateOutcome = null;
    const stateAtStart = this.state;
    try {
      const input = buildPlanInput(planningStateOf(stateAtStart), nextBlockStart(stateAtStart));
      const result = await this.#solvePlan(input);
      if (this.state !== stateAtStart) {
        this.generateOutcome = { kind: 'outdated' };
      } else if (result.kind === 'planned') {
        this.#update(storeDraftPlan(this.state, input, result.assignments));
        this.generateOutcome = { kind: 'planned', provenOptimal: result.provenOptimal };
      } else {
        this.generateOutcome = result;
      }
    } catch (error) {
      this.generateOutcome = { kind: 'failed', reason: String(error) };
    } finally {
      this.solving = false;
    }
  };

  /** Applies the office's edit to the draft, even if it breaks a hard rule. */
  editDraft = (edit: planEdits.DraftEdit) => {
    this.#update(planEdits.editDraft(this.state, edit));
  };

  approveDraft = () => {
    const draft = draftPlan(this.state);
    if (!draft) return;
    this.generateOutcome = null;
    this.#update(approvePlan(this.state, draft.id));
  };

  /** The office offers a one-time order in a published week to free workers. */
  offerExtraWork = (orderId: OrderId) => {
    this.#updateByOfferStep(offerExtraWork(this.state, orderId));
  };

  /** A worker answers an offer; in the demo the office clicks the reply on the offer card. */
  respondToOffer = (requestId: OfferRequestId, employeeId: EmployeeId, response: OfferResponse) => {
    this.#updateByOfferStep(respondToOfferRequest(this.state, requestId, employeeId, response));
  };

  /** Approves the volunteers, even if the approval breaks a hard rule (the office decides). */
  approveOffer = (requestId: OfferRequestId) => {
    this.#updateByOfferStep(approveOfferRequest(this.state, requestId));
  };

  rejectOffer = (requestId: OfferRequestId) => {
    this.#updateByOfferStep(rejectOfferRequest(this.state, requestId));
  };

  /** Takes back the last offer step: opening an offer, a reply, an approval or a rejection. */
  undoOfferStep = () => {
    const previous = this.#statesBeforeOfferSteps.at(-1);
    if (!previous) return;
    this.#statesBeforeOfferSteps = this.#statesBeforeOfferSteps.slice(0, -1);
    this.#save(previous);
  };

  #updateByOfferStep(nextState: AppState): void {
    this.#statesBeforeOfferSteps = [...this.#statesBeforeOfferSteps, this.state];
    this.#save(nextState);
  }

  #update(nextState: AppState): void {
    this.#statesBeforeOfferSteps = [];
    this.#save(nextState);
  }

  #save(nextState: AppState): void {
    this.state = nextState;
    this.storageAvailable = saveState(this.#storage, nextState);
  }
}

export const appStore = new AppStore(solve);
