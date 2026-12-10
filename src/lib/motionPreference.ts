export type MotionPreference = 'system' | 'reduced' | 'allow';

export const MOTION_STORAGE_KEY = 'dlw_motion_preference';
export const MOTION_CHANGE_EVENT = 'dlw-motion-preference-change';
export const REDUCED_MOTION_MEDIA_QUERY = '(prefers-reduced-motion: reduce)';

export function parseMotionPreference(raw: string | null | undefined): MotionPreference {
  if (raw === 'reduced' || raw === 'allow') {
    return raw;
  }
  return 'system';
}

export function resolveReducedMotion(
  preference: MotionPreference,
  osReducedMotion: boolean
): boolean {
  if (preference === 'reduced') return true;
  if (preference === 'allow') return false;
  return osReducedMotion;
}

export function nextPreferenceForToggle(currentlyReduced: boolean): Exclude<MotionPreference, 'system'> {
  return currentlyReduced ? 'allow' : 'reduced';
}

export function readStoredMotionPreference(): MotionPreference {
  if (typeof window === 'undefined') return 'system';
  try {
    return parseMotionPreference(window.localStorage.getItem(MOTION_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function writeStoredMotionPreference(preference: MotionPreference): void {
  if (typeof window === 'undefined') return;
  try {
    if (preference === 'system') {
      window.localStorage.removeItem(MOTION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MOTION_STORAGE_KEY, preference);
    }
    window.dispatchEvent(new Event(MOTION_CHANGE_EVENT));
  } catch {
    // Ignore storage write errors (e.g. private browsing restrictions)
  }
}

/**
 * Inline pre-paint script that sets data-motion="reduced" on <html> before
 * React hydrates so returning visitors with paused motion never see a flash
 * of continuous animation on route load or refresh.
 */
export const MOTION_PREPAINT_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(
  MOTION_STORAGE_KEY
)});var r=p==='reduced'||(p!=='allow'&&window.matchMedia&&window.matchMedia(${JSON.stringify(
  REDUCED_MOTION_MEDIA_QUERY
)}).matches);if(r){document.documentElement.setAttribute('data-motion','reduced');}else{document.documentElement.removeAttribute('data-motion');}}catch(e){}})();`;
