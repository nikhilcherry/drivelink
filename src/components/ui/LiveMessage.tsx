'use client';

import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type LiveMessageVariant = 'status' | 'alert';
export type LiveMessageElement = 'div' | 'p' | 'span';

export interface LiveMessageProps {
  /** Message content to announce. Keep this component mounted and pass empty/null when idle. */
  children?: ReactNode;
  /** `status` uses role="status" + aria-live="polite"; `alert` uses role="alert" + aria-live="assertive". */
  variant?: LiveMessageVariant;
  /** Visually hide the message with `.dlw-sr-only` while keeping it available to assistive technology. */
  visuallyHidden?: boolean;
  /** Defaults to `true` so assistive technologies read the complete updated message. */
  atomic?: boolean;
  /** HTML element tag for the live-region container. Defaults to `div`. */
  as?: LiveMessageElement;
  /** Optional key to force re-announcement when the exact same message repeats. */
  announcementKey?: string | number;
  id?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Persistent ARIA live-region primitive.
 *
 * Keeps the live-region container mounted in the DOM at all times so screen
 * readers (notably Safari + VoiceOver and JAWS) reliably observe text updates
 * without dropping announcements on newly mounted nodes. When empty, the node
 * falls back to `.dlw-sr-only` so it occupies no visual space or flex/grid gap.
 */
export function LiveMessage({
  children,
  variant = 'status',
  visuallyHidden = false,
  atomic = true,
  as: Tag = 'div',
  announcementKey,
  id,
  className,
  style,
}: LiveMessageProps) {
  const hasContent =
    children !== null &&
    children !== undefined &&
    children !== false &&
    (typeof children !== 'string' || children.trim().length > 0);

  const role = variant === 'alert' ? 'alert' : 'status';
  const ariaLive = variant === 'alert' ? 'assertive' : 'polite';

  const resolvedClassName = hasContent
    ? cn(visuallyHidden && 'dlw-sr-only', className)
    : 'dlw-sr-only';

  const resolvedStyle = hasContent && !visuallyHidden ? style : undefined;

  return (
    <Tag
      id={id}
      role={role}
      aria-live={ariaLive}
      aria-atomic={atomic}
      className={resolvedClassName}
      style={resolvedStyle}
    >
      {hasContent ? (
        announcementKey !== undefined ? (
          <span key={announcementKey}>{children}</span>
        ) : (
          children
        )
      ) : null}
    </Tag>
  );
}
