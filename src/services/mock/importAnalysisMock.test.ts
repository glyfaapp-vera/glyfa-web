import { describe, expect, it } from 'vitest';
import { matchColumns, toContacts } from './importAnalysisMock';

describe('matchColumns', () => {
  it('matches the headers other apps use', () => {
    expect(matchColumns(['Full name', 'Mobile', 'E-mail', 'Comments'])).toEqual({ name: 0, phone: 1, email: 2, notes: 3 });
  });

  it('leaves a field empty when the file has no column for it', () => {
    expect(matchColumns(['Full name', 'Contact', 'Comments', 'Date'])).toEqual({ name: 0, phone: null, email: null, notes: 2 });
  });

  it('ignores case, spaces and punctuation', () => {
    expect(matchColumns(['CLIENT NAME', 'phone_number'])).toMatchObject({ name: 0, phone: 1 });
  });
});

describe('toContacts', () => {
  const columns = { name: 0, phone: 1, email: 2, notes: null };

  it('tidies every Nigerian format to E.164 and numbers lines from 2', () => {
    const contacts = toContacts(
      [
        ['Ada', '0803 111 2233', 'ada@mail.com'],
        ['Tola', '+234 805 222 9090', ''],
        ['Musa', '2348061234567', ''],
      ],
      columns,
    );
    expect(contacts.map((contact) => [contact.line, contact.phone])).toEqual([
      [2, '+2348031112233'],
      [3, '+2348052229090'],
      [4, '+2348061234567'],
    ]);
  });

  it('keeps the raw value when a number cannot be read', () => {
    expect(toContacts([['Kemi', '', ''], ['Bisi', '12345', '']], columns)).toMatchObject([
      { name: 'Kemi', phone: null, rawPhone: '' },
      { name: 'Bisi', phone: null, rawPhone: '12345' },
    ]);
  });
});
