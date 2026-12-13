export { cn } from 'cn';

export function isMacOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function getShortcutKLabel(): string {
  return isMacOS() ? '⌘K' : 'Ctrl K';
}
