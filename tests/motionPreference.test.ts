import { describe, expect, it } from 'vitest';
import {
  MOTION_PREPAINT_SCRIPT,
  MOTION_STORAGE_KEY,
  REDUCED_MOTION_MEDIA_QUERY,
  nextPreferenceForToggle,
  parseMotionPreference,
  resolveReducedMotion,
} from '../src/lib/motionPreference';

describe('motionPreference', () => {
  it('parses stored preference values safely', () => {
    expect(parseMotionPreference('reduced')).toBe('reduced');
    expect(parseMotionPreference('allow')).toBe('allow');
    expect(parseMotionPreference('system')).toBe('system');
    expect(parseMotionPreference(null)).toBe('system');
    expect(parseMotionPreference(undefined)).toBe('system');
    expect(parseMotionPreference('invalid')).toBe('system');
  });

  it('resolves effective reduced motion from user preference and OS setting', () => {
    expect(resolveReducedMotion('system', false)).toBe(false);
    expect(resolveReducedMotion('system', true)).toBe(true);
    expect(resolveReducedMotion('reduced', false)).toBe(true);
    expect(resolveReducedMotion('reduced', true)).toBe(true);
    expect(resolveReducedMotion('allow', false)).toBe(false);
    expect(resolveReducedMotion('allow', true)).toBe(false);
  });

  it('computes the next preference when toggling motion', () => {
    expect(nextPreferenceForToggle(false)).toBe('reduced');
    expect(nextPreferenceForToggle(true)).toBe('allow');
  });

  it('embeds storage key and reduced-motion query in the pre-paint script', () => {
    expect(MOTION_PREPAINT_SCRIPT).toContain(MOTION_STORAGE_KEY);
    expect(MOTION_PREPAINT_SCRIPT).toContain(REDUCED_MOTION_MEDIA_QUERY);
    expect(MOTION_PREPAINT_SCRIPT).toContain('data-motion');
  });
});
