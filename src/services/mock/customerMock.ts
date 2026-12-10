// three pages of customers. searches the way the backend is expected to: name or number

import { matchesSearch, pageOf } from '@/lib/paging';
import { AuthApiError } from '../authTypes';
import type { Customer, CustomerApi } from '../customerTypes';
import { mockBusinessControls } from './businessMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(11, 0, 0, 0);
  return date.toISOString();
};

const PEOPLE: [name: string, phone: string, visits: number, lastVisitDaysAgo: number | null][] = [
  ['Ada Okafor', '+2348031112233', 9, 0],
  ['Funke Adeyemi', '+2348054447788', 6, 1],
  ['Chiamaka Eze', '+2347061234567', 4, 2],
  ['Halima Bello', '+2348129876543', 12, 3],
  ['Tolu Bakare', '+2349035551200', 2, 4],
  ['Ngozi Obi', '+2348023344556', 7, 5],
  ['Aisha Musa', '+2348167788990', 1, 6],
  ['Bimpe Lawal', '+2347012003004', 3, 8],
  ['Kemi Adebayo', '+2348091122334', 5, 9],
  ['Ifeoma Nwosu', '+2349012345678', 8, 11],
  ['Zainab Sani', '+2348145566778', 2, 12],
  ['Yetunde Ogun', '+2347039988776', 6, 14],
  ['Amaka Chukwu', '+2348065544332', 3, 15],
  ['Bola Ajayi', '+2348187766554', 1, 17],
  ['Hauwa Ibrahim', '+2349061122339', 4, 19],
  ['Ronke Fashola', '+2348014455667', 10, 21],
  ['Uche Okeke', '+2347051239876', 2, 24],
  ['Sade Williams', '+2348179988112', 5, 26],
  ['Nkechi Agu', '+2349098877665', 3, 29],
  ['Fatima Garba', '+2348036677889', 1, 33],
  ['Ebere Ume', '+2348152233441', 2, 38],
  ['Lola Adeniyi', '+2347083344559', 4, 44],
  ['Grace Etim', '+2348041239870', 1, 52],
  ['Mary Okon', '+2349023456781', 1, null],
];

const customers: Customer[] = PEOPLE.map(([name, phone, visits, last], index) => ({
  id: `c${index + 1}`,
  name,
  phone,
  visits: last === null ? 0 : visits,
  lastVisitAt: last === null ? null : daysAgo(last),
}));

export const mockCustomerApi: CustomerApi = {
  async listCustomers({ page, search }) {
    await wait(350);
    if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can do this');
    const matching = customers.filter((customer) => matchesSearch(search, [customer.name, customer.phone]));
    return structuredClone(pageOf(matching, page));
  },
};
