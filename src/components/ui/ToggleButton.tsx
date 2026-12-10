'use client';

import { type ButtonHTMLAttributes, type HTMLAttributes } from 'react';

export interface ToggleGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  'aria-label'?: string;
}

export function ToggleGroup({ children, ...rest }: ToggleGroupProps) {
  return (
    <div role="group" {...rest}>
      {children}
    </div>
  );
}

export interface ToggleButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> {
  /** Whether the toggle button is currently pressed/active. */
  pressed: boolean;
}

export function ToggleButton({
  pressed,
  type = 'button',
  children,
  ...rest
}: ToggleButtonProps) {
  return (
    <button type={type} aria-pressed={pressed} {...rest}>
      {children}
    </button>
  );
}
