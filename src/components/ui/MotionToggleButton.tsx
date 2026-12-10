'use client';

import { Pause, Play } from 'lucide-react';
import { cn } from '../../lib/utils';

export type MotionToggleVariant = 'header' | 'drawer' | 'stage' | 'marquee' | 'dark';

export interface MotionToggleButtonProps {
  /** Whether the controlled animation or site-wide motion is currently paused. */
  paused: boolean;
  /** Callback invoked when the user activates the toggle. */
  onToggle: () => void;
  /** Visible label when motion is playing (click will pause). */
  pauseLabel?: string;
  /** Visible label when motion is paused (click will resume). */
  playLabel?: string;
  /** Accessible label override when motion is playing. */
  pauseAriaLabel?: string;
  /** Accessible label override when motion is paused. */
  playAriaLabel?: string;
  /** Visual presentation matching the host container. */
  variant?: MotionToggleVariant;
  /** Optional additional class names. */
  className?: string;
  /** Optional DOM id. */
  id?: string;
}

const ICON_SIZE: Record<MotionToggleVariant, number> = {
  header: 13,
  drawer: 16,
  stage: 11,
  marquee: 11,
  dark: 12,
};

export function MotionToggleButton({
  paused,
  onToggle,
  pauseLabel = 'Pause',
  playLabel = 'Play',
  pauseAriaLabel,
  playAriaLabel,
  variant = 'stage',
  className,
  id,
}: MotionToggleButtonProps) {
  const label = paused ? playLabel : pauseLabel;
  const ariaLabel = paused ? playAriaLabel : pauseAriaLabel;
  const iconSize = ICON_SIZE[variant];

  return (
    <button
      id={id}
      type="button"
      aria-pressed={paused}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={cn(
        'dlw-motion-toggle',
        `dlw-motion-toggle--${variant}`,
        paused && 'is-paused',
        className
      )}
    >
      {paused ? (
        <Play size={iconSize} fill="currentColor" aria-hidden="true" className="dlw-motion-toggle-icon" />
      ) : (
        <Pause size={iconSize} fill="currentColor" aria-hidden="true" className="dlw-motion-toggle-icon" />
      )}
      <span>{label}</span>
    </button>
  );
}
