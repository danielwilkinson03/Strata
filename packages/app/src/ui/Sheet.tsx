import { type ReactNode, useEffect, useId, useRef } from 'react';
import { useBack } from './back.ts';
import { Icon, type IconName } from './Icon.tsx';

interface SheetProps {
  title: string;
  onClose: () => void;
  /** Set when this sheet was opened from another one, which is still waiting underneath. */
  onBack?: (() => void) | undefined;
  /** True while a newer sheet covers this one. It keeps its place but cannot be used. */
  covered?: boolean;
  tall?: boolean;
  /** Stays in place above the part that scrolls. */
  top?: ReactNode;
  /** Stays in place below the part that scrolls. */
  foot?: ReactNode;
  children: ReactNode;
}

/** A panel that slides up over the map. */
export function Sheet({ title, onClose, onBack, covered = false, tall, top, foot, children }: SheetProps) {
  const box = useRef<HTMLElement>(null);
  const heading = useId();
  useBack(onBack ?? onClose);
  // Screen readers and keyboards start inside the panel, and return to where they were afterwards.
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  const keepInside = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const stops = box.current!.querySelectorAll<HTMLElement>(
      'button:not(:disabled), a[href], input, textarea',
    );
    const [first, last] = [stops[0], stops[stops.length - 1]];
    const at = document.activeElement;
    if (e.shiftKey ? at === first || at === box.current : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  };
  return (
    <div className="sheet" data-covered={covered || undefined} inert={covered}>
      <button type="button" className="backdrop" tabIndex={-1} aria-hidden="true" onClick={onClose} />
      <section
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={heading}
        tabIndex={-1}
        data-tall={tall || undefined}
        onKeyDown={keepInside}
      >
        <header>
          {onBack && (
            <button type="button" className="icon" aria-label="Back" onClick={onBack}>
              ‹
            </button>
          )}
          <h3 id={heading}>{title}</h3>
          <button type="button" className="icon" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        {top}
        <div className="list">{children}</div>
        {foot && <div className="foot">{foot}</div>}
      </section>
    </div>
  );
}

export function Tabs<T extends string>(props: {
  label: string;
  tabs: readonly (readonly [T, string])[];
  now: T;
  onPick: (tab: T) => void;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={props.label}>
      {props.tabs.map(([id, name]) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={props.now === id}
          onClick={() => props.onPick(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export const Progress = ({ share, note }: { share: number; note: string }) => (
  <span className="progress">
    <i style={{ width: `${Math.max(0, Math.min(100, share * 100))}%` }} />
    <b>{note}</b>
  </span>
);

/** An icon with a number. The label is read aloud, and shown when there is room. */
export const Amount = ({
  icon,
  label,
  value,
  named,
}: {
  icon: IconName;
  label: string;
  value: ReactNode;
  named?: boolean;
}) => (
  <span className="amount" data-named={named || undefined}>
    <Icon name={icon} size={named ? 20 : 16} />
    <strong>{value}</strong>
    <small className={named ? '' : 'spoken'}>{label}</small>
  </span>
);

export const Yields = ({
  of,
}: {
  of: Partial<Record<'food' | 'production' | 'gold' | 'science' | 'culture', number>>;
}) => {
  const shown = (['food', 'production', 'gold', 'science', 'culture'] as const).filter((k) => of[k]);
  return (
    <span className="yields">
      {shown.length
        ? shown.map((k) => <Amount key={k} icon={k} label={k} value={of[k]} />)
        : 'Yields nothing'}
    </span>
  );
};
