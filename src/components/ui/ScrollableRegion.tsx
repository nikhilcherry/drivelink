'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

type AccessibleNameProps =
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-label'?: string; 'aria-labelledby': string };

export type ScrollableRegionProps = AccessibleNameProps & {
  children: ReactNode;
  header?: ReactNode;
  hint?: string;
  tone?: 'light' | 'dark';
  className?: string;
};

/**
 * Keyboard-accessible horizontally scrollable container.
 *
 * Exposes a focusable `role="region"` viewport with a required accessible name
 * (WCAG 2.2 SC 2.1.1 / 4.1.2 / 2.4.7) and renders a compact arrow-key scroll
 * hint bar plus a right-edge fade cue whenever content overflows horizontally.
 */
export function ScrollableRegion({
  children,
  header,
  hint = 'Scroll horizontally with arrow keys',
  tone = 'light',
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: ScrollableRegionProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const overflow = el.scrollWidth - el.clientWidth > 1;
    const moreRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setHasOverflow(overflow);
    setCanScrollRight(overflow && moreRight);
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    updateScrollState();

    const ro = new ResizeObserver(() => updateScrollState());
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }

    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState, { passive: true });

    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [updateScrollState]);

  const rootClassName = className ? `dlw-scroll-region ${className}` : 'dlw-scroll-region';

  return (
    <div
      className={rootClassName}
      data-tone={tone}
      data-overflow={hasOverflow ? 'true' : 'false'}
    >
      {header}
      {hasOverflow && (
        <div className="dlw-scroll-region-hint" aria-hidden="true">
          <span>{hint}</span>
          <span className="dlw-scroll-region-hint-arrow">→</span>
        </div>
      )}
      <div className="dlw-scroll-region-body">
        <div
          ref={viewportRef}
          className="dlw-scroll-region-viewport"
          tabIndex={0}
          role="region"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
        >
          {children}
        </div>
        {canScrollRight && (
          <div className="dlw-scroll-region-fade" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}
