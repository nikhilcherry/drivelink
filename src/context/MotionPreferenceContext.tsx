'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  MOTION_CHANGE_EVENT,
  REDUCED_MOTION_MEDIA_QUERY,
  nextPreferenceForToggle,
  readStoredMotionPreference,
  resolveReducedMotion,
  writeStoredMotionPreference,
  type MotionPreference,
} from '../lib/motionPreference';

export interface MotionPreferenceContextValue {
  /** Effective reduced-motion state combining user preference and OS setting. */
  isReducedMotion: boolean;
  /** Live value of the OS `prefers-reduced-motion: reduce` media query. */
  osReducedMotion: boolean;
  /** Stored user preference: 'system', 'reduced', or 'allow'. */
  userPreference: MotionPreference;
  /** Toggle global motion between paused ('reduced') and active ('allow'). */
  toggleMotion: () => void;
  /** Explicitly set whether motion should be reduced. */
  setReducedMotion: (reduced: boolean) => void;
  /** Clear explicit user override and follow OS preference. */
  resetMotionPreference: () => void;
}

const noop = (): void => {
  return undefined;
};

const MotionPreferenceContext = createContext<MotionPreferenceContextValue>({
  isReducedMotion: false,
  osReducedMotion: false,
  userPreference: 'system',
  toggleMotion: noop,
  setReducedMotion: noop,
  resetMotionPreference: noop,
});

function subscribeUserPreference(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  window.addEventListener(MOTION_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(MOTION_CHANGE_EVENT, callback);
  };
}

function getUserPreferenceSnapshot(): MotionPreference {
  return readStoredMotionPreference();
}

function getUserPreferenceServerSnapshot(): MotionPreference {
  return 'system';
}

function subscribeOsReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return noop;
  }
  const mql = window.matchMedia(REDUCED_MOTION_MEDIA_QUERY);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', callback);
    return () => mql.removeEventListener('change', callback);
  }
  // Fallback for older Safari versions
  mql.addListener(callback);
  return () => mql.removeListener(callback);
}

function getOsReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_MEDIA_QUERY).matches;
}

function getOsReducedMotionServerSnapshot(): boolean {
  return false;
}

export function MotionPreferenceProvider({ children }: { children: ReactNode }) {
  const userPreference = useSyncExternalStore(
    subscribeUserPreference,
    getUserPreferenceSnapshot,
    getUserPreferenceServerSnapshot
  );

  const osReducedMotion = useSyncExternalStore(
    subscribeOsReducedMotion,
    getOsReducedMotionSnapshot,
    getOsReducedMotionServerSnapshot
  );

  const isReducedMotion = resolveReducedMotion(userPreference, osReducedMotion);

  useEffect(() => {
    const root = document.documentElement;
    if (isReducedMotion) {
      root.setAttribute('data-motion', 'reduced');
    } else {
      root.removeAttribute('data-motion');
    }
  }, [isReducedMotion]);

  const setReducedMotion = useCallback((reduced: boolean) => {
    writeStoredMotionPreference(reduced ? 'reduced' : 'allow');
  }, []);

  const toggleMotion = useCallback(() => {
    const next = nextPreferenceForToggle(isReducedMotion);
    writeStoredMotionPreference(next);
  }, [isReducedMotion]);

  const resetMotionPreference = useCallback(() => {
    writeStoredMotionPreference('system');
  }, []);

  const value = useMemo<MotionPreferenceContextValue>(
    () => ({
      isReducedMotion,
      osReducedMotion,
      userPreference,
      toggleMotion,
      setReducedMotion,
      resetMotionPreference,
    }),
    [isReducedMotion, osReducedMotion, userPreference, toggleMotion, setReducedMotion, resetMotionPreference]
  );

  return (
    <MotionPreferenceContext.Provider value={value}>
      {children}
    </MotionPreferenceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMotionPreference(): MotionPreferenceContextValue {
  return useContext(MotionPreferenceContext);
}
