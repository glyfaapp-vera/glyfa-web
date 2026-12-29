import { describe, expect, it } from 'vitest';
import { defaultWording } from '@/data/messageCopy';
import { allowanceState, fillTemplate, insertToken, sampleValues } from './messageRules';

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
