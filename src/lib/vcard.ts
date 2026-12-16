// contacts for a phone's address book (vCard 3.0, the version both iPhone and Android import)

interface VCardContact {
  name: string;
  /** E.164 */
  phone: string;
  /** '' when there is none */
  email: string;
}

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

export function toVCards(contacts: readonly VCardContact[]): string {
  return contacts
    .map((contact) =>
      ['BEGIN:VCARD', 'VERSION:3.0', `N:;${escape(contact.name)};;;`, `FN:${escape(contact.name)}`, `TEL;TYPE=CELL:${contact.phone}`, ...(contact.email ? [`EMAIL:${escape(contact.email)}`] : []), 'END:VCARD'].join('\r\n'),
    )
    .map((card) => `${card}\r\n`)
    .join('');
}
