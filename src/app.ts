/* The one store every screen uses. Set once at start-up by main.ts. */
import type { Store } from './storage';

export let store: Store;

export function setStore(s: Store): void {
  store = s;
}
