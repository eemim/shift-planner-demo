// App store: the single reactive AppState the UI reads. Every action runs a domain
// function, replaces the state with its result and saves it.
//
// The state is `$state.raw`: domain functions return a new state instead of mutating it,
// so deep reactivity isn't needed, and the state stays a plain object for JSON.
// Actions are arrow functions so they keep `this` when passed straight to onclick.
import * as clock from '../domain/clock';
import { offerExtraWork } from '../domain/extraWork';
import { markInboxRead } from '../domain/messages';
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
import type {
  AppState,
  EmployeeId,
  MessageRecipient,
  OfferRequestId,
  OrderId,
} from '../domain/types';
import { solve } from '../solver/solverClient';
import type { PlanResult } from '../solver/solvePlan';
import { loadState, saveState, type KeyValueStorage } from './persistence';

/** Plans one block; the browser solves in a Web Worker, tests can pass anything else. */
export type PlanSolver = (input: PlanInput) => Promise<PlanResult>;

/**
 * What the last "Generate schedule" led to, shown next to the plan actions. Not part of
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
  /** Whose inbox the demo shows: "view as" stands in for each person's own device. */
  viewer = $state.raw<MessageRecipient>({ kind: 'office' });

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
    this.viewer = { kind: 'office' };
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
    this.#update(offerExtraWork(this.state, orderId));
  };

  /** A worker answers an offer in their inbox ("view as" in the demo). */
  respondToOffer = (requestId: OfferRequestId, employeeId: EmployeeId, response: OfferResponse) => {
    this.#update(respondToOfferRequest(this.state, requestId, employeeId, response));
  };

  /** Approves the volunteers, even if the approval breaks a hard rule (the office decides). */
  approveOffer = (requestId: OfferRequestId) => {
    this.#update(approveOfferRequest(this.state, requestId));
  };

  rejectOffer = (requestId: OfferRequestId) => {
    this.#update(rejectOfferRequest(this.state, requestId));
  };

  viewAs = (recipient: MessageRecipient) => {
    this.viewer = recipient;
  };

  markInboxRead = (recipient: MessageRecipient) => {
    const nextState = markInboxRead(this.state, recipient);
    if (nextState !== this.state) this.#update(nextState);
  };

  #update(nextState: AppState): void {
    this.state = nextState;
    this.storageAvailable = saveState(this.#storage, nextState);
  }
}

export const appStore = new AppStore(solve);
