import { describe, expect, it } from 'vitest';
import { mockCustomerApi as api } from './customerMock';

describe('marketing consent', () => {
  it('counts add up', async () => {
    const stats = await api.getStats();
    expect(stats.agreedToMarketing + stats.notAgreed).toBe(stats.customers);
  });

  it('keeps the yes in the history after a withdrawal, and undo takes back only the last entry', async () => {
    const agreed = await api.recordConsent('c1', 'in-person');
    expect(agreed.consent?.method).toBe('in-person');

    const withdrawn = await api.withdrawConsent('c1', 'whatsapp');
    expect(withdrawn.consent).toBeNull();
    expect(withdrawn.withdrewAt).not.toBeNull();
    expect(withdrawn.history.map((event) => event.kind)).toEqual(['withdrew', 'agreed']);

    const list = await api.getMarketingExport();
    expect(list.included.some((contact) => contact.id === 'c1')).toBe(false);
    expect(list.leftOut.withdrew).toBe(1);

    // an old Undo can't take back something newer
    await expect(api.undoConsent!('c1', agreed.history[0]!.id)).rejects.toMatchObject({ code: 'conflict' });
    expect((await api.getCustomer('c1')).consent).toBeNull();

    const undone = await api.undoConsent!('c1', withdrawn.history[0]!.id);
    expect(undone.consent?.method).toBe('in-person');
    expect(undone.withdrewAt).toBeNull();
  });

  it('starts imported contacts as not agreed and leaves them out of the list', async () => {
    const before = await api.getMarketingExport();
    const analysis = await api.analyzeImport(new File(['Name,Phone\nChidi,08175540093\n'], 'clients.csv', { type: 'text/csv' }));
    expect(analysis).toMatchObject({ headers: ['Name', 'Phone'], rows: 1, columns: { name: 0, phone: 1, email: null, notes: null }, preview: { newCount: 1 } });
    await api.importContacts(analysis.id);
    const { items } = await api.listCustomers({ page: 1, search: 'Chidi', filter: 'imported' });
    expect(items[0]?.consent).toBeNull();
    const after = await api.getMarketingExport();
    expect(after.included.length).toBe(before.included.length);
    expect(after.leftOut.imported).toBe(before.leftOut.imported + 1);
  });

  it('keeps the photo given when adding someone, and none when left out (M-06.5)', async () => {
    const photo = 'data:image/jpeg;base64,eA==';
    const withPhoto = await api.addCustomer({ name: 'Grace Ibe', phone: '+2348094412208', note: '', agreed: false, photo });
    const without = await api.addCustomer({ name: 'Kunle Ade', phone: '+2348094412209', note: '', agreed: false });
    expect(withPhoto.photoUrl).toBe(photo);
    expect(without.photoUrl).toBeNull();
  });
});
