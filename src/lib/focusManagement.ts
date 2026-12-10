export type FocusTarget =
  | HTMLElement
  | null
  | undefined
  | string
  | (() => HTMLElement | null | undefined);

export interface HandoffFocusOptions {
  /** Root node used when resolving CSS selector strings. Defaults to `document`. */
  root?: ParentNode;
  /** Passed through to `element.focus({ preventScroll })`. */
  preventScroll?: boolean;
}

function isFocusableElement(el: HTMLElement | null | undefined): el is HTMLElement {
  if (!el || typeof el.focus !== 'function') return false;
  if ('isConnected' in el && !el.isConnected) return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
  if ('hidden' in el && el.hidden) return false;
  return true;
}

/**
 * Resolves the first connected, focusable element from a prioritized list of
 * elements, CSS selectors, or lazy getters.
 */
export function resolveFocusTarget(
  targets: FocusTarget | readonly FocusTarget[],
  root?: ParentNode,
): HTMLElement | null {
  const list = Array.isArray(targets) ? targets : [targets];
  const queryRoot = root ?? (typeof document !== 'undefined' ? document : undefined);

  for (const target of list) {
    let candidate: HTMLElement | null | undefined;
    if (typeof target === 'string') {
      candidate = queryRoot?.querySelector<HTMLElement>(target) ?? null;
    } else if (typeof target === 'function') {
      candidate = target();
    } else {
      candidate = target;
    }

    if (isFocusableElement(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Schedules a focus transfer on the next animation frame so newly mounted or
 * remaining fallback elements are present in the DOM before `.focus()` runs.
 * Returns a cancel function to abort the pending transfer if needed.
 */
export function handoffFocus(
  targets: FocusTarget | readonly FocusTarget[],
  options: HandoffFocusOptions = {},
): () => void {
  const { root, preventScroll } = options;

  const run = () => {
    const target = resolveFocusTarget(targets, root);
    if (!target) return;
    if (preventScroll !== undefined) {
      target.focus({ preventScroll });
    } else {
      target.focus();
    }
  };

  if (typeof requestAnimationFrame === 'function') {
    const frameId = requestAnimationFrame(run);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(frameId);
      }
    };
  }

  const timerId = setTimeout(run, 0);
  return () => clearTimeout(timerId);
}
