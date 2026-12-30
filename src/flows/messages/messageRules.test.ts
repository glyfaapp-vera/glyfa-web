import { describe, expect, it } from 'vitest';
import { defaultWording } from '@/data/messageCopy';
import { allowanceState, fillTemplate, insertToken, sampleValues, tokensFor } from './messageRules';

describe('message rules', () => {
  it('fills the preview as the design shows it', () => {
    const text = defaultWording('day-before', 'Ngozi’s Hair Studio').whatsapp;
    expect(fillTemplate(text, sampleValues('day-before'))).toBe('Hi Ada, see you tomorrow at 10:00 am for Braids with Chioma at Ngozi’s Hair Studio. Need to change it? glyfa.app/b/4821');
  });

  it('leaves unknown braces alone', () => {
    expect(fillTemplate('{Name} and {Other}', sampleValues('confirmed'))).toBe('Ada and {Other}');
  });

  it('inserts a token at the cursor with a space', () => {
    expect(insertToken('Hi', 'Name', 2)).toEqual({ text: 'Hi {Name}', caret: 9 });
    expect(insertToken('Hi ', 'Name', 3)).toEqual({ text: 'Hi {Name}', caret: 9 });
    expect(insertToken('Hi there', 'Staff', 3, 8)).toEqual({ text: 'Hi {Staff}', caret: 10 });
    expect(insertToken('', 'Time', 0)).toEqual({ text: '{Time}', caret: 6 });
  });

  it('warns when a tenth or less is left', () => {
    expect(allowanceState(188, 500)).toEqual({ left: 312, fraction: 0.624, low: false });
    expect(allowanceState(452, 500).low).toBe(true);
    expect(allowanceState(600, 500).left).toBe(0);
  });
});

describe('the details each message takes', () => {
  it('offers the Book again link only on thank you and we miss you', () => {
    expect(tokensFor('thank-you')).toEqual(['Name', 'Service', 'Staff', 'Book again link']);
    expect(tokensFor('miss-you')).toEqual(['Name', 'Service', 'Staff', 'Book again link']);
    expect(tokensFor('day-before')).toEqual(['Name', 'Time', 'Service', 'Staff', 'Change or cancel link']);
  });

  it('fills the Book again link as the design shows it', () => {
    const text = 'Thanks for coming in, {Name}. Book your next {Service} with {Staff} at Ngozi’s Hair Studio: {Book again link}';
    expect(fillTemplate(text, sampleValues('thank-you'))).toBe('Thanks for coming in, Ada. Book your next Braids with Chioma at Ngozi’s Hair Studio: glyfa.me/ngozis-studio/again');
  });
});
