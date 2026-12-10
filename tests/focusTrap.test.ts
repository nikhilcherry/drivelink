import { describe, it, expect } from 'vitest';
import { getNextTabTarget } from '../src/components/ui/useFocusTrap';

describe('getNextTabTarget', () => {
  const closeBtn = { id: 'close' };
  const chipBtn = { id: 'chip' };
  const inputEl = { id: 'input' };
  const sendBtn = { id: 'send' };

  it('returns null when focusables list is empty so focus is never trapped', () => {
    expect(getNextTabTarget([], null, false)).toBeNull();
    expect(getNextTabTarget([], closeBtn, true)).toBeNull();
  });

  it('wraps forward Tab from the last enabled control to the first', () => {
    const focusables = [closeBtn, chipBtn, inputEl];
    expect(getNextTabTarget(focusables, inputEl, false)).toBe(closeBtn);
  });

  it('wraps Shift+Tab from the first enabled control to the last', () => {
    const focusables = [closeBtn, chipBtn, inputEl];
    expect(getNextTabTarget(focusables, closeBtn, true)).toBe(inputEl);
  });

  it('returns null for intermediate controls so native Tab order proceeds', () => {
    const focusables = [closeBtn, chipBtn, inputEl, sendBtn];
    expect(getNextTabTarget(focusables, chipBtn, false)).toBeNull();
    expect(getNextTabTarget(focusables, inputEl, false)).toBeNull();
    expect(getNextTabTarget(focusables, inputEl, true)).toBeNull();
  });

  it('keeps focus on the only enabled control when there is just one', () => {
    const focusables = [closeBtn];
    expect(getNextTabTarget(focusables, closeBtn, false)).toBe(closeBtn);
    expect(getNextTabTarget(focusables, closeBtn, true)).toBe(closeBtn);
  });

  it('pulls focus back into the container when activeElement is outside', () => {
    const outside = { id: 'outside' };
    const focusables = [closeBtn, chipBtn, inputEl];
    expect(getNextTabTarget(focusables, outside, false)).toBe(closeBtn);
    expect(getNextTabTarget(focusables, outside, true)).toBe(inputEl);
    expect(getNextTabTarget(focusables, null, false)).toBe(closeBtn);
    expect(getNextTabTarget(focusables, null, true)).toBe(inputEl);
  });

  it('adapts dynamically when a trailing send button transitions between disabled and enabled', () => {
    const withDisabledSend = [closeBtn, chipBtn, inputEl];
    expect(getNextTabTarget(withDisabledSend, inputEl, false)).toBe(closeBtn);

    const withEnabledSend = [closeBtn, chipBtn, inputEl, sendBtn];
    expect(getNextTabTarget(withEnabledSend, inputEl, false)).toBeNull();
    expect(getNextTabTarget(withEnabledSend, sendBtn, false)).toBe(closeBtn);
  });
});
