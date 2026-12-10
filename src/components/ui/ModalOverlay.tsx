'use client';

import { useRef, type ReactNode, type RefObject } from 'react';
import { useFocusTrap } from './useFocusTrap';

export interface ModalOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  id?: string;
  className?: string;
  role?: 'dialog' | 'alertdialog';
  'aria-label'?: string;
  'aria-labelledby'?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  lockScroll?: boolean;
}

export function ModalOverlay({
  isOpen,
  onClose,
  children,
  id,
  className,
  role = 'dialog',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  initialFocusRef,
  returnFocusRef,
  lockScroll = false,
}: ModalOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useFocusTrap({
    isOpen,
    containerRef,
    onClose,
    initialFocusRef,
    returnFocusRef,
    lockScroll,
  });

  if (!isOpen) return null;

  return (
    <div
      ref={containerRef}
      id={id}
      className={className}
      role={role}
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      tabIndex={-1}
    >
      {children}
    </div>
  );
}
