import { describe, expect, it } from 'vitest';
import { toVCards } from './vcard';

describe('toVCards', () => {
  it('writes one card per contact and leaves out a missing email', () => {
    expect(toVCards([{ name: 'Tola Bello', phone: '+2348052229090', email: '' }])).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Tola Bello;;;\r\nFN:Tola Bello\r\nTEL;TYPE=CELL:+2348052229090\r\nEND:VCARD\r\n',
    );
  });

  it('escapes separators and line breaks so a name cannot add fields', () => {
    const card = toVCards([{ name: 'Bisi; Ade,\nTEL:1', phone: '+2347036621180', email: 'b@x.com' }]);
    expect(card).toContain('FN:Bisi\\; Ade\\,\\nTEL:1\r\n');
    expect(card).toContain('EMAIL:b@x.com\r\n');
  });
});
