import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Skeleton, SkeletonBox, ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { homeCopy, navCopy } from '@/data/homeCopy';
import { businessApi, type BusinessProfileState } from '@/services/businessApi';
import { homeApi, type HomeSummary } from '@/services/homeApi';
import { securityApi } from '@/services/securityApi';
import { AppHeader } from './AppHeader';
import { GooeyNav, type GooeyNavItem } from './GooeyNav';
import { BoxIcon, CalendarIcon, HomeIcon, MoreIcon, RecordIcon, WalletIcon } from './NavIcons';

export interface AppData {
  business: BusinessProfileState;
  home: HomeSummary;
  reload: () => Promise<void>;
}

/** data loaded once by the shell, for every page inside it */
export function useAppData() {
  return useOutletContext<AppData>();
}

const OWNER_NAV: GooeyNavItem[] = [
  { key: 'home', label: navCopy.home, to: '/app', icon: <HomeIcon /> },
  { key: 'who-owes', label: navCopy.whoOwes, to: '/app/who-owes', icon: <WalletIcon /> },
  { key: 'stock', label: navCopy.stock, to: '/app/stock', icon: <BoxIcon /> },
  { key: 'calendar', label: navCopy.calendar, to: '/app/calendar', icon: <CalendarIcon /> },
  { key: 'more', label: navCopy.more, to: '/app/more', icon: <MoreIcon /> },
  { key: 'record', label: navCopy.record, to: '/app/record', icon: <RecordIcon /> },
];

// staff see three tabs, no setup, money or records
const STAFF_NAV: GooeyNavItem[] = [
  { key: 'home', label: navCopy.home, to: '/app', icon: <HomeIcon /> },
  { key: 'calendar', label: navCopy.calendar, to: '/app/calendar', icon: <CalendarIcon /> },
  { key: 'more', label: navCopy.more, to: '/app/more', icon: <MoreIcon /> },
];

/** /app/more -> "more". setup and settings screens reached from More keep More active */
function activeKeyFor(pathname: string): string {
  const segment = pathname.replace(/^\/app\/?/, '').split('/')[0] ?? '';
  if (!segment) return 'home';
  if (['services', 'booking-link', 'customers', 'payout', 'payout-phone', 'share-record', 'review-bookings'].includes(segment)) return 'more';
  return segment;
}

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; business: BusinessProfileState; home: HomeSummary };

// signed-in frame: header, sidebar on desktop, floating pill bar on phones
export function AppShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');

  const fetchData = useCallback(async () => {
    try {
      const [business, home] = await Promise.all([businessApi.getProfile(), homeApi.getHome()]);
      setLoad({ status: 'ready', business, home });
    } catch {
      setLoad({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // M-57: "Make sign-in quick" is offered once, after the first sign-in
  useEffect(() => {
    let cancelled = false;
    securityApi
      .getSecurity()
      .then((security) => {
        if (!cancelled && !security.setupSeen) navigate('/security/setup', { replace: true });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const business = load.status === 'ready' ? load.business : null;
  const role = business?.viewer.role ?? 'owner';
  const nav = role === 'staff' ? STAFF_NAV : OWNER_NAV;
  const activeKey = activeKeyFor(pathname);
  // editing screens deeper in Calendar hide the tab bar so their actions sit at the bottom (M-16 design)
  const hideTabBar = /^\/app\/calendar\/hours\/[^/]+/.test(pathname);
  const logoUrl = business?.profile.logo?.kind === 'photo' ? business.profile.logo.url : null;

  return (
    <div className="min-h-screen bg-white">
      <AppHeader businessName={business?.profile.name ?? null} logoUrl={logoUrl} />

      {/* desktop: sidebar under the header logo; content capped so it stops short of the avatar (design) */}
      <div className="lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-8 lg:px-8 lg:py-6">
        {/* desktop sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-[96px] min-h-[calc(100vh-120px)] rounded-[20px] border border-[#e4e7ec] bg-white p-2">
            {business && <GooeyNav items={nav} activeKey={activeKey} orientation="vertical" label={navCopy.label} />}
          </div>
        </aside>

        <main className={`min-w-0 px-4 pt-4 lg:max-w-[960px] lg:px-0 lg:pt-0 lg:pb-6 ${hideTabBar ? 'pb-6' : 'pb-32'}`}>
          {load.status === 'ready' && (
            <Outlet context={{ business: load.business, home: load.home, reload: fetchData } satisfies AppData} />
          )}

          {load.status === 'failed' && (
            <>
              <Callout tone="error" live>
                {homeCopy.loadFailed}
              </Callout>
              <Button
                variant="outline"
                fullWidth
                className="mt-4"
                onClick={() => {
                  setLoad({ status: 'loading' });
                  void fetchData();
                }}
              >
                {homeCopy.retry}
              </Button>
            </>
          )}

          {load.status === 'loading' && showSkeleton && (
            <div className="flex flex-col gap-4">
              <Skeleton>
                <SkeletonBox className="h-[72px] w-full rounded-[14px]" />
              </Skeleton>
              <ListRowsSkeleton rows={3} />
            </div>
          )}
        </main>
      </div>

      {/* phones: floating pill bar */}
      {business && !hideTabBar && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 lg:hidden">
          <div className="w-full max-w-[380px] rounded-full border border-[#eef1f5] bg-white p-1.5 shadow-[0_8px_24px_rgba(16,24,40,0.12)]">
            <GooeyNav items={nav} activeKey={activeKey} orientation="horizontal" label={navCopy.label} />
          </div>
        </div>
      )}
    </div>
  );
}
