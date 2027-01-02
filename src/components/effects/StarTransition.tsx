import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigation } from 'react-router';
import { STAR, STAR_CENTRE } from '@/components/landing/preloaderShapes';
import './starTransition.css';

// a short branded hand-off between screens, in the preloader's style:
//   - starNavigate(path): the page fades to white behind the spinning yellow star (~0.18s),
//     the new screen loads, and the white lifts off it. used by the landing page's main buttons
//   - any navigation that takes longer than 0.3s (a screen still downloading on a slow phone)
//     shows the same star until the screen is ready. fast ones never see it

const COVER_MS = 180;
const SLOW_AFTER_MS = 300;
const LIFT_MS = 260;
// just the star, square around its centre (logo units)
const STAR_VIEWBOX = `${STAR_CENTRE.x - 18} ${STAR_CENTRE.y - 18} 36 36`;

let requested: { path: string; at: number } | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => requested;

/** go to a screen with the star hand-off (straight there when motion is reduced) */
export function starNavigate(path: string) {
  requested = { path, at: performance.now() };
  listeners.forEach((listener) => listener());
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Phase = 'idle' | 'covering' | 'waiting' | 'lifting';

export function StarTransition() {
  const navigate = useNavigate();
  const navigation = useNavigation();
  const location = useLocation();
  const request = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [phase, setPhase] = useState<Phase>('idle');
  const target = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  // a button asked for the hand-off: cover, then go
  useEffect(() => {
    if (!request) return;
    const { path } = request;
    requested = null;
    if (reducedMotion()) {
      void navigate(path);
      return;
    }
    // just the page: a link to a section (/waitlist#how-it-works) has arrived once its page has
    target.current = path.split(/[?#]/)[0] || '/';
    setPhase('covering');
    later(COVER_MS, () => {
      void navigate(path);
      window.scrollTo(0, 0);
    });
  }, [request, navigate, later]);

  const loading = navigation.state !== 'idle';

  // a slow screen: show the star once it's been loading a moment
  useEffect(() => {
    if (!loading || phase !== 'idle' || reducedMotion()) return;
    const timer = window.setTimeout(() => setPhase('waiting'), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [loading, phase]);

  // the new screen is in: lift the white off it
  useEffect(() => {
    if (loading) return;
    const arrived = phase === 'covering' ? target.current !== null && location.pathname === target.current : phase === 'waiting';
    if (!arrived) return;
    target.current = null;
    setPhase('lifting');
    later(LIFT_MS, () => setPhase('idle'));
  }, [loading, phase, location.pathname, later]);

  if (phase === 'idle') return null;
  const shown = phase === 'covering' || phase === 'waiting';
  return (
    <div
      aria-hidden={!shown}
      role={shown ? 'status' : undefined}
      aria-label={shown ? 'Loading' : undefined}
      className="star-transition fixed inset-0 z-[150] grid place-items-center bg-white"
      data-phase={phase}
    >
      <svg viewBox={STAR_VIEWBOX} className="star-transition-star size-14 overflow-visible" aria-hidden="true">
        <g style={{ transformBox: 'view-box', transformOrigin: `${STAR_CENTRE.x}px ${STAR_CENTRE.y}px` }} className="star-transition-spin">
          {STAR.map((shape, index) => (
            <path key={index} d={shape} fill="#DBBA01" />
          ))}
        </g>
      </svg>
    </div>
  );
}
