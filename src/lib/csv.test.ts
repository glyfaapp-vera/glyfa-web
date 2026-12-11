import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv';

describe('parseCsv', () => {
  it('reads plain rows and skips blank lines', () => {
    expect(parseCsv('Name,Phone\nAda,0803\n\nTola,0805\n')).toEqual([
      ['Name', 'Phone'],
      ['Ada', '0803'],
      ['Tola', '0805'],
    ]);
  });

  it('handles quotes, escaped quotes, commas and line breaks inside quotes', () => {
    expect(parseCsv('"Full name","Comments"\r\n"Okafor, Ada","Said ""hi""\nby WhatsApp"\r\n')).toEqual([
      ['Full name', 'Comments'],
      ['Okafor, Ada', 'Said "hi"\nby WhatsApp'],
    ]);
  });

  it('drops a BOM and reads semicolon files', () => {
    expect(parseCsv('﻿Name;Mobile\nAda;0803 111 2233')).toEqual([
      ['Name', 'Mobile'],
      ['Ada', '0803 111 2233'],
    ]);
  });

  it('keeps empty cells', () => {
    expect(parseCsv('a,b,c\n1,,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
    ]);
  });
});

describe('toCsv', () => {
  it('quotes cells with commas, quotes or line breaks', () => {
    expect(toCsv([['Okafor, Ada', 'say "hi"']])).toBe('"Okafor, Ada","say ""hi"""\r\n');
  });

  it('keeps phone numbers as they are but stops formulas', () => {
    expect(toCsv([['+2348031112233', '=SUM(A1)', '@cmd', '+cmd']])).toBe("+2348031112233,'=SUM(A1),'@cmd,'+cmd\r\n");
  });
});
