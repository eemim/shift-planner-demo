// App store: the single reactive AppState the UI reads. Every action runs a domain
// function, replaces the state with its result and saves it.
//
// The state is `$state.raw`: domain functions return a new state instead of mutating it,
// so deep reactivity isn't needed, and the state stays a plain object for JSON.
// Actions are arrow functions so they keep `this` when passed straight to onclick.
import * as clock from '../domain/clock';
import { createSeedState } from '../domain/seed';
import type { AppState } from '../domain/types';
import { loadState, saveState, type KeyValueStorage } from './persistence';

function browserStorage(): KeyValueStorage | undefined {
  try {
    // Merely reading `localStorage` throws when site data is blocked.
    return window.localStorage;
  } catch {
    return undefined;
  }
}

class AppStore {
  readonly #storage = browserStorage();
  readonly #loaded = loadState(this.#storage);

  state = $state.raw<AppState>(this.#loaded.state);
  storageAvailable = $state(this.#loaded.storageAvailable);

  advanceOneDay = () => {
    this.#update(clock.advanceOneDay(this.state));
  };

  advanceOneWeek = () => {
    this.#update(clock.advanceOneWeek(this.state));
  };

  resetDemo = () => {
    this.#update(createSeedState());
  };

  #update(nextState: AppState): void {
    this.state = nextState;
    this.storageAvailable = saveState(this.#storage, nextState);
  }
}

export const appStore = new AppStore();
