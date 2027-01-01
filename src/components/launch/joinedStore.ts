// who just joined, for the "You're on the list" page. kept for this tab only

import type { LaunchEntry } from '@/services/launchWaitlistApi';

export interface Joined extends LaunchEntry {
  /** the confetti has gone off, so a refresh doesn't set it off again */
  celebrated: boolean;
}

const KEY = 'glyfa.launchJoined';
let kept: Joined | null = null;

export function saveJoined(joined: Joined) {
  kept = joined;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(joined));
  } catch {
    // private mode: it lasts until the page is refreshed
  }
}

export function readJoined(): Joined | null {
  if (kept) return kept;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Joined | null;
    return saved && typeof saved.id === 'string' && typeof saved.phone === 'string' ? saved : null;
  } catch {
    return null;
  }
}
