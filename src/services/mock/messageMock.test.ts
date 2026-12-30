import { beforeEach, describe, expect, it } from 'vitest';
import { mockMessageApi } from './messageMock';

describe('message mock', () => {
  beforeEach(() => localStorage.clear());

  it('adds We miss you, off until the owner turns it on', async () => {
    const { messages } = await mockMessageApi.getSettings();
    expect(messages.find((item) => item.kind === 'miss-you')).toMatchObject({ on: false, custom: false });
  });

  it('reads wording saved before the link was renamed', async () => {
    localStorage.setItem('glyfa.mock.messages', JSON.stringify({ 'day-before': { whatsapp: 'See you {Time}. {Change link}', custom: true } }));
    const { messages } = await mockMessageApi.getSettings();
    expect(messages.find((item) => item.kind === 'day-before')?.whatsapp).toBe('See you {Time}. {Change or cancel link}');
  });

  it('gives thank you and we miss you the Book again link, also in wording saved before 30 Dec', async () => {
    localStorage.setItem('glyfa.mock.messages', JSON.stringify({ 'thank-you': { whatsapp: 'Thanks {Name}: {Change link}', custom: true } }));
    const { messages } = await mockMessageApi.getSettings();
    expect(messages.find((item) => item.kind === 'thank-you')?.whatsapp).toBe('Thanks {Name}: {Book again link}');
    expect(messages.find((item) => item.kind === 'miss-you')?.whatsapp).toContain('{Book again link}');
    expect(messages.find((item) => item.kind === 'confirmed')?.whatsapp).toContain('{Change or cancel link}');
  });
});
