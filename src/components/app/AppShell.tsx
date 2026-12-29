import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { useToast } from '@/components/ui/Toast';
import { Skeleton, SkeletonBox, ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { toastCopy } from '@/data/authCopy';
import { homeCopy, navCopy } from '@/data/homeCopy';
import { businessApi, type BusinessProfileState } from '@/services/businessApi';
import { homeApi, type HomeSummary } from '@/services/homeApi';
import { securityApi } from '@/services/securityApi';
import { useSession } from '@/session/SessionProvider';
import { AlertsBell } from '@/flows/alerts/AlertsBell';
import { AppHeader } from './AppHeader';
import { cn } from '@/lib/cn';
import { InAppShellContext } from './inAppShell';
import { GooeyNav, NavLabel, type GooeyNavItem } from './GooeyNav';
import { BoxIcon, CalendarIcon, HomeIcon, MoreIcon, RecordIcon, SidebarIcon, SignOutIcon, WalletIcon } from './NavIcons';

export interface AppData {
  business: BusinessProfileState;
  home: HomeSummary;
  reload: () => Promise<void>;
  /** for useHideTabBar */
  setTabBarHidden: (hidden: boolean) => void;
}

/** data loaded once by the shell, for every page inside it */
export function useAppData() {
  return useOutletContext<AppData>();
}

/** hides the phone tab bar while a page is in a state with its own bar at the bottom (M-20.2) */
export function useHideTabBar(hidden: boolean) {
  const { setTabBarHidden } = useAppData();
  useEffect(() => {
    if (!hidden) return;
    setTabBarHidden(true);
    return () => setTabBarHidden(false);
  }, [hidden, setTabBarHidden]);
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

/** screens opened from More keep the More tab active */
function activeKeyFor(pathname: string): string {
  const segment = pathname.replace(/^\/app\/?/, '').split('/')[0] ?? '';
  if (!segment) return 'home';
  if (['backup-owner', 'sign-in-methods', 'services', 'team', 'booking-link', 'customers', 'commission', 'team-hours', 'my-hours', 'me', 'activity', 'staff', 'payout', 'payout-phone', 'share-record', 'review-bookings', 'messages'].includes(segment)) return 'more';
  if (pathname.startsWith('/app/alerts/settings')) return 'more';
  if (['time-off', 'bookings', 'ask-owner', 'alerts', 'take-over'].includes(segment)) return 'home';
  return segment;
}

// the sidebar's own buttons (sign out, collapse): the nav's colours, the active item's look on hover.
// the border is always there so nothing shifts
const SIDEBAR_BUTTON = cn(
  'font-head flex h-9 items-center rounded-[12px] border-[1.5px] border-r-[5px] border-transparent pr-[7px] pl-[10.5px] text-[13px]',
  'transition-[background-color,border-color,color,transform] duration-200 hover:border-[#eeff00] hover:bg-[#fdffe3] hover:text-[#0b0f19] active:scale-95',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60',
);

// remembered per browser, it's only a layout preference
const COLLAPSED_KEY = 'glyfa.sidebar-collapsed';

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; business: BusinessProfileState; home: HomeSummary };

export function AppShell() {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { signOut } = useSession();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  const leave = async () => {
    setSigningOut(true);
    await signOut();
    toast({ tone: 'success', ...toastCopy.signedOut });
    navigate('/signin', { replace: true });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // blocked storage, it just opens expanded next time
    }
  }, [collapsed]);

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

  // offer sign-in setup once, after the first sign-in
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
  // hours editing, a staff member's profile and services, a person's rate or hours and the screens inside customers hide the tab bar so their actions can sit at the bottom
  // Team hours itself only has actions there once hours were saved, or for staff, who get the locked screen
  const teamHoursStep = /^\/app\/team-hours\/?$/.test(pathname) && (role === 'staff' || Boolean((state as { saved?: unknown } | null)?.saved));
  const [pageHidesTabBar, setPageHidesTabBar] = useState(false);
  const hideTabBar = pageHidesTabBar || teamHoursStep || /^\/app\/(calendar\/hours\/[^/]+|staff\/(?![^/]+\/sign-in).+|customers\/.+|commission\/person\/.+|team-hours\/.+|my-hours\/.+|time-off\/.+|bookings\/.+|activity\/.+|team\/add|calendar\/visit\/[^/]+\/(move|next|sent)|messages\/.+|stock\/.+|backup-owner\/pick|take-over\/ask|ask-owner|booking-link(?!\/link(\/?$))|booking-link\/link\/name)/.test(pathname);
  // the business profile starts at the top of the screen on phones, with its own buttons there
  const ownHeader = /^\/app\/booking-link(\/(?!link)|$)/.test(pathname);
  // the calendar's person columns and the customer, commission, hours and service pages use the design's full width
  const wide = (role === 'staff' && /^\/app\/?$/.test(pathname)) || /^\/app\/(team(\/add(\/[^/]+)?)?|sign-in-methods|backup-owner(\/pick)?|take-over(\/ask)?|alerts(\/settings)?|calendar|bookings\/[^/]+|ask-owner|booking-link(\/(public|share|link))?|activity|customers|customers\/(export|view\/[^/]+(\/messages)?)|commission(\/.+)?|services|services\/item\/[^/]+|services\/keep(\/[^/]+)?|messages(\/[^/]+)?|stock(\/[^/]+)?|team-hours(\/.+)?|my-hours(\/.+)?|staff\/[^/]+(\/(remove|bookings|removed|past-work))?|me)\/?$/.test(pathname);
  const logoUrl = business?.profile.logo?.kind === 'photo' ? business.profile.logo.url : null;

  return (
    // the design's light grey page behind white cards on desktop
    <div className="min-h-screen bg-white lg:bg-[#f7f9fc]">
      <AppHeader
        businessName={business?.profile.name ?? null}
        logoUrl={logoUrl}
        bell={business && <AlertsBell staff={business.viewer.role === 'staff'} bookingUrl={business.bookingPageUrl} />}
        className={ownHeader ? 'max-lg:hidden' : undefined} />

      <div
        className={cn(
          'lg:grid lg:gap-8 lg:px-8 lg:py-6',
          // folds with a slight overshoot, the labels fade out first and come back one by one
          'lg:transition-[grid-template-columns] lg:duration-[460ms] lg:ease-[cubic-bezier(0.3,1.12,0.4,1)] motion-reduce:transition-none',
          collapsed ? 'lg:grid-cols-[62px_minmax(0,1fr)]' : 'lg:grid-cols-[208px_minmax(0,1fr)]',
        )}
      >
        <aside className="hidden min-w-0 lg:block">
          <div className="sticky top-[96px] flex min-h-[calc(100vh-120px)] flex-col overflow-hidden rounded-[20px] border border-[#e4e7ec] bg-white p-2">
            {business && (
              <GooeyNav items={nav} activeKey={activeKey} orientation="vertical" label={navCopy.label} collapsed={collapsed} />
            )}
            {/* TODO(design): also goes in the profile screen once it's designed */}
            <button
              type="button"
              onClick={() => void leave()}
              disabled={signingOut}
              aria-label={collapsed ? navCopy.signOut : undefined}
              title={collapsed ? navCopy.signOut : undefined}
              // the More page's Sign out colour
              className={cn(SIDEBAR_BUTTON, 'mt-auto mb-1 font-semibold text-[#0e7c86] hover:text-[#0e7c86]')}
            >
              <span className="inline-flex shrink-0">
                <SignOutIcon />
              </span>
              <NavLabel collapsed={collapsed} index={nav.length}>
                {navCopy.signOut}
              </NavLabel>
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? navCopy.expand : undefined}
              title={collapsed ? navCopy.expand : undefined}
              className={cn(SIDEBAR_BUTTON, 'text-[#667085]')}
            >
              <span
                className={cn(
                  'inline-flex shrink-0 transition-transform duration-[460ms] ease-[cubic-bezier(0.3,1.4,0.5,1)] motion-reduce:transition-none',
                  collapsed && 'rotate-180',
                )}
              >
                <SidebarIcon />
              </span>
              <NavLabel collapsed={collapsed} index={nav.length + 1}>
                {navCopy.collapse}
              </NavLabel>
            </button>
          </div>
        </aside>

        <main className={cn('min-w-0 px-4 pt-4 lg:px-0 lg:pt-0 lg:pb-6', wide ? 'lg:max-w-[1112px]' : 'lg:max-w-[960px]', hideTabBar ? 'pb-6' : 'pb-32')}>
          {load.status === 'ready' && (
            <InAppShellContext.Provider value>
              <Outlet context={{ business: load.business, home: load.home, reload: fetchData, setTabBarHidden: setPageHidesTabBar } satisfies AppData} />
            </InAppShellContext.Provider>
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
