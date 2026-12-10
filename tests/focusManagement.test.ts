import { afterEach, describe, expect, it, vi } from 'vitest';
import { handoffFocus, resolveFocusTarget } from '../src/lib/focusManagement';

function makeEl(options: {
  connected?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  ariaHidden?: string | null;
} = {}) {
  const focus = vi.fn();
  const {
    connected = true,
    disabled = false,
    hidden = false,
    ariaHidden = null,
  } = options;

  return {
    isConnected: connected,
    hidden,
    focus,
    hasAttribute: (name: string) => name === 'disabled' && disabled,
    getAttribute: (name: string) => (name === 'aria-hidden' ? ariaHidden : null),
  } as unknown as HTMLElement & { focus: ReturnType<typeof vi.fn> };
}

describe('focusManagement', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('resolves the first connected, focusable target in priority order', () => {
    const disconnected = makeEl({ connected: false });
    const disabled = makeEl({ disabled: true });
    const hidden = makeEl({ hidden: true });
    const ariaHidden = makeEl({ ariaHidden: 'true' });
    const valid = makeEl();

    const resolved = resolveFocusTarget([
      null,
      disconnected,
      disabled,
      hidden,
      ariaHidden,
      () => valid,
    ]);

    expect(resolved).toBe(valid);
  });

  it('resolves CSS selectors against the provided root and falls back to #main-content', () => {
    const mainContent = makeEl();
    const root = {
      querySelector: vi.fn((selector: string) =>
        selector === '#main-content' ? mainContent : null,
      ),
    } as unknown as ParentNode;

    const resolved = resolveFocusTarget(
      ['.dlw-nav .dlw-brand', '.dlw-brand', '#main-content'],
      root,
    );

    expect(resolved).toBe(mainContent);
  });

  it('transfers focus on the next animation frame when requestAnimationFrame is available', () => {
    let scheduled: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      scheduled = cb;
      return 42;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    const target = makeEl();
    handoffFocus([() => target]);

    expect(target.focus).not.toHaveBeenCalled();
    expect(scheduled).not.toBeNull();
    if (scheduled) (scheduled as FrameRequestCallback)(0);
    expect(target.focus).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending animation frame focus handoff when the returned disposer is invoked', () => {
    const cancelSpy = vi.fn();
    vi.stubGlobal('requestAnimationFrame', () => 99);
    vi.stubGlobal('cancelAnimationFrame', cancelSpy);

    const cancel = handoffFocus([makeEl()]);
    cancel();

    expect(cancelSpy).toHaveBeenCalledWith(99);
  });

  it('passes preventScroll through when requested', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    const target = makeEl();
    handoffFocus(target, { preventScroll: true });

    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});
