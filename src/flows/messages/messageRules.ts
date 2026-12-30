import type { MessageKind } from '@/services/messageTypes';

export type Token = 'Name' | 'Time' | 'Service' | 'Staff' | 'Change or cancel link';

/** what the preview fills in: the design's sample, Ada with Chioma */
export function sampleValues(kind: MessageKind): Record<Token, string> {
  const time = kind === 'confirmed' || kind === 'changed' ? 'Tue 17 Nov, 10:00 am' : '10:00 am';
  return { Name: 'Ada', Time: time, Service: 'Braids', Staff: 'Chioma', 'Change or cancel link': 'glyfa.app/b/4821' };
}

/** "{Name}" becomes "Ada"; anything else in braces is left as it is */
export const fillTemplate = (text: string, values: Record<Token, string>) => text.replace(/\{(Name|Time|Service|Staff|Change or cancel link)\}/g, (_, token: Token) => values[token]);

/** puts "{Token}" where the cursor is (or over the selection), with a space before it when needed */
export function insertToken(text: string, token: Token, start: number, end: number = start): { text: string; caret: number } {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const space = before && !/\s$/.test(before) ? ' ' : '';
  const insert = `${space}{${token}}`;
  return { text: before + insert + after, caret: before.length + insert.length };
}

/** messages left, and whether it's low enough to warn (a tenth or less) */
export function allowanceState(used: number, limit: number) {
  const left = Math.max(0, limit - used);
  return { left, fraction: limit ? left / limit : 0, low: limit > 0 && left <= limit * 0.1 };
}
