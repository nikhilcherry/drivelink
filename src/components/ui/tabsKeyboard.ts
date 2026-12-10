/**
 * Resolves the next focused tab index for a horizontal ARIA tablist.
 * Supports ArrowRight, ArrowLeft, Home, and End with wrap-around navigation.
 */
export function getNextTabIndex(
  key: string,
  currentIndex: number,
  count: number,
): number | null {
  if (count <= 0) return null;

  const safeIndex = currentIndex >= 0 && currentIndex < count ? currentIndex : 0;

  switch (key) {
    case 'ArrowRight':
      return (safeIndex + 1) % count;
    case 'ArrowLeft':
      return (safeIndex - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
