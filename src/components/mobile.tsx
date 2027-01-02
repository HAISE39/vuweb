import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Pull to refresh — touch only, shows a progress ring while pulling.  */
/* ------------------------------------------------------------------ */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<void>; children: ReactNode }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const startY = useRef<number | null>(null);
  const pulling = useRef(false);
  const MAX_PULL = 88;
  const THRESHOLD = 48;

  const onTouchStart = (e: React.TouchEvent) => {
    if (refreshing || window.scrollY > 0) return;
    startY.current = e.touches[0].clientY;
    pulling.current = false;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (refreshing || startY.current === null) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy <= 0 || window.scrollY > 0) {
      setPull(0);
      return;
    }
    pulling.current = true;
    setGrabbing(true);
    setPull(Math.min(MAX_PULL, dy * 0.45));
  };
  const onTouchEnd = async () => {
    if (startY.current === null) return;
    const shouldRefresh = pulling.current && pull > THRESHOLD;
    startY.current = null;
    pulling.current = false;
    setGrabbing(false);
    if (!shouldRefresh) {
      setPull(0);
      return;
    }
    setRefreshing(true);
    setPull(48);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  };

  const progress = Math.min(1, pull / THRESHOLD);
  const label = refreshing ? 'Menyegarkan...' : pull > THRESHOLD ? 'Lepas untuk segarkan' : 'Tarik untuk segarkan';

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
      <div
        className="ptr-indicator"
        style={{ height: pull, opacity: pull > 4 ? 1 : 0 }}
        aria-live="polite"
      >
        <span
          className={`ptr-ring ${refreshing ? 'spin' : ''}`}
          style={{ ['--ptr-rot' as string]: `${progress * 300}deg`, borderTopColor: progress >= 1 ? 'rgb(var(--c-accent))' : 'transparent' }}
          aria-hidden
        />
        <span>{label}</span>
      </div>
      <div
        style={{
          transform: pull ? `translateY(${pull}px)` : undefined,
          transition: grabbing && !refreshing ? 'none' : 'transform 220ms cubic-bezier(0.22, 0.8, 0.36, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Floating action button                                              */
/* ------------------------------------------------------------------ */
export function Fab({
  icon: Icon,
  label,
  onClick,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  hint?: string;
}) {
  return (
    <button type="button" className="fab" onClick={onClick} aria-label={label} title={hint || label}>
      <Icon size={25} strokeWidth={2.3} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Bottom navigation for mobile                                        */
/* ------------------------------------------------------------------ */
export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function BottomNav({
  items,
  active,
  onChange,
  label = 'Navigasi utama',
  className = 'md:hidden',
}: {
  items: NavItem[];
  active: string;
  onChange: (id: string) => void;
  label?: string;
  className?: string;
}) {
  return (
    <nav
      className={`bottom-nav ${className}`}
      aria-label={label}
      style={{ ['--nav-count' as string]: items.length }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const current = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            className="bottom-nav-item"
            aria-current={current ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <Icon size={20} strokeWidth={current ? 2.2 : 1.8} />
            <span>{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="bottom-nav-badge">{item.badge > 9 ? '9+' : item.badge}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
