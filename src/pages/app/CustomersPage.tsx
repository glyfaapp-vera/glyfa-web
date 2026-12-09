import { Navigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { GreetingBanner } from '@/components/app/GreetingBanner';
import { ListRow } from '@/components/ui/ListRow';
import { ServerPagedList } from '@/components/ui/PagedList';
import { SearchField } from '@/components/ui/SearchField';
import { customersCopy as copy, searchCopy } from '@/data/listCopy';
import { useServerList } from '@/hooks/usePagedList';
import { formatPhoneForDisplay } from '@/lib/phone';
import { formatRelative } from '@/lib/time';
import { customerApi, type Customer } from '@/services/customerApi';
import { usePageTitle } from './usePageTitle';

// DESIGN-PENDING: no Figma for this screen yet. owner only; staff get the locked page
export function CustomersPage() {
  const { business } = useAppData();
  usePageTitle(copy.title);
  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  return <CustomerList />;
}

function CustomerList() {
  const list = useServerList<Customer>((input) => customerApi.listCustomers(input));

  return (
    <div className="animate-step flex flex-col">
      <GreetingBanner title={copy.title} subtitle={copy.subtitle} />
      <SearchField value={list.query} onChange={list.setQuery} label={searchCopy.customers} className="mt-4 mb-4 lg:max-w-[420px]" />
      <ServerPagedList
        list={list}
        empty={copy.empty}
        getKey={(customer) => customer.id}
        renderItem={(customer) => (
          <ListRow
            title={customer.name}
            description={[
              formatPhoneForDisplay(customer.phone),
              copy.visits(customer.visits),
              customer.lastVisitAt ? copy.lastVisit(formatRelative(customer.lastVisitAt)) : copy.noVisitYet,
            ].join(' · ')}
          />
        )}
      />
    </div>
  );
}
