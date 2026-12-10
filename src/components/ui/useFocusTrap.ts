'use client';

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const SKIP_INERT_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'LINK',
  'META',
  'NOSCRIPT',
  'TEMPLATE',
  'NEXT-ROUTE-ANNOUNCER',
]);

/**
 * Returns enabled, visible, keyboard-focusable descendants of `container`
 * in DOM order. Recomputed dynamically on Tab so controls that toggle
 * `disabled` (e.g. a chat send button) or mount asynchronously are always
 * reflected accurately.
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.hasAttribute('disabled') || el.tabIndex < 0) return false;
    if (el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (el.getClientRects().length === 0) return false;
    return true;
  });
}

/**
 * Pure Tab-wrapping decision helper.
 * Returns the element that should receive focus next when the trap must
 * intercept Tab/Shift+Tab, or `null` when default browser tabbing should proceed
 * (including when `focusables` is empty so focus is never trapped with no
 * enabled inner controls).
 */
export function getNextTabTarget<T>(
  focusables: readonly T[],
  activeElement: T | null,
  shiftKey: boolean,
): T | null {
  if (focusables.length === 0) return null;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const index = activeElement !== null ? focusables.indexOf(activeElement) : -1;

  if (index === -1) {
    return shiftKey ? last : first;
  }

  if (shiftKey && index === 0) {
    return last;
  }

  if (!shiftKey && index === focusables.length - 1) {
    return first;
  }

  return null;
}

/**
 * Marks all sibling subtrees outside `container` up to `document.body` as
 * `inert` so neither keyboard focus nor screen-reader virtual cursors can
 * reach obscured background controls. Returns a cleanup function that
 * restores each modified element's prior `inert` state.
 */
function applyBackgroundInert(container: HTMLElement): () => void {
  const modified: { element: HTMLElement; hadInert: boolean }[] = [];
  let current: HTMLElement | null = container;

  while (current && current !== document.body) {
    const parent = current.parentElement;
    if (!parent) break;

    for (const child of Array.from(parent.children)) {
      if (child === current) continue;
      if (!(child instanceof HTMLElement)) continue;
      if (SKIP_INERT_TAGS.has(child.tagName)) continue;

      const hadInert = child.inert;
      if (!hadInert) {
        child.inert = true;
        modified.push({ element: child, hadInert });
      }
    }

    current = parent;
  }

  return () => {
    for (const { element, hadInert } of modified) {
      element.inert = hadInert;
    }
  };
}

export interface UseFocusTrapOptions {
  isOpen: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
  lockScroll?: boolean;
}

export function useFocusTrap({
  isOpen,
  containerRef,
  onClose,
  initialFocusRef,
  returnFocusRef,
  lockScroll = false,
}: UseFocusTrapOptions): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const explicitReturnTarget = returnFocusRef?.current ?? null;

    const restoreInert = applyBackgroundInert(container);

    const prevOverflow = lockScroll ? document.body.style.overflow : null;
    if (lockScroll) {
      document.body.style.overflow = 'hidden';
    }

    const focusInitial = () => {
      const target = initialFocusRef?.current;
      if (target && !target.hasAttribute('disabled') && container.contains(target)) {
        target.focus();
        return;
      }
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    };

    const rafId = window.requestAnimationFrame(focusInitial);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key !== 'Tab') return;

      const focusables = getFocusableElements(container);
      const active =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const nextTarget = getNextTabTarget(focusables, active, e.shiftKey);

      if (nextTarget) {
        e.preventDefault();
        nextTarget.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', onKeyDown);
      if (lockScroll && prevOverflow !== null) {
        document.body.style.overflow = prevOverflow;
      }
      // Restore background inert state BEFORE returning focus so the trigger
      // control is focusable again immediately.
      restoreInert();

      const restoreTarget = explicitReturnTarget ?? previouslyFocused;
      if (restoreTarget && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [isOpen, containerRef, initialFocusRef, returnFocusRef, lockScroll]);
}
