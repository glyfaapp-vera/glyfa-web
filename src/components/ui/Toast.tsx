import './motion.css';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastOptions {
  tone?: ToastTone;
  title: string;
  description?: string;
  /** ms, default 4000 (6000 for errors) */
  duration?: number;
  /** e.g. Undo. closes the toast */
  action?: { label: string; onClick: () => void };
  /** replaces an earlier toast about the same thing, so an old Undo doesn't linger */
  topic?: string;
}

interface ToastItem extends Required<Pick<ToastOptions, 'tone' | 'title' | 'duration'>> {
  id: number;
  description?: string;
  action?: ToastOptions['action'];
  topic?: string;
}

const ToastContext = createContext<((options: ToastOptions) => void) | null>(null);

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast must be used inside <ToastProvider>');
  return toast;
}

const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((item) => item.id !== id)), []);

  const toast = useCallback((options: ToastOptions) => {
    const tone = options.tone ?? 'success';
    const item: ToastItem = {
      id: nextId.current++,
      tone,
      title: options.title,
      description: options.description,
      action: options.action,
      topic: options.topic,
      duration: options.duration ?? (tone === 'error' ? 6000 : 4000),
    };
    // newest first, drop anything past MAX_VISIBLE
    setToasts((list) => [item, ...list.filter((other) => !item.topic || other.topic !== item.topic)].slice(0, MAX_VISIBLE));
  }, []);

  const value = useMemo(() => toast, [toast]);

  // an open pop-up covers everything else on the page, so toasts have to join it in the top layer
  const regionRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region?.showPopover) return;
    const raise = toasts.length > 0 && document.querySelector('dialog[open]') !== null;
    if (region.popover) region.popover = null;
    if (!raise) return;
    region.popover = 'manual';
    region.showPopover();
  }, [toasts]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* region has to exist before toasts arrive or screen readers skip them */}
      <div
        ref={regionRef}
        aria-live="polite"
        aria-relevant="additions"
        // the last few undo the browser's own popover look
        className="pointer-events-none fixed inset-x-0 top-4 bottom-auto z-[100] m-0 flex h-auto w-auto flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 lg:inset-x-auto lg:right-6 lg:top-6 lg:items-end"
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={() => dismiss(item.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(item.duration);
  const startedAt = useRef(0);

  // timer pauses on hover/focus
  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(onDismiss, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, onDismiss]);

  return (
    <div
      role={item.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-[360px] items-start gap-3 rounded-[14px] border-2 border-[#0b0f19] bg-[#0b0f19] px-4 py-3 text-white shadow-[0_4px_0_rgba(11,15,25,0.25),0_12px_32px_rgba(16,24,40,0.25)] motion-safe:animate-[toast-in_520ms_cubic-bezier(0.22,1,0.36,1)]"
    >
      <ToneIcon tone={item.tone} />
      <div className="min-w-0 flex-1">
        <p className="font-head text-[14px] font-semibold leading-[1.35]">{item.title}</p>
        {item.description && <p className="font-body mt-0.5 text-[13px] leading-[1.45] text-white/75">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action!.onClick();
            onDismiss();
          }}
          className="font-body rounded px-1 text-[14px] font-semibold leading-[1.35] text-[#eeff00] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#eeff00]"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="-mr-1 rounded p-1 text-white/60 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3">
          <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

function ToneIcon({ tone }: { tone: ToastTone }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
        tone === 'success' && 'bg-[#eeff00] text-[#0b0f19]',
        tone === 'error' && 'bg-[#f04438] text-white',
        tone === 'info' && 'bg-[#67e8f9] text-[#0b0f19]',
      )}
    >
      <svg viewBox="0 0 12 12" className="h-3 w-3">
        {tone === 'success' && (
          <path d="M2.5 6.5 5 9l4.5-5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {tone === 'error' && <path d="M6 2.5v4.5M6 9.2v.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        {tone === 'info' && <path d="M6 5.5v4M6 2.7v.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
      </svg>
    </span>
  );
}
